import { soundEngine } from '../../game/audio/soundEngine';
import {
  ActiveMinigameState,
  createMinigameInstance,
  handleMinigameInput,
  updateMinigame,
} from '../mechanics/minigames';
import {
  findNearestSafeTile,
  GAUNTLET_ORDER,
  HALL_CLUES,
  HALL_HEIGHT_TILES,
  HALL_ITEMS,
  HALL_PALETTES,
  HALL_SCENARIOS,
  HALL_WIDTH_TILES,
  isInBounds,
  isOuterHallWall,
} from '../rooms/mansionHallGeometry';
import {
  HallButton,
  HallDirection,
  HallEntityDef,
  HallPalette,
  HallScenarioDef,
  HallScenarioId,
  MinigameConfig,
} from '../types';
import { EventBus } from './EventBus';
import {
  clearHallState,
  createDefaultEphemeral,
  createInitialHallGameState,
  HallGameStateData,
  HallRunMode,
  loadHallState,
  saveHallState,
} from './GameState';

export type HallScreenMode =
  | 'HUB'
  | 'PLAY'
  | 'INSPECT'
  | 'MINIGAME'
  | 'PAUSE_MENU'
  | 'BAG_VIEW'
  | 'VICTORY_CARD';

export interface InspectModalState {
  entity: HallEntityDef;
  clueId: string;
  tier: 1 | 2;
  tier1Text: string;
  tier2Text: string;
  canTriggerTier2: boolean;
}

const DIR_VEC: Record<HallDirection, [number, number]> = {
  UP: [0, -1],
  DOWN: [0, 1],
  LEFT: [-1, 0],
  RIGHT: [1, 0],
};

const CW_DIRS: HallDirection[] = ['UP', 'RIGHT', 'DOWN', 'LEFT'];

export class HallEngine {
  public bus = new EventBus();
  public state: HallGameStateData = loadHallState();
  public mode: HallScreenMode = 'HUB';

  // Player movement on 15x10 (240x160) hall grid
  public playerX = 7;
  public playerY = 7;
  public fromX = 7;
  public fromY = 7;
  public toX = 7;
  public toY = 7;
  public playerDir: HallDirection = 'UP';
  public isMoving = false;
  public moveProgress = 0;
  public walkToggle = 0;
  public heldDirections = new Set<HallDirection>();

  // Menus & overlays
  public hubCursor = 0;
  public pauseCursor = 0;
  public bagCursor = 0;
  public bagTier2Open = false;
  public inspectModal: InspectModalState | null = null;
  public activeMinigame: ActiveMinigameState | null = null;
  public toastText = '';
  public toastTimer = 0;

  // Bayer-dither wipe transition (0..1)
  public ditherTimer = 0;
  public ditherDuration = 0.28;
  private pendingDitherAction: (() => void) | null = null;

  public animTime = 0;

  constructor() {
    this.wireBusListeners();
  }

  private wireBusListeners(): void {
    this.bus.onGlobal('game_save_requested', () => {
      saveHallState(this.state);
    });
    this.bus.onGlobal('puzzle_solved', (ev) => {
      const unlockFlag = ev.payload.unlockFlag as string | undefined;
      const rewardItem = ev.payload.rewardItem as string | undefined;
      if (unlockFlag) {
        this.setLayerFlag(unlockFlag, true);
      }
      if (rewardItem) {
        this.giveItem(rewardItem);
      }
      saveHallState(this.state);
    });
  }

  public getScenario(): HallScenarioDef {
    return HALL_SCENARIOS[this.state.global.activeScenario];
  }

  public getActivePalette(): HallPalette {
    const scenario = this.getScenario();
    if (scenario.scenario_id === 'hall_echo_shift') {
      const sub = this.getLayerFlag('active_sub_layer') as string;
      return sub === 'horror_echo' ? HALL_PALETTES.horror : HALL_PALETTES.day;
    }
    return HALL_PALETTES[scenario.palette] ?? HALL_PALETTES.horror;
  }

  public ensureLayerState(scenarioId: HallScenarioId): void {
    if (!this.state.layers[scenarioId]) {
      const def = HALL_SCENARIOS[scenarioId];
      this.state.layers[scenarioId] = {
        flags: { ...def.initial_flags },
        items: [],
      };
    }
  }

  public getLayerFlag(key: string): boolean | number | string | undefined {
    const id = this.state.global.activeScenario;
    this.ensureLayerState(id);
    return this.state.layers[id].flags[key];
  }

  public setLayerFlag(key: string, value: boolean | number | string): void {
    const id = this.state.global.activeScenario;
    this.ensureLayerState(id);
    this.state.layers[id].flags[key] = value;
    this.bus.emitGlobal('flag_changed', { scenarioId: id, key, value });
  }

  public hasItem(itemId: string): boolean {
    const item = HALL_ITEMS[itemId];
    if (item?.scope === 'global_relic') {
      return this.state.global.relics.includes(itemId);
    }
    const id = this.state.global.activeScenario;
    this.ensureLayerState(id);
    return this.state.layers[id].items.includes(itemId);
  }

  public giveItem(itemId: string): boolean {
    const item = HALL_ITEMS[itemId];
    if (!item) return false;
    if (item.scope === 'global_relic') {
      if (!this.state.global.relics.includes(itemId)) {
        this.state.global.relics.push(itemId);
        this.bus.emitGlobal('item_acquired', { itemId, scope: 'global_relic' });
        return true;
      }
      return false;
    }
    const id = this.state.global.activeScenario;
    this.ensureLayerState(id);
    if (!this.state.layers[id].items.includes(itemId)) {
      this.state.layers[id].items.push(itemId);
      this.bus.emitGlobal('item_acquired', { itemId, scenarioId: id, scope: 'layer' });
      return true;
    }
    return false;
  }

  public startScenario(
    scenarioId: HallScenarioId,
    runMode: HallRunMode = this.state.global.runMode,
    resetLayer = false
  ): void {
    this.heldDirections.clear();
    this.state.global.runMode = runMode;
    this.state.global.activeScenario = scenarioId;
    if (resetLayer) {
      delete this.state.layers[scenarioId];
    }
    this.ensureLayerState(scenarioId);
    this.bus.clearLocalListeners();
    this.state.roomEphemeral = createDefaultEphemeral();

    const scenario = this.getScenario();
    const statueEnt = scenario.entities.find((e) => e.entity_id === 'zelda_heavy_statue');
    if (statueEnt) {
      this.state.roomEphemeral.statuePos = [statueEnt.x, statueEnt.y];
    }

    const [safeX, safeY] = findNearestSafeTile(7, 7, (x, y) => this.isTileBlocked(x, y));
    this.playerX = safeX;
    this.playerY = safeY;
    this.fromX = safeX;
    this.fromY = safeY;
    this.toX = safeX;
    this.toY = safeY;
    this.playerDir = 'UP';
    this.isMoving = false;
    this.moveProgress = 0;
    this.inspectModal = null;
    this.activeMinigame = null;
    this.mode = 'PLAY';

    if (scenarioId === 'hall_pattern') {
      this.startObeliskPlayback();
    }

    this.bus.emitLocal('layer_ambience_shifted', { scenarioId });
    this.showToast(`${scenario.title.toUpperCase()}`);
    saveHallState(this.state);
  }

  public resetAllProgress(): void {
    clearHallState();
    this.state = createInitialHallGameState();
    this.hubCursor = 0;
    this.mode = 'HUB';
    this.inspectModal = null;
    this.activeMinigame = null;
    this.heldDirections.clear();
    soundEngine.playSfx('confirm');
  }

  public setDirectionHeld(dir: HallDirection, held: boolean): void {
    if (held) this.heldDirections.add(dir);
    else this.heldDirections.delete(dir);
  }

  public pressButton(btn: HallButton): void {
    soundEngine.unlock();
    if (this.ditherTimer > 0) return;

    switch (this.mode) {
      case 'HUB':
        this.handleHubInput(btn);
        break;
      case 'PLAY':
        this.handlePlayButton(btn);
        break;
      case 'INSPECT':
        this.handleInspectInput(btn);
        break;
      case 'MINIGAME':
        this.handleMinigameButton(btn);
        break;
      case 'PAUSE_MENU':
        this.handlePauseInput(btn);
        break;
      case 'BAG_VIEW':
        this.handleBagInput(btn);
        break;
      case 'VICTORY_CARD':
        if (btn === 'A' || btn === 'START') {
          soundEngine.playSfx('confirm');
          this.mode = 'HUB';
        }
        break;
    }
  }

  public update(dt: number): void {
    this.animTime += dt;
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
    }

    if (this.ditherTimer > 0) {
      this.ditherTimer = Math.max(0, this.ditherTimer - dt);
      if (this.ditherTimer <= this.ditherDuration * 0.5 && this.pendingDitherAction) {
        const fn = this.pendingDitherAction;
        this.pendingDitherAction = null;
        fn();
      }
      return;
    }

    if (this.mode === 'MINIGAME' && this.activeMinigame) {
      updateMinigame(this.activeMinigame, dt);
      return;
    }

    if (this.mode !== 'PLAY') return;

    // Zelda ice slide animation
    if (this.state.roomEphemeral.slideQueue.length > 0) {
      this.state.roomEphemeral.slideTimer -= dt;
      if (this.state.roomEphemeral.slideTimer <= 0) {
        this.state.roomEphemeral.slideTimer = 0.09;
        const nextPos = this.state.roomEphemeral.slideQueue.shift()!;
        this.state.roomEphemeral.statuePos = nextPos;
        soundEngine.playSfx('blip');
        if (this.state.roomEphemeral.slideQueue.length === 0) {
          this.checkZeldaPlatePressed();
        }
      }
    }

    // Smooth player tile step
    if (this.isMoving) {
      this.moveProgress += dt * 7.5;
      if (this.moveProgress >= 1) {
        this.moveProgress = 0;
        this.isMoving = false;
        this.playerX = this.toX;
        this.playerY = this.toY;
        this.fromX = this.playerX;
        this.fromY = this.playerY;
        this.onTileEntered();
      }
    } else {
      const nextDir = this.getHeldDirection();
      if (nextDir) {
        this.tryStep(nextDir);
      }
    }

    // Scenario real-time updates
    const scenarioId = this.state.global.activeScenario;
    if (scenarioId === 'hall_stealth') {
      this.updateStealth(dt);
    } else if (scenarioId === 'hall_pattern') {
      this.updatePatternPlayback(dt);
    }
  }

  private getHeldDirection(): HallDirection | null {
    for (const d of ['UP', 'DOWN', 'LEFT', 'RIGHT'] as HallDirection[]) {
      if (this.heldDirections.has(d)) return d;
    }
    return null;
  }

  private handleHubInput(btn: HallButton): void {
    const total = 7; // Gauntlet + 6 Sandbox slices
    if (btn === 'UP') {
      this.hubCursor = (this.hubCursor + total - 1) % total;
      soundEngine.playSfx('blip');
    } else if (btn === 'DOWN') {
      this.hubCursor = (this.hubCursor + 1) % total;
      soundEngine.playSfx('blip');
    } else if (btn === 'A' || btn === 'START') {
      soundEngine.playSfx('confirm');
      if (this.hubCursor === 0) {
        this.triggerDitherSwap(() => this.startScenario('hall_horror', 'gauntlet', true));
      } else {
        const scenarioId = GAUNTLET_ORDER[this.hubCursor - 1];
        this.triggerDitherSwap(() => this.startScenario(scenarioId, 'sandbox', false));
      }
    }
  }

  private handlePlayButton(btn: HallButton): void {
    if (this.isMoving) return;

    if (btn === 'START') {
      soundEngine.playSfx('confirm');
      this.pauseCursor = 0;
      this.mode = 'PAUSE_MENU';
      return;
    }

    if (btn === 'SELECT') {
      soundEngine.playSfx('blip');
      this.bagCursor = 0;
      this.bagTier2Open = false;
      this.mode = 'BAG_VIEW';
      return;
    }

    if (btn === 'SHRINK') {
      if (this.state.global.activeScenario === 'hall_echo_shift') {
        this.toggleEchoLayer();
      } else if (this.state.global.runMode === 'sandbox') {
        const curIdx = GAUNTLET_ORDER.indexOf(this.state.global.activeScenario);
        const nextId = GAUNTLET_ORDER[(curIdx + 1) % GAUNTLET_ORDER.length];
        soundEngine.playSfx('switch');
        this.triggerDitherSwap(() => this.startScenario(nextId, 'sandbox', false));
      }
      return;
    }

    if (btn === 'ROTATE') {
      if (this.state.global.activeScenario === 'hall_stealth' && this.hasItem('item_service_bell')) {
        this.ringServiceBell();
        return;
      }
      if (this.state.global.activeScenario === 'hall_echo_shift') {
        this.toggleEchoLayer();
        return;
      }
      const nextIdx = (CW_DIRS.indexOf(this.playerDir) + 1) % CW_DIRS.length;
      this.playerDir = CW_DIRS[nextIdx];
      soundEngine.playSfx('blip');
      return;
    }

    if (btn === 'A') {
      this.interactFacing();
    }
  }

  private handleInspectInput(btn: HallButton): void {
    if (!this.inspectModal) {
      this.mode = 'PLAY';
      return;
    }
    if (btn === 'B') {
      soundEngine.playSfx('blip');
      this.inspectModal = null;
      this.mode = 'PLAY';
      return;
    }
    if (btn === 'A') {
      if (this.inspectModal.tier === 1 && this.inspectModal.canTriggerTier2) {
        this.inspectModal.tier = 2;
        soundEngine.playSfx('confirm');
        this.executeEntityTier2(this.inspectModal.entity);
      } else {
        soundEngine.playSfx('blip');
        this.inspectModal = null;
        this.mode = 'PLAY';
      }
    }
  }

  private handleMinigameButton(btn: HallButton): void {
    if (!this.activeMinigame) return;
    const res = handleMinigameInput(this.activeMinigame, btn);
    if (res.status === 'CANCELLED') {
      soundEngine.playSfx('blip');
      this.activeMinigame = null;
      this.mode = 'PLAY';
      return;
    }
    if (res.status === 'HIT') {
      soundEngine.playSfx('confirm');
      return;
    }
    if (res.status === 'MISS') {
      soundEngine.playSfx('bump');
      return;
    }
    if (res.status === 'SOLVED') {
      const mg = this.activeMinigame;
      this.activeMinigame = null;
      this.mode = 'PLAY';
      soundEngine.playSfx('unlock');
      this.bus.emitGlobal('puzzle_solved', {
        unlockFlag: mg.unlockFlag,
        rewardItem: mg.rewardItem,
      });
      if (mg.unlockFlag === 'stealth_breaker_thrown') {
        this.state.roomEphemeral.guardAlertLevel = 'BRISK_SOUTH';
        this.state.roomEphemeral.guardPauseTimer = 0.25;
        this.showToast('BREAKER CUT! HIDE IN EAST NOOK!');
      } else if (mg.rewardItem) {
        const item = HALL_ITEMS[mg.rewardItem];
        this.showToast(`OBTAINED ${item?.name.toUpperCase() ?? 'ITEM'}!`);
      } else {
        this.showToast('MECHANISM UNLOCKED!');
      }
    }
  }

  private handlePauseInput(btn: HallButton): void {
    const items = 4;
    if (btn === 'UP') {
      this.pauseCursor = (this.pauseCursor + items - 1) % items;
      soundEngine.playSfx('blip');
    } else if (btn === 'DOWN') {
      this.pauseCursor = (this.pauseCursor + 1) % items;
      soundEngine.playSfx('blip');
    } else if (btn === 'B' || btn === 'START') {
      soundEngine.playSfx('blip');
      this.mode = 'PLAY';
    } else if (btn === 'A') {
      soundEngine.playSfx('confirm');
      if (this.pauseCursor === 0) {
        this.bagCursor = 0;
        this.bagTier2Open = false;
        this.mode = 'BAG_VIEW';
      } else if (this.pauseCursor === 1) {
        this.mode = 'HUB';
      } else if (this.pauseCursor === 2) {
        this.triggerDitherSwap(() =>
          this.startScenario(this.state.global.activeScenario, this.state.global.runMode, true)
        );
      } else {
        this.mode = 'PLAY';
      }
    }
  }

  private handleBagInput(btn: HallButton): void {
    const allItems = this.getHeldItemIds();
    if (allItems.length === 0) {
      if (btn === 'A' || btn === 'B' || btn === 'SELECT') {
        soundEngine.playSfx('blip');
        this.mode = 'PLAY';
      }
      return;
    }
    if (btn === 'UP') {
      this.bagCursor = (this.bagCursor + allItems.length - 1) % allItems.length;
      this.bagTier2Open = false;
      soundEngine.playSfx('blip');
    } else if (btn === 'DOWN') {
      this.bagCursor = (this.bagCursor + 1) % allItems.length;
      this.bagTier2Open = false;
      soundEngine.playSfx('blip');
    } else if (btn === 'A') {
      this.bagTier2Open = !this.bagTier2Open;
      soundEngine.playSfx('confirm');
    } else if (btn === 'B' || btn === 'SELECT') {
      soundEngine.playSfx('blip');
      this.mode = 'PLAY';
    }
  }

  public getHeldItemIds(): string[] {
    const id = this.state.global.activeScenario;
    this.ensureLayerState(id);
    return [...this.state.layers[id].items, ...this.state.global.relics];
  }

  public isTileBlocked(x: number, y: number): boolean {
    if (isOuterHallWall(x, y)) return true;

    const scenario = this.getScenario();

    // Door north is passable only once unlocked
    if (x === 7 && y === 0) {
      return !this.isNorthDoorOpen();
    }

    // Center piece, west/east corner props, south wall props
    for (const ent of scenario.entities) {
      if (ent.slot_id === 'floor_grid' || ent.slot_id === 'door_north') continue;
      if (ent.entity_id === 'zelda_heavy_statue') {
        const [sx, sy] = this.state.roomEphemeral.statuePos;
        if (x === sx && y === sy) return true;
        continue;
      }
      if (ent.entity_id === 'zelda_frost_sheet') continue; // walkable ice sheet
      if (ent.entity_id === 'stealth_curtain_alcove') continue; // walkable hiding nook
      if (ent.entity_id === 'pattern_reset_crystal' && x === ent.x && y === ent.y) continue; // step/bump
      if (ent.entity_id === 'echo_shadow_rubble') {
        const sub = (this.getLayerFlag('active_sub_layer') as string) ?? 'day';
        if (sub === 'horror_echo') continue; // ash rubble walkable in horror_echo
      }
      if (ent.x === x && ent.y === y) return true;
    }

    // Zelda barriers & ice pillar
    if (scenario.scenario_id === 'hall_zelda') {
      if (x === 13 && y === 3) return true; // stone bumper east of ice lane
      const crystal = this.getLayerFlag('crystal_state') as string;
      const grid = scenario.entities.find((e) => e.slot_id === 'floor_grid');
      if (grid) {
        const reds = (grid.params.red_barriers as Array<[number, number]>) ?? [];
        const blues = (grid.params.blue_barriers as Array<[number, number]>) ?? [];
        if (crystal === 'red' && reds.some(([bx, by]) => bx === x && by === y)) return true;
        if (crystal === 'blue' && blues.some(([bx, by]) => bx === x && by === y)) return true;
      }
    }

    // Stealth guard tile collision
    if (scenario.scenario_id === 'hall_stealth') {
      const [gx, gy] = this.state.roomEphemeral.guardPos;
      if (x === gx && y === gy) return true;
    }

    return false;
  }

  public isNorthDoorOpen(): boolean {
    const id = this.state.global.activeScenario;
    switch (id) {
      case 'hall_horror':
        return this.hasItem('item_lion_medallion');
      case 'hall_escape':
        return Boolean(this.getLayerFlag('escape_terminal_powered'));
      case 'hall_zelda':
        return Boolean(this.getLayerFlag('zelda_plate_pressed'));
      case 'hall_stealth':
        return Boolean(this.getLayerFlag('stealth_breaker_thrown'));
      case 'hall_pattern':
        return Boolean(this.getLayerFlag('pattern_seal_broken'));
      case 'hall_echo_shift':
        return Boolean(this.getLayerFlag('echo_clock_wound'));
    }
  }

  public getEntityAt(x: number, y: number): HallEntityDef | undefined {
    const scenario = this.getScenario();
    for (const ent of scenario.entities) {
      if (ent.entity_id === 'zelda_heavy_statue') {
        const [sx, sy] = this.state.roomEphemeral.statuePos;
        if (sx === x && sy === y) return ent;
        if (x === 2 && y === 2) return ent; // recall pedestal at [2,2]
        continue;
      }
      if (ent.slot_id === 'floor_grid') continue;
      if (ent.x === x && ent.y === y) return ent;
    }
    return undefined;
  }

  public getFacingInteractiveEntity(): HallEntityDef | undefined {
    const [dx, dy] = DIR_VEC[this.playerDir];
    const tx = this.playerX + dx;
    const ty = this.playerY + dy;
    const direct = this.getEntityAt(tx, ty);
    if (direct) return direct;
    // Allow inspecting floor clue marks underfoot
    const scenario = this.getScenario();
    return scenario.entities.find(
      (e) => e.slot_id === 'floor_grid' && e.x === this.playerX && e.y === this.playerY
    );
  }

  private tryStep(dir: HallDirection): void {
    this.playerDir = dir;
    const [dx, dy] = DIR_VEC[dir];
    const nx = this.playerX + dx;
    const ny = this.playerY + dy;

    // Zelda Statue push check
    if (this.state.global.activeScenario === 'hall_zelda') {
      const [sx, sy] = this.state.roomEphemeral.statuePos;
      if (nx === sx && ny === sy) {
        this.tryPushZeldaStatue(dx, dy);
        return;
      }
    }

    if (!isInBounds(nx, ny) || this.isTileBlocked(nx, ny)) {
      soundEngine.playSfx('bump');
      return;
    }

    this.isMoving = true;
    this.moveProgress = 0;
    this.fromX = this.playerX;
    this.fromY = this.playerY;
    this.toX = nx;
    this.toY = ny;
    this.walkToggle = 1 - this.walkToggle;
  }

  private onTileEntered(): void {
    const id = this.state.global.activeScenario;

    // Exit north door when open
    if (this.playerX === 7 && this.playerY === 0 && this.isNorthDoorOpen()) {
      this.completeCurrentScenario();
      return;
    }

    // Horror creaking floorboards
    if (id === 'hall_horror') {
      const grid = this.getScenario().entities.find((e) => e.slot_id === 'floor_grid');
      const creaks = (grid?.params.creak_tiles as Array<[number, number]>) ?? [];
      if (creaks.some(([cx, cy]) => cx === this.playerX && cy === this.playerY)) {
        soundEngine.playSfx('bump');
        this.bus.emitLocal('audio_cue_triggered', { cue: 'floor_creak' });
      }
    }

    // Stealth curtain nook & noisy planks check
    if (id === 'hall_stealth') {
      const inNook = this.playerX === 12 && this.playerY === 2;
      this.state.roomEphemeral.hiddenInNook = inNook;
      if (inNook) {
        this.showToast('HIDDEN IN CURTAIN NOOK');
      }
      const grid = this.getScenario().entities.find((e) => e.slot_id === 'floor_grid');
      const noisy = (grid?.params.noisy_tiles as Array<[number, number]>) ?? [];
      if (noisy.some(([nx, ny]) => nx === this.playerX && ny === this.playerY)) {
        soundEngine.playSfx('grass_step');
        const [gx, gy] = this.state.roomEphemeral.guardPos;
        const dist = Math.abs(gx - this.playerX) + Math.abs(gy - this.playerY);
        if (dist <= 3) {
          this.state.roomEphemeral.guardDir = this.directionToward(gx, gy, this.playerX, this.playerY);
          this.state.roomEphemeral.guardAlertLevel = 'WARN';
          this.state.roomEphemeral.guardGraceTimer = 0.25;
        }
      }
    }

    // Pattern compass plate step check
    if (id === 'hall_pattern') {
      if (this.playerX === 12 && this.playerY === 2) {
        this.state.roomEphemeral.patternBuffer = [];
        soundEngine.playSfx('switch');
        this.startObeliskPlayback();
        this.showToast('REPLAYING PATTERN');
        return;
      }
      const plates: Array<{ dir: string; pos: [number, number] }> = [
        { dir: 'north', pos: [7, 2] },
        { dir: 'east', pos: [10, 4] },
        { dir: 'south', pos: [7, 6] },
        { dir: 'west', pos: [4, 4] },
      ];
      const stepped = plates.find((p) => p.pos[0] === this.playerX && p.pos[1] === this.playerY);
      if (stepped && !this.getLayerFlag('pattern_seal_broken')) {
        this.handlePatternPlateStep(stepped.dir);
      }
    }
  }

  private interactFacing(): void {
    const ent = this.getFacingInteractiveEntity();
    if (!ent) return;

    // Immediate exit if facing unlocked north door
    if (ent.slot_id === 'door_north' && this.isNorthDoorOpen()) {
      this.completeCurrentScenario();
      return;
    }

    // Instant crystal polarity toggle for snappy Zelda puzzle feel
    if (ent.entity_id === 'zelda_crystal_switch') {
      const cur = (this.getLayerFlag('crystal_state') as string) ?? 'red';
      const next = cur === 'red' ? 'blue' : 'red';
      this.setLayerFlag('crystal_state', next);
      soundEngine.playSfx('switch');
      this.bus.emitLocal('slot_state_changed', { slot: 'floor_grid', crystal: next });
      this.showToast(next === 'red' ? 'AMBER BLOCKS RAISED' : 'AZURE BLOCKS RAISED');
      return;
    }

    // Instant Recall on Zelda West Pedestal [2,2]
    if (ent.entity_id === 'zelda_heavy_statue' && this.playerX <= 3 && this.playerY <= 3 && (ent.x !== this.state.roomEphemeral.statuePos[0] || ent.y !== this.state.roomEphemeral.statuePos[1])) {
      this.state.roomEphemeral.statuePos = [3, 3];
      this.state.roomEphemeral.slideQueue = [];
      this.setLayerFlag('zelda_statue_moved', false);
      this.setLayerFlag('zelda_plate_pressed', false);
      soundEngine.playSfx('jump');
      this.showToast('STATUE RECALLED');
      return;
    }

    // Open Two-Tier Inspection Dialog
    const clueId = (ent.params.clue_id as string) ?? '';
    const clue = HALL_CLUES[clueId] ?? {
      tier1: 'An intriguing feature in the hall.',
      before: 'Nothing more stands out yet.',
      after: 'It reacts to what you carry.',
      resolved: 'Resolved.',
    };
    const statePhase = this.resolveCluePhase(ent);
    const tier2Text =
      statePhase === 'resolved'
        ? clue.resolved
        : statePhase === 'after'
        ? clue.after
        : clue.before;

    this.bus.emitLocal('inspect_opened', { entityId: ent.entity_id, slotId: ent.slot_id });
    soundEngine.playSfx('blip');
    this.inspectModal = {
      entity: ent,
      clueId,
      tier: 1,
      tier1Text: clue.tier1,
      tier2Text,
      canTriggerTier2: true,
    };
    this.mode = 'INSPECT';
  }

  public resolveCluePhase(ent: HallEntityDef): 'before' | 'after' | 'resolved' {
    switch (ent.entity_id) {
      case 'horror_tape_desk':
        if (this.hasItem('item_lion_medallion')) return 'resolved';
        return this.getLayerFlag('horror_tape_heard') ? 'after' : 'before';
      case 'horror_curio_cabinet':
        if (this.hasItem('item_brass_key')) return 'resolved';
        return this.hasItem('item_fireplace_tongs') ? 'after' : 'before';
      case 'horror_hearth':
        if (this.hasItem('item_brass_key')) return 'resolved';
        return this.hasItem('item_fireplace_tongs') ? 'after' : 'before';
      case 'horror_grandfather_clock':
        if (this.hasItem('item_lion_medallion')) return 'resolved';
        return this.hasItem('item_brass_key') ? 'after' : 'before';
      case 'horror_door_exit':
        if (this.getLayerFlag('hall_horror_escaped')) return 'resolved';
        return this.hasItem('item_lion_medallion') ? 'after' : 'before';

      case 'escape_crest_painting':
        if (this.getLayerFlag('escape_code_verified')) return 'resolved';
        return this.getLayerFlag('escape_painting_read') ? 'after' : 'before';
      case 'escape_uv_cabinet':
        if (this.getLayerFlag('escape_uv_wall_read')) return 'resolved';
        return this.hasItem('item_uv_flashlight') ? 'after' : 'before';
      case 'escape_phosphor_wall':
        if (this.getLayerFlag('escape_uv_wall_read')) return 'resolved';
        return this.hasItem('item_uv_flashlight') ? 'after' : 'before';
      case 'escape_terminal':
        if (this.getLayerFlag('escape_terminal_powered')) return 'resolved';
        return this.getLayerFlag('escape_code_verified') ? 'after' : 'before';
      case 'escape_door':
      case 'escape_blast_door':
        if (this.getLayerFlag('hall_escape_unlocked')) return 'resolved';
        return this.getLayerFlag('escape_terminal_powered') ? 'after' : 'before';

      case 'zelda_relic_chest':
        if (this.getLayerFlag('zelda_bonus_opened')) return 'resolved';
        return this.getLayerFlag('zelda_rule_read') ? 'after' : 'before';
      case 'zelda_north_gate':
        if (this.getLayerFlag('hall_zelda_cleared')) return 'resolved';
        return this.getLayerFlag('zelda_plate_pressed') ? 'after' : 'before';

      case 'stealth_captain_desk':
        if (this.getLayerFlag('stealth_breaker_thrown')) return 'resolved';
        return this.getLayerFlag('stealth_briefing_read') ? 'after' : 'before';
      case 'stealth_bell_stand':
        if (this.getLayerFlag('stealth_breaker_thrown')) return 'resolved';
        return this.hasItem('item_service_bell') ? 'after' : 'before';
      case 'stealth_power_breaker':
        if (this.getLayerFlag('stealth_breaker_thrown')) return 'resolved';
        return this.getLayerFlag('stealth_briefing_read') ? 'after' : 'before';
      case 'stealth_maglock_door':
        if (this.getLayerFlag('hall_stealth_escaped')) return 'resolved';
        return this.getLayerFlag('stealth_breaker_thrown') ? 'after' : 'before';

      case 'pattern_singing_obelisk':
        if (this.getLayerFlag('pattern_seal_broken')) return 'resolved';
        return this.getLayerFlag('pattern_rule_read') ? 'after' : 'before';
      case 'pattern_harmony_alcove':
        if (this.getLayerFlag('pattern_clean_bonus')) return 'resolved';
        return this.getLayerFlag('pattern_seal_broken') ? 'after' : 'before';

      case 'echo_split_portrait':
        if (this.getLayerFlag('echo_clock_wound')) return 'resolved';
        return this.hasItem('item_winding_key') ? 'after' : 'before';
      case 'echo_noon_clock':
        if (this.getLayerFlag('echo_clock_wound')) return 'resolved';
        return this.hasItem('item_winding_key') && this.getLayerFlag('active_sub_layer') === 'day'
          ? 'after'
          : 'before';
      case 'echo_dual_door':
        if (this.getLayerFlag('hall_echo_escaped')) return 'resolved';
        return this.getLayerFlag('echo_clock_wound') ? 'after' : 'before';
    }
    return 'before';
  }

  private executeEntityTier2(ent: HallEntityDef): void {
    // 1. Save / Clue stations
    if (ent.params.saves_game) {
      this.bus.emitGlobal('game_save_requested', { scenario: this.state.global.activeScenario });
      this.showToast('TAPE SAVED');
    }
    if (typeof ent.params.sets_flag_on_tier2 === 'string') {
      this.setLayerFlag(ent.params.sets_flag_on_tier2, true);
    }

    // 2. Lootable containers
    if (typeof ent.params.grants_item === 'string' && !ent.params.minigame_config) {
      if (this.giveItem(ent.params.grants_item)) {
        if (typeof ent.params.sets_flag_on_loot === 'string') {
          this.setLayerFlag(ent.params.sets_flag_on_loot, true);
        }
        const item = HALL_ITEMS[ent.params.grants_item];
        this.showToast(`GOT ${item?.name.toUpperCase() ?? 'ITEM'}`);
      }
    }

    // 3. UV scan wall in Escape
    if (ent.entity_id === 'escape_phosphor_wall' && this.hasItem('item_uv_flashlight')) {
      this.setLayerFlag('escape_uv_wall_read', true);
      this.bus.emitLocal('layer_ambience_shifted', { cue: 'uv_glow' });
      this.showToast('UV REVEALS: ■=2 ▲=4 ●=7');
    }

    // 4. Horror hearth timing minigame
    if (ent.entity_id === 'horror_hearth') {
      if (this.hasItem('item_fireplace_tongs') && !this.hasItem('item_brass_key')) {
        this.launchMinigame(
          ent.params.minigame_config as MinigameConfig,
          'has_brass_key',
          'item_brass_key'
        );
      }
      return;
    }

    // 5. Horror clock key + dial minigame
    if (ent.entity_id === 'horror_grandfather_clock') {
      if (this.hasItem('item_brass_key') && !this.hasItem('item_lion_medallion')) {
        this.setLayerFlag('clock_unlocked', true);
        this.launchMinigame(
          ent.params.minigame_config as MinigameConfig,
          'has_medallion',
          'item_lion_medallion'
        );
      }
      return;
    }

    // 6. Escape multi-stage terminal
    if (ent.entity_id === 'escape_terminal') {
      if (!this.getLayerFlag('escape_code_verified')) {
        const cfg = ent.params.stage1_minigame as MinigameConfig;
        this.launchMinigame(cfg, 'escape_code_verified');
      } else if (!this.getLayerFlag('escape_terminal_powered')) {
        const cfg = ent.params.stage2_minigame as MinigameConfig;
        this.launchMinigame(cfg, 'escape_terminal_powered');
      }
      return;
    }

    // 7. Zelda optional vault chest
    if (ent.entity_id === 'zelda_relic_chest' && !this.getLayerFlag('zelda_bonus_opened')) {
      this.launchMinigame(
        ent.params.minigame_config as MinigameConfig,
        'zelda_bonus_opened',
        'item_crystal_shard'
      );
      return;
    }

    // 8. Stealth silent breaker
    if (ent.entity_id === 'stealth_power_breaker' && !this.getLayerFlag('stealth_breaker_thrown')) {
      this.launchMinigame(
        ent.params.minigame_config as MinigameConfig,
        'stealth_breaker_thrown'
      );
      return;
    }

    // 9. Pattern obelisk replay or bonus harmony chime
    if (ent.entity_id === 'pattern_singing_obelisk' && !this.getLayerFlag('pattern_seal_broken')) {
      this.inspectModal = null;
      this.mode = 'PLAY';
      this.startObeliskPlayback();
      return;
    }
    if (ent.entity_id === 'pattern_harmony_alcove' && !this.getLayerFlag('pattern_clean_bonus')) {
      const cfg = ent.params.fallback_minigame as MinigameConfig;
      this.launchMinigame(cfg, 'pattern_clean_bonus', 'item_tuning_crest');
      return;
    }

    // 10. Mirror Shift Resonator & Portrait & Noon Clock
    if (ent.entity_id === 'echo_resonator_bell') {
      this.inspectModal = null;
      this.mode = 'PLAY';
      this.toggleEchoLayer();
      return;
    }
    if (ent.entity_id === 'echo_split_portrait') {
      const sub = (this.getLayerFlag('active_sub_layer') as string) ?? 'day';
      if (sub === 'day') {
        this.setLayerFlag('echo_day_plaque_read', true);
      } else {
        this.setLayerFlag('echo_night_clue_read', true);
        if (this.giveItem('item_winding_key')) {
          this.setLayerFlag('has_winding_key', true);
          this.showToast('GOT RUSTED WINDING KEY (03:00)');
        }
      }
      return;
    }
    if (ent.entity_id === 'echo_noon_clock') {
      const sub = (this.getLayerFlag('active_sub_layer') as string) ?? 'day';
      if (sub === 'day' && this.hasItem('item_winding_key') && !this.getLayerFlag('echo_clock_wound')) {
        this.launchMinigame(
          ent.params.minigame_config as MinigameConfig,
          'echo_clock_wound'
        );
      }
    }
  }

  private launchMinigame(config: MinigameConfig, unlockFlag: string, rewardItem?: string): void {
    this.inspectModal = null;
    this.heldDirections.clear();
    this.activeMinigame = createMinigameInstance(config, unlockFlag, rewardItem);
    this.bus.emitGlobal('minigame_requested', {
      mechanic: config.mechanic,
      skin: config.skin,
      unlockFlag,
    });
    this.mode = 'MINIGAME';
  }

  // ---- ZELDA ICE SLIDE ----
  private tryPushZeldaStatue(dx: number, dy: number): void {
    if (this.state.roomEphemeral.slideQueue.length > 0) return;
    const [sx, sy] = this.state.roomEphemeral.statuePos;
    const nextX = sx + dx;
    const nextY = sy + dy;
    if (!this.canStatueOccupy(nextX, nextY)) {
      soundEngine.playSfx('bump');
      return;
    }

    this.setLayerFlag('zelda_statue_moved', true);
    const isIce = (x: number, y: number) => x >= 9 && x <= 12 && y >= 3 && y <= 5;
    const queue: Array<[number, number]> = [[nextX, nextY]];
    let cx = nextX;
    let cy = nextY;
    while (isIce(cx, cy)) {
      const slideX = cx + dx;
      const slideY = cy + dy;
      if (!this.canStatueOccupy(slideX, slideY)) break;
      cx = slideX;
      cy = slideY;
      queue.push([cx, cy]);
    }
    this.state.roomEphemeral.slideQueue = queue;
    this.state.roomEphemeral.slideTimer = 0.02;
    soundEngine.playSfx('switch');
  }

  private canStatueOccupy(x: number, y: number): boolean {
    if (isOuterHallWall(x, y)) return false;
    if (x === 7 && y === 4) return false; // center crystal
    if (x === 7 && y === 8) return false; // bonus chest
    if (x === 2 && y === 2) return false; // plinth
    if (x === 13 && y === 3) return false; // corner stone bumper
    const crystal = (this.getLayerFlag('crystal_state') as string) ?? 'red';
    const grid = this.getScenario().entities.find((e) => e.slot_id === 'floor_grid');
    const reds = (grid?.params.red_barriers as Array<[number, number]>) ?? [];
    const blues = (grid?.params.blue_barriers as Array<[number, number]>) ?? [];
    if (crystal === 'red' && reds.some(([bx, by]) => bx === x && by === y)) return false;
    if (crystal === 'blue' && blues.some(([bx, by]) => bx === x && by === y)) return false;
    return true;
  }

  private checkZeldaPlatePressed(): void {
    const [sx, sy] = this.state.roomEphemeral.statuePos;
    if (sx === 12 && sy === 6) {
      this.setLayerFlag('zelda_plate_pressed', true);
      soundEngine.playSfx('unlock');
      this.showToast('PLATE PRESSED! NORTH GATE OPEN!');
      saveHallState(this.state);
    }
  }

  // ---- STEALTH PATROL & DECOY ----
  private ringServiceBell(): void {
    this.state.roomEphemeral.lureTimer = 4.5;
    this.state.roomEphemeral.lureTile = [2, 3];
    this.state.roomEphemeral.guardPauseTimer = 0.1;
    soundEngine.playSfx('ring');
    this.bus.emitLocal('sound_lure', { tile: [2, 3], radius: 8 });
    this.showToast('BELL RUNG! GUARD DRAWN WEST!');
  }

  private updateStealth(dt: number): void {
    const eph = this.state.roomEphemeral;
    const waypoints: Array<[number, number]> = [
      [3, 2],
      [3, 7],
      [11, 7],
      [11, 2],
    ];

    if (eph.lureTimer > 0) {
      eph.lureTimer = Math.max(0, eph.lureTimer - dt);
    }

    if (eph.guardPauseTimer > 0) {
      eph.guardPauseTimer = Math.max(0, eph.guardPauseTimer - dt);
    } else {
      eph.guardMoveTimer += dt;
      const stepDelay = eph.guardAlertLevel === 'BRISK_SOUTH' ? 0.34 : 0.48;
      if (eph.guardMoveTimer >= stepDelay) {
        eph.guardMoveTimer = 0;
        if (eph.guardAlertLevel === 'BRISK_SOUTH') {
          this.stepGuardToward([7, 7]);
          if (eph.guardPos[0] === 7 && eph.guardPos[1] === 7) {
            eph.guardDir = 'DOWN';
            eph.guardPauseTimer = 1.6;
            eph.guardAlertLevel = 'PATROL';
          }
        } else if (eph.lureTimer > 0 && eph.lureTile) {
          this.stepGuardToward(eph.lureTile);
          if (eph.guardPos[0] === eph.lureTile[0] && eph.guardPos[1] === eph.lureTile[1]) {
            eph.guardDir = 'UP';
          }
        } else {
          const target = waypoints[eph.guardWaypointIdx];
          this.stepGuardToward(target);
          if (eph.guardPos[0] === target[0] && eph.guardPos[1] === target[1]) {
            eph.guardWaypointIdx = (eph.guardWaypointIdx + 1) % waypoints.length;
            eph.guardPauseTimer = 1.25;
            const nextWp = waypoints[eph.guardWaypointIdx];
            eph.guardDir = this.directionToward(eph.guardPos[0], eph.guardPos[1], nextWp[0], nextWp[1]);
          }
        }
      }
    }

    // Check vision cone detection
    if (!eph.hiddenInNook && this.isPlayerInGuardVision()) {
      eph.guardAlertLevel = 'WARN';
      eph.guardGraceTimer += dt;
      if (eph.guardGraceTimer >= 0.45) {
        this.triggerStealthCapture();
      }
    } else if (eph.guardAlertLevel === 'WARN') {
      eph.guardGraceTimer = Math.max(0, eph.guardGraceTimer - dt * 2);
      if (eph.guardGraceTimer === 0) {
        eph.guardAlertLevel = 'PATROL';
      }
    }
  }

  private stepGuardToward(target: [number, number]): void {
    const eph = this.state.roomEphemeral;
    const [gx, gy] = eph.guardPos;
    const dx = Math.sign(target[0] - gx);
    const dy = Math.sign(target[1] - gy);
    if (dx === 0 && dy === 0) return;

    const candidates: Array<[number, number, HallDirection]> = [];
    if (dx !== 0) candidates.push([gx + dx, gy, dx > 0 ? 'RIGHT' : 'LEFT']);
    if (dy !== 0) candidates.push([gx, gy + dy, dy > 0 ? 'DOWN' : 'UP']);

    for (const [nx, ny, dir] of candidates) {
      if (!isOuterHallWall(nx, ny) && !(nx === 7 && ny === 4)) {
        eph.guardPos = [nx, ny];
        eph.guardDir = dir;
        return;
      }
    }
  }

  private directionToward(x1: number, y1: number, x2: number, y2: number): HallDirection {
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'RIGHT' : 'LEFT';
    return dy >= 0 ? 'DOWN' : 'UP';
  }

  public getGuardVisionTiles(): Array<[number, number]> {
    const eph = this.state.roomEphemeral;
    const [gx, gy] = eph.guardPos;
    const [dx, dy] = DIR_VEC[eph.guardDir];
    const tiles: Array<[number, number]> = [];
    for (let dist = 1; dist <= 4; dist++) {
      const cx = gx + dx * dist;
      const cy = gy + dy * dist;
      if (isOuterHallWall(cx, cy) || (cx === 7 && cy === 4)) break; // center desk blocks sight
      tiles.push([cx, cy]);
    }
    return tiles;
  }

  private isPlayerInGuardVision(): boolean {
    return this.getGuardVisionTiles().some(([vx, vy]) => vx === this.playerX && vy === this.playerY);
  }

  private triggerStealthCapture(): void {
    soundEngine.playSfx('alert');
    this.setLayerFlag('stealth_no_alert_bonus', false);
    this.setLayerFlag('stealth_alert_triggered', true);
    this.bus.emitLocal('guard_alerted', { playerPos: [this.playerX, this.playerY] });

    // Soft reset to center_piece checkpoint
    this.state.roomEphemeral.guardGraceTimer = 0;
    this.state.roomEphemeral.guardAlertLevel = 'PATROL';
    this.state.roomEphemeral.guardPos = [11, 2];
    this.state.roomEphemeral.guardWaypointIdx = 0;
    this.playerX = 7;
    this.playerY = 5;
    this.fromX = 7;
    this.fromY = 5;
    this.toX = 7;
    this.toY = 5;
    this.isMoving = false;
    this.heldDirections.clear();
    this.showToast('SPOTTED! BACK TO DESK CHECKPOINT');
  }

  // ---- PATTERN PLAYBACK & PLATES ----
  private startObeliskPlayback(): void {
    this.state.roomEphemeral.obeliskPlaybackIdx = 0;
    this.state.roomEphemeral.obeliskPlaybackTimer = 0.05;
    this.state.roomEphemeral.obeliskActiveLight = null;
  }

  private getCurrentPatternSequence(): string[] {
    const stage = Number(this.getLayerFlag('pattern_stage') ?? 1);
    const obelisk = this.getScenario().entities.find((e) => e.entity_id === 'pattern_singing_obelisk');
    const stages = (obelisk?.params.stages as Record<string, string[]>) ?? {};
    return stages[String(stage)] ?? ['north', 'east', 'west'];
  }

  private updatePatternPlayback(dt: number): void {
    const eph = this.state.roomEphemeral;
    if (eph.obeliskPlaybackIdx < 0) return;

    const seq = this.getCurrentPatternSequence();
    eph.obeliskPlaybackTimer -= dt;
    if (eph.obeliskPlaybackTimer > 0) return;

    if (eph.obeliskActiveLight !== null) {
      eph.obeliskActiveLight = null;
      eph.obeliskPlaybackIdx += 1;
      eph.obeliskPlaybackTimer = 0.16;
      if (eph.obeliskPlaybackIdx >= seq.length) {
        eph.obeliskPlaybackIdx = -1;
      }
    } else if (eph.obeliskPlaybackIdx < seq.length) {
      eph.obeliskActiveLight = seq[eph.obeliskPlaybackIdx];
      soundEngine.playSfx('blip');
      eph.obeliskPlaybackTimer = 0.44;
    } else {
      eph.obeliskPlaybackIdx = -1;
    }
  }

  private handlePatternPlateStep(dir: string): void {
    const eph = this.state.roomEphemeral;
    const seq = this.getCurrentPatternSequence();
    const expected = seq[eph.patternBuffer.length];
    this.bus.emitLocal('pattern_plate_pressed', { dir });

    if (dir === expected) {
      eph.patternBuffer.push(dir);
      soundEngine.playSfx('confirm');
      if (eph.patternBuffer.length >= seq.length) {
        const stage = Number(this.getLayerFlag('pattern_stage') ?? 1);
        eph.patternBuffer = [];
        if (stage === 1) {
          this.setLayerFlag('pattern_stage', 2);
          soundEngine.playSfx('level_up');
          this.showToast('STAGE 1 CLEAR! WATCH STAGE 2');
          this.startObeliskPlayback();
        } else {
          this.setLayerFlag('pattern_seal_broken', true);
          const mistakes = Number(this.getLayerFlag('pattern_mistakes') ?? 0);
          if (mistakes === 0) {
            this.setLayerFlag('pattern_clean_bonus', true);
            this.giveItem('item_tuning_crest');
            this.showToast('CLEAN RUN! SEAL & CREST UNLOCKED!');
          } else {
            this.showToast('HARMONIC SEAL UNLOCKED!');
          }
          saveHallState(this.state);
        }
      }
    } else {
      const mistakes = Number(this.getLayerFlag('pattern_mistakes') ?? 0) + 1;
      this.setLayerFlag('pattern_mistakes', mistakes);
      eph.patternBuffer = [];
      soundEngine.playSfx('bump');
      this.showToast('WRONG NOTE—REPLAYING SEQUENCE');
      this.startObeliskPlayback();
    }
  }

  // ---- ECHO SHIFT IN-PLACE LAYER SWAP ----
  private toggleEchoLayer(): void {
    const current = (this.getLayerFlag('active_sub_layer') as string) ?? 'day';
    const next = current === 'day' ? 'horror_echo' : 'day';
    this.bus.emitGlobal('layer_switch_requested', { from: current, to: next });

    this.triggerDitherSwap(() => {
      this.setLayerFlag('active_sub_layer', next);
      // Safe-tile collision guardrail on swap
      const [sx, sy] = findNearestSafeTile(this.playerX, this.playerY, (x, y) => this.isTileBlocked(x, y));
      this.playerX = sx;
      this.playerY = sy;
      this.fromX = sx;
      this.fromY = sy;
      this.toX = sx;
      this.toY = sy;
      soundEngine.playSfx(next === 'horror_echo' ? 'shrink' : 'grow');
      this.bus.emitLocal('layer_ambience_shifted', { subLayer: next });
      this.bus.emitGlobal('layer_switch_completed', { to: next });
      this.showToast(next === 'horror_echo' ? 'SHIFTED: NIGHT ECHO' : 'SHIFTED: SUNLIT DAY');
      saveHallState(this.state);
    });
  }

  private completeCurrentScenario(): void {
    const scenarioId = this.state.global.activeScenario;
    const scenario = this.getScenario();
    const unlockFlag = scenario.entities.find((e) => e.slot_id === 'door_north')?.params
      .unlock_flag as string;
    if (unlockFlag) {
      this.setLayerFlag(unlockFlag, true);
    }

    // Stealth clean-run relic reward
    if (scenarioId === 'hall_stealth' && this.getLayerFlag('stealth_no_alert_bonus')) {
      this.giveItem('item_watchman_emblem');
    }

    if (!this.state.global.clearedSlices.includes(scenarioId)) {
      this.state.global.clearedSlices.push(scenarioId);
    }
    soundEngine.playSfx('badge');
    this.bus.emitGlobal('zone_exited', {
      scenarioId,
      runMode: this.state.global.runMode,
    });
    saveHallState(this.state);

    if (this.state.global.runMode === 'gauntlet') {
      const idx = GAUNTLET_ORDER.indexOf(scenarioId);
      if (idx >= 0 && idx + 1 < GAUNTLET_ORDER.length) {
        const nextId = GAUNTLET_ORDER[idx + 1];
        this.triggerDitherSwap(() => this.startScenario(nextId, 'gauntlet', true));
        return;
      }
    }
    this.mode = 'VICTORY_CARD';
  }

  private triggerDitherSwap(onMidpoint: () => void): void {
    this.ditherTimer = this.ditherDuration;
    this.pendingDitherAction = onMidpoint;
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 2.4;
  }
}
