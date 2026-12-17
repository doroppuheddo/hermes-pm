import { soundEngine } from '../audio/soundEngine';
import {
  ActiveBattle,
  awardExpAndCheckLevel,
  calculateCatchAttempt,
  calculateDamage,
  chooseEnemyMove,
  createStatStages,
  evolveMonster,
  getEffectiveSpeed,
} from '../battle/battleEngine';
import { ITEMS } from '../data/items';
import { CHAR_TO_TILE, MAPS, SOLID_TILES } from '../data/maps';
import { MOVES } from '../data/moves';
import { getPropDir, getPropFootprint, PROP_SPECS, rotateDirectionCW } from '../data/props';
import { createMonster, SPECIES } from '../data/species';
import {
  BattleAnimationState,
  Direction,
  GameButton,
  GameScreenMode,
  MapPropInstance,
  MonsterInstance,
  NpcDefinition,
  SaveData,
} from '../types';
import {
  createMinigameInstance,
  handleMinigameInput,
  updateMinigame,
} from '../../hall/mechanics/minigames';
import {
  findNearestSafeTile,
  GAUNTLET_ORDER,
  HALL_ITEMS,
  HALL_SCENARIOS,
  isOuterHallWall,
} from '../../hall/rooms/mansionHallGeometry';
import { HallEntityDef, HallScenarioId, MinigameConfig } from '../../hall/types';
import {
  createDefaultHallRuntime,
  ensureHallLayerState,
  ensureHallSave,
  getHallClueTexts,
  getHallEntityAt,
  getHallLayerFlag,
  getHeldHallItemIds,
  giveHallItem,
  HALL_NEXUS_DOORS,
  HallRoomRuntime,
  hasHallItem,
  isHallNorthDoorOpen,
  isHallTileBlocked,
  isHallWingMapId,
  setHallLayerFlag,
} from './hallBridge';
import {
  clearSavedGame,
  createInitialSaveData,
  hasSavedGame,
  loadSavedGame,
  saveGameData,
} from './storage';

const MART_STOCK = ['ember_orb', 'great_orb', 'potion', 'super_potion', 'cure_herb'];
const STARTER_IDS: Array<'pyrokit' | 'tideling' | 'mosslet'> = ['pyrokit', 'tideling', 'mosslet'];

export interface PendingEvolution {
  partyIndex: number;
  fromSpeciesId: string;
  toSpeciesId: string;
  timer: number;
  completed: boolean;
}

export class GameEngine {
  public mode: GameScreenMode = 'TITLE';
  public save: SaveData = createInitialSaveData();
  public hasSave = hasSavedGame();
  public titleCursor = 0; // 0: Continue (if save), 1: New Game

  // Overworld smooth movement
  public isMoving = false;
  public moveProgress = 0;
  public fromX = 5;
  public fromY = 8;
  public toX = 5;
  public toY = 8;
  public followerX = 5;
  public followerY = 8;
  public followerFromX = 5;
  public followerFromY = 8;
  public followerDir: Direction = 'DOWN';
  public isJumping = false;
  public walkStepToggle = 0;
  public grassRustleTimer = 0;

  // Held inputs for continuous smooth movement
  public heldDirections = new Set<Direction>();
  public runHeld = false;
  public autoRun = false;

  // Screen transition & area banner
  public transitionAlpha = 0;
  public transitionDir: 'NONE' | 'OUT' | 'IN' = 'NONE';
  private pendingWarp: { mapId: string; x: number; y: number; dir: Direction } | null = null;
  public bannerText = '';
  public bannerTimer = 0;
  public encounterFlashTimer = 0;
  private pendingBattleStart: (() => void) | null = null;
  public shrinkAnimTimer = 0;
  public shrinkAnimMode: 'SHRINK' | 'GROW' | null = null;
  private pendingShrinkAction: (() => void) | null = null;

  // Alert exclamation over trainer
  public alertNpcId: string | null = null;
  public alertTimer = 0;
  private pendingAlertBattle: NpcDefinition | null = null;

  // Dialogue & Interactive Riddle Choice Box
  public dialogueQueue: string[] = [];
  public dialogueAfterAction: (() => void) | null = null;
  public choicePrompt: {
    prompt: string;
    options: string[];
    cursor: number;
    onSelect: (idx: number) => void;
  } | null = null;

  // Menus & Cursors
  public starterCursor = 0;
  public startMenuCursor = 0;
  public partyCursor = 0;
  public partySwapIndex: number | null = null;
  public bagCursor = 0;
  public bagTab: 'ITEMS' | 'RELICS' = 'ITEMS';
  public bagTargetPartyMode = false;
  public dexCursor = 0;
  public martCursor = 0;

  // Mansion Hall unified wing runtime
  public hallRuntime: HallRoomRuntime = createDefaultHallRuntime();

  // Battle
  public battle: ActiveBattle | null = null;
  public battleAnim: BattleAnimationState | null = null;
  public battleCursor = 0;
  public moveCursor = 0;
  public battleBagCursor = 0;
  public battlePartyCursor = 0;
  public forcedSwitch = false;
  private battleStepQueue: Array<() => void> = [];
  private battleDelayTimer = 0;
  public pendingEvolutions: PendingEvolution[] = [];
  public activeEvolution: PendingEvolution | null = null;

  // Global time
  public animTime = 0;
  private playTimeAccum = 0;

  // Developer Debug Mode (off by default)
  public debugMode = false;
  public debugNoclip = false;
  public debugNoEncounters = false;
  public debugShowGrid = false;

  constructor() {
    this.hasSave = hasSavedGame();
    this.titleCursor = this.hasSave ? 0 : 1;
  }

  public resetGame(): void {
    clearSavedGame();
    this.hasSave = false;
    this.save = createInitialSaveData();
    this.mode = 'TITLE';
    this.titleCursor = 1;
    this.isMoving = false;
    this.moveProgress = 0;
    this.fromX = this.save.x;
    this.fromY = this.save.y;
    this.toX = this.save.x;
    this.toY = this.save.y;
    this.snapFollowerToPlayer();
    this.isJumping = false;
    this.heldDirections.clear();
    this.runHeld = false;
    this.autoRun = false;
    this.transitionAlpha = 0;
    this.transitionDir = 'NONE';
    this.pendingWarp = null;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.encounterFlashTimer = 0;
    this.pendingBattleStart = null;
    this.shrinkAnimTimer = 0;
    this.shrinkAnimMode = null;
    this.pendingShrinkAction = null;
    this.alertNpcId = null;
    this.alertTimer = 0;
    this.pendingAlertBattle = null;
    this.dialogueQueue = [];
    this.dialogueAfterAction = null;
    this.choicePrompt = null;
    this.battle = null;
    this.battleAnim = null;
    this.battleStepQueue = [];
    this.battleDelayTimer = 0;
    this.pendingEvolutions = [];
    this.activeEvolution = null;
    this.bagTab = 'ITEMS';
    this.hallRuntime = createDefaultHallRuntime();
    this.playTimeAccum = 0;
    this.debugNoclip = false;
    this.debugNoEncounters = false;
    soundEngine.playSfx('confirm');
  }

  public setDirectionHeld(dir: Direction, held: boolean): void {
    if (held) {
      this.heldDirections.add(dir);
    } else {
      this.heldDirections.delete(dir);
    }
  }

  public setRunHeld(held: boolean): void {
    this.runHeld = held;
  }

  public pressButton(btn: GameButton): void {
    soundEngine.unlock();

    if (
      this.transitionDir !== 'NONE' ||
      this.encounterFlashTimer > 0 ||
      this.alertTimer > 0 ||
      this.shrinkAnimTimer > 0
    ) {
      return;
    }

    switch (this.mode) {
      case 'TITLE':
        this.handleTitleInput(btn);
        break;
      case 'OVERWORLD':
        this.handleOverworldButton(btn);
        break;
      case 'DIALOGUE':
        if (this.choicePrompt) {
          if (btn === 'UP') {
            this.choicePrompt.cursor =
              (this.choicePrompt.cursor + this.choicePrompt.options.length - 1) %
              this.choicePrompt.options.length;
            soundEngine.playSfx('blip');
          } else if (btn === 'DOWN') {
            this.choicePrompt.cursor =
              (this.choicePrompt.cursor + 1) % this.choicePrompt.options.length;
            soundEngine.playSfx('blip');
          } else if (btn === 'A') {
            const picked = this.choicePrompt.cursor;
            const cb = this.choicePrompt.onSelect;
            this.choicePrompt = null;
            this.dialogueQueue = [];
            this.mode = 'OVERWORLD';
            cb(picked);
          } else if (btn === 'B') {
            soundEngine.playSfx('blip');
            this.choicePrompt = null;
            this.dialogueQueue = [];
            this.mode = 'OVERWORLD';
          }
        } else if (btn === 'A' || btn === 'B') {
          soundEngine.playSfx('blip');
          this.advanceDialogue();
        }
        break;
      case 'STARTER_PICK':
        this.handleStarterPickInput(btn);
        break;
      case 'START_MENU':
        this.handleStartMenuInput(btn);
        break;
      case 'PARTY_VIEW':
        this.handlePartyViewInput(btn);
        break;
      case 'BAG_VIEW':
        this.handleBagViewInput(btn);
        break;
      case 'DEX_VIEW':
        this.handleDexViewInput(btn);
        break;
      case 'MART_VIEW':
        this.handleMartViewInput(btn);
        break;
      case 'BATTLE':
        this.handleBattleInput(btn);
        break;
      case 'EVOLUTION':
        if (btn === 'A' && this.activeEvolution?.completed) {
          soundEngine.playSfx('confirm');
          this.nextEvolutionOrOverworld();
        }
        break;
      case 'MINIGAME':
        this.handleHallMinigameInput(btn);
        break;
    }
  }

  public update(dt: number): void {
    this.animTime += dt;

    if (this.mode !== 'TITLE') {
      this.playTimeAccum += dt;
      if (this.playTimeAccum >= 1) {
        this.save.playTimeSeconds += Math.floor(this.playTimeAccum);
        this.playTimeAccum %= 1;
      }
    }

    // Update music theme
    if (this.mode === 'TITLE') {
      soundEngine.setMusicTheme('TITLE');
    } else if (this.mode === 'BATTLE' || this.mode === 'EVOLUTION') {
      soundEngine.setMusicTheme(this.battle?.isGymLeader ? 'GYM' : 'BATTLE');
    } else if (this.mode === 'MINIGAME') {
      soundEngine.setMusicTheme('GYM');
    } else if (this.save.mapId.startsWith('manor_') || this.save.mapId.startsWith('hall_')) {
      soundEngine.setMusicTheme('MANOR');
    } else {
      soundEngine.setMusicTheme('OVERWORLD');
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }
    if (this.grassRustleTimer > 0) {
      this.grassRustleTimer = Math.max(0, this.grassRustleTimer - dt);
    }

    // Screen fade warp
    if (this.transitionDir === 'OUT') {
      this.transitionAlpha = Math.min(1, this.transitionAlpha + dt * 5.5);
      if (this.transitionAlpha >= 1 && this.pendingWarp) {
        this.save.mapId = this.pendingWarp.mapId;
        if (this.save.mapId === 'cinderbrook' || this.save.mapId === 'heal_center') {
          this.save.flags.visitedCinderbrook = true;
        }
        this.save.x = this.pendingWarp.x;
        this.save.y = this.pendingWarp.y;
        this.save.dir = this.pendingWarp.dir;
        this.fromX = this.save.x;
        this.fromY = this.save.y;
        this.toX = this.save.x;
        this.toY = this.save.y;
        this.snapFollowerToPlayer();
        this.isMoving = false;
        this.pendingWarp = null;
        this.transitionDir = 'IN';
        this.enterHallMapSetup(this.save.mapId);
        this.showMapBanner(MAPS[this.save.mapId].name);
      }
      return;
    } else if (this.transitionDir === 'IN') {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 5.5);
      if (this.transitionAlpha <= 0) {
        this.transitionDir = 'NONE';
      }
      return;
    }

    // Encounter flash wipe
    if (this.encounterFlashTimer > 0) {
      this.encounterFlashTimer = Math.max(0, this.encounterFlashTimer - dt);
      if (this.encounterFlashTimer === 0 && this.pendingBattleStart) {
        const fn = this.pendingBattleStart;
        this.pendingBattleStart = null;
        fn();
      }
      return;
    }

    // Shrink / Grow squash-and-stretch morph
    if (this.shrinkAnimTimer > 0) {
      this.shrinkAnimTimer = Math.max(0, this.shrinkAnimTimer - dt);
      if (this.shrinkAnimTimer === 0 && this.pendingShrinkAction) {
        const fn = this.pendingShrinkAction;
        this.pendingShrinkAction = null;
        this.shrinkAnimMode = null;
        fn();
      }
      return;
    }

    // Trainer spot exclamation
    if (this.alertTimer > 0) {
      this.alertTimer = Math.max(0, this.alertTimer - dt);
      if (this.alertTimer === 0 && this.pendingAlertBattle) {
        const npc = this.pendingAlertBattle;
        this.pendingAlertBattle = null;
        this.alertNpcId = null;
        this.openDialogue(npc.dialogue, () => this.startTrainerBattle(npc));
      }
      return;
    }

    // Minigame animation
    if (this.mode === 'MINIGAME' && this.hallRuntime.activeMinigame) {
      updateMinigame(this.hallRuntime.activeMinigame, dt);
      return;
    }

    // Overworld tile interpolation
    if (this.mode === 'OVERWORLD') {
      // Mansion Hall Wing timers & real-time updates
      if (isHallWingMapId(this.save.mapId)) {
        this.updateHallWingRealtime(this.save.mapId, dt);
      }

      if (this.isMoving) {
        const speed = this.isJumping ? 5.2 : this.runHeld || this.autoRun ? 10.5 : 6.4;
        this.moveProgress += dt * speed;
        if (this.moveProgress >= 1) {
          this.moveProgress = 0;
          this.isMoving = false;
          this.isJumping = false;
          this.save.x = this.toX;
          this.save.y = this.toY;
          this.fromX = this.save.x;
          this.fromY = this.save.y;
          this.onTileLanded();
        }
      }

      if (!this.isMoving && this.mode === 'OVERWORLD') {
        const nextDir = this.getPriorityHeldDirection();
        if (nextDir) {
          this.tryStep(nextDir);
        }
      }
    }

    // Battle animations & step sequencing
    if (this.mode === 'BATTLE' && this.battleAnim) {
      this.updateBattle(dt);
    }

    // Evolution animation
    if (this.mode === 'EVOLUTION' && this.activeEvolution) {
      this.activeEvolution.timer += dt;
      if (!this.activeEvolution.completed && this.activeEvolution.timer >= 2.2) {
        this.activeEvolution.completed = true;
        const mon = this.save.party[this.activeEvolution.partyIndex];
        evolveMonster(mon, this.activeEvolution.toSpeciesId);
        this.markSpeciesSeenAndCaught(this.activeEvolution.toSpeciesId, true);
        soundEngine.playSfx('level_up');
        saveGameData(this.save);
      }
    }
  }

  private getPriorityHeldDirection(): Direction | null {
    const order: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
    for (const d of order) {
      if (this.heldDirections.has(d)) return d;
    }
    return null;
  }

  private handleTitleInput(btn: GameButton): void {
    if (btn === 'UP' || btn === 'DOWN') {
      if (this.hasSave) {
        this.titleCursor = this.titleCursor === 0 ? 1 : 0;
        soundEngine.playSfx('blip');
      }
    } else if (btn === 'A' || btn === 'START') {
      soundEngine.playSfx('confirm');
      if (this.titleCursor === 0 && this.hasSave) {
        const loaded = loadSavedGame();
        if (loaded) {
          this.save = loaded;
          this.fromX = this.save.x;
          this.fromY = this.save.y;
          this.toX = this.save.x;
          this.toY = this.save.y;
          this.snapFollowerToPlayer();
          this.enterHallMapSetup(this.save.mapId);
          this.mode = 'OVERWORLD';
          this.showMapBanner(MAPS[this.save.mapId].name);
          return;
        }
      }
      // Start fresh adventure
      this.save = createInitialSaveData();
      this.fromX = this.save.x;
      this.fromY = this.save.y;
      this.toX = this.save.x;
      this.toY = this.save.y;
      this.snapFollowerToPlayer();
      this.mode = 'OVERWORLD';
      this.openDialogue([
        'Welcome to TIMBERBROOK! Step onto the glowing SHRINK STUMP—or press C (SHRINK)—to shrink to thumb size, or visit ROWAN’S STUDIO east for a partner!',
      ]);
    }
  }

  private handleOverworldButton(btn: GameButton): void {
    if (this.isMoving) return;

    if (btn === 'START') {
      soundEngine.playSfx('confirm');
      this.startMenuCursor = 0;
      this.mode = 'START_MENU';
      return;
    }

    if (btn === 'SELECT') {
      this.autoRun = !this.autoRun;
      soundEngine.playSfx('blip');
      this.showMapBanner(this.autoRun ? 'RUNNING SHOES: ON' : 'RUNNING SHOES: OFF');
      return;
    }

    if (btn === 'SHRINK') {
      this.toggleShrink();
      return;
    }

    if (btn === 'ROTATE') {
      this.rotateFacing();
      return;
    }

    if (btn === 'A') {
      this.interactFacing();
    }
  }

  public toggleShrink(): void {
    if (this.mode !== 'OVERWORLD' || this.isMoving || this.shrinkAnimTimer > 0) return;
    if (this.save.mapId === 'hall_echo_shift') {
      this.toggleHallEchoLayer();
      return;
    }
    const map = MAPS[this.save.mapId];
    if (map.isIndoor || map.id === 'manor_garden') {
      soundEngine.playSfx('bump');
      this.openDialogue([
        map.id === 'manor_garden' || map.id.startsWith('hall_')
          ? 'A strange crest seal prevents shrinking inside Crestwood Manor!'
          : 'You can only change scale outdoors! Step outside first.',
      ]);
      return;
    }

    this.heldDirections.clear();
    const currentlyTiny = Boolean(this.save.isTiny || map.isGiantWorld);

    if (!currentlyTiny) {
      soundEngine.playSfx('shrink');
      this.shrinkAnimMode = 'SHRINK';
      this.shrinkAnimTimer = 0.45;
      const targetGiantMap = this.save.mapId === 'cinderbrook' ? 'puddle_lake' : 'giant_meadow';
      const destX = targetGiantMap === 'puddle_lake' ? 12 : 11;
      const destY = targetGiantMap === 'puddle_lake' ? 5 : 15;
      this.pendingShrinkAction = () => {
        this.save.returnMapId = this.save.mapId;
        this.save.returnX = this.save.x;
        this.save.returnY = this.save.y;
        this.save.returnDir = this.save.dir;
        this.save.isTiny = true;
        this.pendingWarp = { mapId: targetGiantMap, x: destX, y: destY, dir: 'DOWN' };
        this.transitionDir = 'OUT';
      };
    } else {
      soundEngine.playSfx('grow');
      this.shrinkAnimMode = 'GROW';
      this.shrinkAnimTimer = 0.45;
      const retMap = this.save.returnMapId ?? (this.save.mapId === 'puddle_lake' ? 'cinderbrook' : 'ashenvale');
      const retX = this.save.returnX ?? (retMap === 'cinderbrook' ? 9 : 9);
      const retY = this.save.returnY ?? (retMap === 'cinderbrook' ? 13 : 11);
      const retDir = this.save.returnDir ?? 'DOWN';
      this.pendingShrinkAction = () => {
        this.save.isTiny = false;
        this.pendingWarp = { mapId: retMap, x: retX, y: retY, dir: retDir };
        this.transitionDir = 'OUT';
      };
    }
  }

  private isNpcVisible(npc: NpcDefinition): boolean {
    if (npc.requiredFlagAbsent && this.save.flags[npc.requiredFlagAbsent]) return false;
    if (npc.requiredFlagPresent && !this.save.flags[npc.requiredFlagPresent]) return false;
    if (npc.itemPickup && this.save.flags[`looted_${npc.id}`]) return false;
    return true;
  }

  private isPropVisible(prop: MapPropInstance): boolean {
    if (prop.requiredFlagAbsent && this.save.flags[prop.requiredFlagAbsent]) return false;
    if (prop.requiredFlagPresent && !this.save.flags[prop.requiredFlagPresent]) return false;
    if (prop.pickupTool && this.save.flags[prop.pickupTool.flag]) return false;
    if (prop.kind === 'THORN_BUSH' && this.save.flags[`cut_${prop.id}`]) return false;
    return true;
  }

  private getPropAt(mapId: string, x: number, y: number): MapPropInstance | undefined {
    const map = MAPS[mapId];
    for (const prop of map.props ?? []) {
      if (!this.isPropVisible(prop)) continue;
      const dir = getPropDir(prop, this.save.propDirs);
      const { widthTiles, heightTiles } = getPropFootprint(prop.kind, dir);
      if (
        x >= prop.x &&
        x < prop.x + widthTiles &&
        y >= prop.y &&
        y < prop.y + heightTiles
      ) {
        return prop;
      }
    }
    return undefined;
  }

  private canRotateProp(mapId: string, prop: MapPropInstance, nextDir: Direction): boolean {
    const map = MAPS[mapId];
    const { widthTiles, heightTiles } = getPropFootprint(prop.kind, nextDir);
    for (let dy = 0; dy < heightTiles; dy++) {
      for (let dx = 0; dx < widthTiles; dx++) {
        const px = prop.x + dx;
        const py = prop.y + dy;
        if (px < 0 || py < 0 || px >= map.width || py >= map.height) return false;
        if (px === this.save.x && py === this.save.y) return false;
        const tile = this.getTileAt(mapId, px, py);
        if (!tile || SOLID_TILES.has(tile)) return false;
        if (map.warps.some((w) => w.x === px && w.y === py)) return false;
        if (this.getNpcAt(mapId, px, py)) return false;
        const other = this.getPropAt(mapId, px, py);
        if (other && other.id !== prop.id) return false;
      }
    }
    return true;
  }

  private rotateFacing(): void {
    if (this.save.mapId === 'hall_stealth' && hasHallItem(this.save, 'hall_stealth', 'item_service_bell')) {
      this.ringHallServiceBell();
      return;
    }
    if (this.save.mapId === 'hall_echo_shift') {
      this.toggleHallEchoLayer();
      return;
    }

    const dx = this.save.dir === 'LEFT' ? -1 : this.save.dir === 'RIGHT' ? 1 : 0;
    const dy = this.save.dir === 'UP' ? -1 : this.save.dir === 'DOWN' ? 1 : 0;
    const tx = this.save.x + dx;
    const ty = this.save.y + dy;

    const prop = this.getPropAt(this.save.mapId, tx, ty);
    if (prop) {
      const curDir = getPropDir(prop, this.save.propDirs);
      const nextDir = rotateDirectionCW(curDir);
      if (!this.canRotateProp(this.save.mapId, prop, nextDir)) {
        soundEngine.playSfx('bump');
        this.showMapBanner('NO ROOM TO TURN!');
        return;
      }
      if (!this.save.propDirs) this.save.propDirs = {};
      this.save.propDirs[prop.id] = nextDir;
      saveGameData(this.save);
      soundEngine.playSfx('switch');
      this.showMapBanner(`${PROP_SPECS[prop.kind].label.toUpperCase()} -> ${nextDir}`);
      return;
    }

    const npc = this.getNpcAt(this.save.mapId, tx, ty);
    if (npc && npc.sprite !== 'LOCKED_DOOR') {
      if (!this.save.npcDirs) this.save.npcDirs = {};
      const curDir = this.save.npcDirs[npc.id] ?? npc.dir;
      const nextDir = rotateDirectionCW(curDir);
      this.save.npcDirs[npc.id] = nextDir;
      saveGameData(this.save);
      soundEngine.playSfx('blip');
      return;
    }

    this.save.dir = rotateDirectionCW(this.save.dir);
    soundEngine.playSfx('blip');
  }

  private snapFollowerToPlayer(): void {
    this.followerFromX = this.save.x;
    this.followerFromY = this.save.y;
    this.followerX = this.save.x;
    this.followerY = this.save.y;
    this.followerDir = this.save.dir;
  }

  private getNpcAt(mapId: string, x: number, y: number): NpcDefinition | undefined {
    const map = MAPS[mapId];
    return map.npcs.find((n) => n.x === x && n.y === y && this.isNpcVisible(n));
  }

  private getTileAt(mapId: string, x: number, y: number) {
    const map = MAPS[mapId];
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
    const ch = map.tiles[y]?.[x] ?? 'T';
    return CHAR_TO_TILE[ch] ?? 'GRASS';
  }

  private tryStep(dir: Direction): void {
    this.save.dir = dir;
    const dx = dir === 'LEFT' ? -1 : dir === 'RIGHT' ? 1 : 0;
    const dy = dir === 'UP' ? -1 : dir === 'DOWN' ? 1 : 0;
    const nx = this.save.x + dx;
    const ny = this.save.y + dy;

    const map = MAPS[this.save.mapId];
    if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) {
      soundEngine.playSfx('bump');
      return;
    }

    const noclip = this.debugMode && this.debugNoclip;

    // Check warp first if stepping onto warp tile
    const warp = map.warps.find((w) => w.x === nx && w.y === ny);
    if (warp && warp.targetMapId === 'ember_trail' && !this.save.flags.hasStarter && !noclip) {
      this.heldDirections.clear();
      soundEngine.playSfx('bump');
      this.openDialogue([
        "HOLD ON! Wild creatures roam Greenleaf Cliffs! Visit Prof. Rowan's studio east for a partner first—or try the Shrink Stump to explore Grassblade Forest!",
      ]);
      return;
    }

    const tile = this.getTileAt(this.save.mapId, nx, ny);
    if (!tile) return;

    if (!noclip) {
      // One-way cliff ledge jump south
      if (tile === 'LEDGE_DOWN') {
        if (dir === 'DOWN') {
          const landY = ny + 1;
          const landTile = this.getTileAt(this.save.mapId, nx, landY);
          const landProp = this.getPropAt(this.save.mapId, nx, landY);
          if (
            landTile &&
            !SOLID_TILES.has(landTile) &&
            !this.getNpcAt(this.save.mapId, nx, landY) &&
            !(landProp && PROP_SPECS[landProp.kind].solid)
          ) {
            soundEngine.playSfx('jump');
            this.isMoving = true;
            this.isJumping = true;
            this.moveProgress = 0;
            this.fromX = this.save.x;
            this.fromY = this.save.y;
            this.toX = nx;
            this.toY = landY;
            this.walkStepToggle = 1 - this.walkStepToggle;
            return;
          }
        }
        soundEngine.playSfx('bump');
        return;
      }

      const blockingProp = this.getPropAt(this.save.mapId, nx, ny);
      if (
        SOLID_TILES.has(tile) ||
        this.getNpcAt(this.save.mapId, nx, ny) ||
        (blockingProp && PROP_SPECS[blockingProp.kind].solid)
      ) {
        soundEngine.playSfx('bump');
        return;
      }

      // Mansion Hall wing dynamic obstacles & pushable Zelda statue
      if (isHallWingMapId(this.save.mapId)) {
        if (this.save.mapId === 'hall_zelda') {
          const [sx, sy] = this.hallRuntime.statuePos;
          if (nx === sx && ny === sy) {
            this.tryPushHallZeldaStatue(dx, dy);
            return;
          }
        }
        const isSouthReturnWarp = nx === 7 && ny === 9;
        if (!isSouthReturnWarp && isHallTileBlocked(this.save, this.hallRuntime, this.save.mapId, nx, ny)) {
          soundEngine.playSfx('bump');
          return;
        }
      }
    }

    this.followerFromX = this.followerX;
    this.followerFromY = this.followerY;
    this.followerX = this.save.x;
    this.followerY = this.save.y;
    this.followerDir = dir;

    this.isMoving = true;
    this.isJumping = false;
    this.moveProgress = 0;
    this.fromX = this.save.x;
    this.fromY = this.save.y;
    this.toX = nx;
    this.toY = ny;
    this.walkStepToggle = 1 - this.walkStepToggle;
  }

  private onTileLanded(): void {
    const map = MAPS[this.save.mapId];

    // Check warps
    const warp = map.warps.find((w) => w.x === this.save.x && w.y === this.save.y);
    if (warp) {
      soundEngine.playSfx('blip');
      this.heldDirections.clear();
      if (isHallWingMapId(map.id) && this.save.x === 7 && this.save.y === 0) {
        this.completeHallWing(map.id);
        return;
      }
      if (isHallWingMapId(map.id) && this.save.x === 7 && this.save.y === 9) {
        ensureHallSave(this.save).gauntletActive = false;
      }
      if (warp.targetMapId === 'mushroom_inside') {
        this.save.lastMushroomExit = { mapId: map.id, x: this.save.x, y: this.save.y + 1 };
      }
      if (map.id === 'mushroom_inside') {
        const exit = this.save.lastMushroomExit ?? { mapId: 'giant_meadow', x: 6, y: 6 };
        this.pendingWarp = {
          mapId: exit.mapId,
          x: exit.x,
          y: exit.y,
          dir: 'DOWN',
        };
      } else {
        this.pendingWarp = {
          mapId: warp.targetMapId,
          x: warp.targetX,
          y: warp.targetY,
          dir: warp.targetDir ?? this.save.dir,
        };
      }
      if (map.id === 'manor_1f' && warp.targetMapId === 'manor_grounds' && !this.save.flags.manor_escaped) {
        this.save.flags.manor_escaped = true;
        this.save.gold += 1200;
        if (!this.save.badges.includes('MANOR CREST')) {
          this.save.badges.push('MANOR CREST');
        }
        saveGameData(this.save);
        soundEngine.playSfx('badge');
        this.showMapBanner('MANOR ESCAPE! +1200G');
      }
      this.transitionDir = 'OUT';
      return;
    }

    // Mansion Hall floor tile triggers (creaks, stealth nook & planks, pattern plates)
    if (isHallWingMapId(map.id)) {
      this.onHallTileLanded(map.id);
      return;
    }

    // Shrink Stump step trigger
    const steppedTile = this.getTileAt(this.save.mapId, this.save.x, this.save.y);
    if (steppedTile === 'SHRINK_STUMP') {
      this.toggleShrink();
      return;
    }

    // Manor Floor Switch puzzle trigger
    if (steppedTile === 'FLOOR_SWITCH') {
      const switchKey = `switch_${this.save.mapId}_${this.save.x}_${this.save.y}`;
      if (!this.save.flags[switchKey]) {
        this.save.flags[switchKey] = true;
        soundEngine.playSfx('switch');
        this.checkManorSwitchSet();
        saveGameData(this.save);
      }
    }

    const skipEncounters = this.debugMode && this.debugNoEncounters;

    // Check trainer line-of-sight
    if (!skipEncounters) {
      const spottedBy = this.checkTrainerSight();
      if (spottedBy) {
        this.heldDirections.clear();
        soundEngine.playSfx('alert');
        this.alertNpcId = spottedBy.id;
        this.alertTimer = 0.6;
        this.pendingAlertBattle = spottedBy;
        return;
      }
    }

    // Tall grass wild encounter
    if (steppedTile === 'TALL_GRASS') {
      this.grassRustleTimer = 0.25;
      soundEngine.playSfx('grass_step');
      if (!skipEncounters && map.encounters.length > 0 && this.save.party.some((m) => m.currentHp > 0)) {
        if (Math.random() < 0.14) {
          this.heldDirections.clear();
          this.triggerWildEncounter();
        }
      }
    }
  }

  private checkTrainerSight(): NpcDefinition | null {
    const map = MAPS[this.save.mapId];
    for (const npc of map.npcs) {
      if (!npc.trainer || npc.trainer.sightRange <= 0) continue;
      if (this.save.flags[`defeated_${npc.id}`]) continue;
      if (!this.isNpcVisible(npc)) continue;

      const npcDir = this.save.npcDirs?.[npc.id] ?? npc.dir;
      const dx = npcDir === 'LEFT' ? -1 : npcDir === 'RIGHT' ? 1 : 0;
      const dy = npcDir === 'UP' ? -1 : npcDir === 'DOWN' ? 1 : 0;

      for (let dist = 1; dist <= npc.trainer.sightRange; dist++) {
        const cx = npc.x + dx * dist;
        const cy = npc.y + dy * dist;
        if (cx === this.save.x && cy === this.save.y) {
          return npc;
        }
        const tile = this.getTileAt(this.save.mapId, cx, cy);
        const prop = this.getPropAt(this.save.mapId, cx, cy);
        if (!tile || SOLID_TILES.has(tile) || this.getNpcAt(this.save.mapId, cx, cy) || (prop && PROP_SPECS[prop.kind].solid)) break;
      }
    }
    return null;
  }

  private interactFacing(): void {
    if (isHallWingMapId(this.save.mapId)) {
      this.interactHallFacing(this.save.mapId);
      return;
    }

    const dx = this.save.dir === 'LEFT' ? -1 : this.save.dir === 'RIGHT' ? 1 : 0;
    const dy = this.save.dir === 'UP' ? -1 : this.save.dir === 'DOWN' ? 1 : 0;
    const tx = this.save.x + dx;
    const ty = this.save.y + dy;

    const npc = this.getNpcAt(this.save.mapId, tx, ty);
    if (npc) {
      if (npc.id === 'nexus_gauntlet_altar') {
        this.openNexusGauntletPrompt();
        return;
      }
      // Face player
      const faceDir: Direction =
        this.save.dir === 'UP'
          ? 'DOWN'
          : this.save.dir === 'DOWN'
          ? 'UP'
          : this.save.dir === 'LEFT'
          ? 'RIGHT'
          : 'LEFT';
      if (npc.critter?.behavior !== 'SLEEP' && npc.sprite !== 'LOCKED_DOOR') {
        if (!this.save.npcDirs) this.save.npcDirs = {};
        this.save.npcDirs[npc.id] = faceDir;
      }

      if (npc.starterChoice) {
        soundEngine.playSfx('confirm');
        this.starterCursor = STARTER_IDS.indexOf(npc.starterChoice);
        this.mode = 'STARTER_PICK';
        return;
      }

      if (npc.itemPickup) {
        soundEngine.playSfx('confirm');
        this.addItem(npc.itemPickup.itemId, npc.itemPickup.quantity);
        this.save.flags[`looted_${npc.id}`] = true;
        saveGameData(this.save);
        this.openDialogue(npc.dialogue);
        return;
      }

      if (npc.healsParty) {
        soundEngine.playSfx('confirm');
        this.openDialogue(npc.dialogue, () => {
          this.healWholeParty();
          soundEngine.playSfx('heal');
          saveGameData(this.save);
          this.openDialogue(['All your monsters are rested and back at full HP!']);
        });
        return;
      }

      if (npc.lockedDoor) {
        const keys = this.save.manorKeys ?? [];
        const hasKey = npc.lockedDoor.requiredKeyId
          ? keys.includes(npc.lockedDoor.requiredKeyId)
          : false;
        const hasFlag = npc.lockedDoor.requiredFlag
          ? Boolean(this.save.flags[npc.lockedDoor.requiredFlag])
          : false;
        if (hasKey || hasFlag) {
          soundEngine.playSfx('unlock');
          this.save.flags[npc.lockedDoor.unlockFlag] = true;
          saveGameData(this.save);
          this.openDialogue([
            `Unlocked the ${npc.lockedDoor.doorName}!`,
          ]);
        } else {
          soundEngine.playSfx('bump');
          this.openDialogue([npc.lockedDoor.lockedMessage]);
        }
        return;
      }

      if (npc.riddle) {
        const r = npc.riddle;
        if (r.setsFlag && this.save.flags[r.setsFlag]) {
          soundEngine.playSfx('blip');
          this.openDialogue(['You already solved this riddle and unlocked its Crest Key!']);
          return;
        }
        soundEngine.playSfx('confirm');
        this.heldDirections.clear();
        this.choicePrompt = {
          prompt: r.prompt,
          options: r.options,
          cursor: 0,
          onSelect: (pickedIdx: number) => {
            if (pickedIdx === r.correctIndex) {
              if (r.setsFlag) this.save.flags[r.setsFlag] = true;
              if (r.rewardKey) {
                if (!this.save.manorKeys) this.save.manorKeys = [];
                if (!this.save.manorKeys.includes(r.rewardKey.keyId)) {
                  this.save.manorKeys.push(r.rewardKey.keyId);
                }
                soundEngine.playSfx(r.rewardKey.keyId === 'key_master' ? 'badge' : 'unlock');
              } else {
                soundEngine.playSfx('unlock');
              }
              saveGameData(this.save);
              this.openDialogue([r.successText]);
            } else {
              soundEngine.playSfx('bump');
              this.openDialogue([r.wrongText]);
            }
          },
        };
        this.mode = 'DIALOGUE';
        return;
      }

      if (npc.opensMart) {
        soundEngine.playSfx('confirm');
        this.martCursor = 0;
        this.mode = 'MART_VIEW';
        return;
      }

      if (npc.trainer) {
        if (this.save.flags[`defeated_${npc.id}`]) {
          soundEngine.playSfx('blip');
          this.openDialogue(npc.trainer.afterDialogue);
          return;
        }
        if (this.save.party.length === 0) {
          soundEngine.playSfx('blip');
          this.openDialogue(['Pick a starter monster from the orbs on the table first!']);
          return;
        }
        soundEngine.playSfx('alert');
        this.openDialogue(npc.dialogue, () => this.startTrainerBattle(npc));
        return;
      }

      soundEngine.playSfx('blip');
      this.openDialogue(npc.dialogue);
      return;
    }

    // Check interactive / usable prop facing
    const prop = this.getPropAt(this.save.mapId, tx, ty);
    if (prop) {
      this.interactWithProp(prop);
      return;
    }

    // Check sign or Shrink Stump facing
    const tile = this.getTileAt(this.save.mapId, tx, ty);
    if (tile === 'SHRINK_STUMP') {
      this.toggleShrink();
      return;
    }
    if (tile === 'SIGN') {
      soundEngine.playSfx('blip');
      const mapSignMsg: Record<string, string> = {
        ashenvale: "TIMBERBROOK: West to Crossroads and the Pear Roads. East to Crestwood Manor. Step on the Shrink Stump or press C to shrink to thumb size!",
        ember_trail: 'GREENLEAF CLIFFS: North to Brookhaven. Hop down layered ledges for quick returns!',
        cinderbrook: 'BROOKHAVEN: Timber Inn & Mart (West) · Sunstone Grotto (East) · Shrink Stump -> Puddle Lake!',
        giant_meadow: 'GRASSBLADE FOREST: Mushroom houses ahead · East to Puddle Lake · Press C (SHRINK) to grow tall!',
        manor_grounds: 'CRESTWOOD MANOR: An ancient 3-story estate of riddles, locked doors & hidden Crest Keys!',
      };
      this.openDialogue([mapSignMsg[this.save.mapId] ?? 'ADVENTURER TIPS: Press START to Save or C (SHRINK) to change size outdoors!']);
      return;
    }
  }

  private interactWithProp(prop: MapPropInstance): void {
    if (prop.pickupTool) {
      soundEngine.playSfx('unlock');
      this.save.flags[prop.pickupTool.flag] = true;
      saveGameData(this.save);
      this.openDialogue([
        `Picked up ${prop.pickupTool.toolName}! Walk up to any Thorny Briar bush and press A to snip it away!`,
      ]);
      return;
    }

    if (prop.kind === 'THORN_BUSH') {
      if (this.save.flags.hasScissors) {
        soundEngine.playSfx('snip');
        this.save.flags[`cut_${prop.id}`] = true;
        saveGameData(this.save);
        this.openDialogue(['Snip-snap! Used your GARDEN SCISSORS to clear the thorny briar!']);
      } else {
        soundEngine.playSfx('bump');
        this.openDialogue([
          'Thick thorny briars block the way! Find the GARDEN SCISSORS inside your Timber Cottage to snip through.',
        ]);
      }
      return;
    }

    if (prop.kind === 'TV') {
      soundEngine.playSfx('confirm');
      const onKey = `tv_on_${prop.id}`;
      const chKeyA = `tv_chA_${prop.id}`;
      const chKeyB = `tv_chB_${prop.id}`;
      const wasOn = Boolean(this.save.flags[onKey]);
      if (!wasOn) {
        this.save.flags[onKey] = true;
        this.save.flags[chKeyA] = true;
        this.save.flags[chKeyB] = false;
        this.openDialogue([
          'TV CLICK! [CH.1 ADVENTURE REPORT]: Giant grassblades & mushroom houses spotted near the Shrink Stump!',
        ]);
      } else if (this.save.flags[chKeyA] && !this.save.flags[chKeyB]) {
        this.save.flags[chKeyA] = false;
        this.save.flags[chKeyB] = true;
        this.openDialogue([
          'TV CLICK! [CH.2 MANOR MYSTERY]: Four Crest Keys guard the halls of Crestwood Manor east of town!',
        ]);
      } else {
        this.save.flags[onKey] = false;
        this.save.flags[chKeyA] = false;
        this.save.flags[chKeyB] = false;
        this.openDialogue(['You switched the Retro TV off.']);
      }
      saveGameData(this.save);
      return;
    }

    if (prop.kind === 'TELEPHONE') {
      soundEngine.playSfx('ring');
      const caught = this.save.caughtSpecies.length;
      const keys = (this.save.manorKeys ?? []).length;
      const partyCount = this.save.party.length;
      const scissorHint = this.save.flags.hasScissors
        ? 'Your Garden Scissors are ready to trim thorny bushes!'
        : 'Tip: Check the craft stand in Timber Cottage for Mom’s Garden Scissors!';
      this.openDialogue([
        `RING-RING! PROF. ROWAN: "Hello ${this.save.playerName}! You have ${partyCount} partners, ${caught}/12 Dex caught, and ${keys}/4 Manor Keys!"`,
        scissorHint,
      ]);
      return;
    }

    if (prop.kind === 'CAR_RED' || prop.kind === 'CAR_MINT') {
      soundEngine.playSfx('horn');
      if (prop.itemReward && !this.save.flags[prop.itemReward.flag]) {
        this.addItem(prop.itemReward.itemId, prop.itemReward.quantity);
        this.save.flags[prop.itemReward.flag] = true;
        saveGameData(this.save);
        this.openDialogue([prop.itemReward.message]);
        return;
      }
      this.openDialogue(
        prop.dialogue ?? ['HONK-HONK! A freshly polished retro car—ready for scenic countryside drives!']
      );
      return;
    }

    soundEngine.playSfx('blip');
    if (prop.dialogue && prop.dialogue.length > 0) {
      this.openDialogue(prop.dialogue);
      return;
    }

    if (prop.kind === 'PLANT') {
      this.openDialogue(['The lush potted fern smells like crisp morning dew!']);
    } else if (prop.kind === 'TABLE_LARGE') {
      this.openDialogue(['A sturdy multi-block oak dining table laid out with warm plates & maps.']);
    } else {
      this.openDialogue(['A neat wooden side table with a warm teacup on top.']);
    }
  }

  private handleStarterPickInput(btn: GameButton): void {
    if (btn === 'LEFT') {
      this.starterCursor = (this.starterCursor + 2) % 3;
      soundEngine.playSfx('blip');
    } else if (btn === 'RIGHT') {
      this.starterCursor = (this.starterCursor + 1) % 3;
      soundEngine.playSfx('blip');
    } else if (btn === 'B') {
      soundEngine.playSfx('blip');
      this.mode = 'OVERWORLD';
    } else if (btn === 'A') {
      const chosenId = STARTER_IDS[this.starterCursor];
      const starter = createMonster(chosenId, 5);
      this.save.party = [starter];
      this.save.flags.hasStarter = true;
      this.markSpeciesSeenAndCaught(chosenId, true);
      soundEngine.playSfx('catch');
      saveGameData(this.save);
      this.mode = 'OVERWORLD';
      this.openDialogue([
        `You received ${SPECIES[chosenId].name}!`,
        'PROF. ROWAN: Take 5 CAPTURE ORBs and 2 POTIONs too! Explore GREENLEAF CLIFFS north or shrink to thumb size to roam GRASSBLADE FOREST!',
      ]);
    }
  }

  private openDialogue(lines: string[], after?: () => void): void {
    this.heldDirections.clear();
    this.dialogueQueue = [...lines];
    this.dialogueAfterAction = after ?? null;
    this.mode = 'DIALOGUE';
  }

  private advanceDialogue(): void {
    this.dialogueQueue.shift();
    if (this.dialogueQueue.length === 0) {
      const after = this.dialogueAfterAction;
      this.dialogueAfterAction = null;
      this.mode = 'OVERWORLD';
      if (after) after();
    }
  }

  private showMapBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.4;
  }

  private checkManorSwitchSet(): void {
    const gardenKeys = [
      'switch_manor_garden_2_1',
      'switch_manor_garden_19_1',
      'switch_manor_garden_19_14',
    ];
    if (
      this.save.mapId === 'manor_garden' &&
      !this.save.flags.garden_switches_solved &&
      gardenKeys.every((k) => this.save.flags[k])
    ) {
      this.save.flags.garden_switches_solved = true;
      this.save.flags.door_greenhouse_open = true;
      soundEngine.playSfx('unlock');
      this.openDialogue([
        'All 3 Garden Lantern Switches are lit! You heard the eastern Greenhouse Gate click open!',
      ]);
      return;
    }

    const cellarKeys = [
      'switch_manor_cellar_4_6',
      'switch_manor_cellar_17_6',
      'switch_manor_cellar_10_14',
    ];
    if (
      this.save.mapId === 'manor_cellar' &&
      !this.save.flags.cellar_switches_solved &&
      cellarKeys.every((k) => this.save.flags[k])
    ) {
      this.save.flags.cellar_switches_solved = true;
      this.save.flags.door_vault_open = true;
      soundEngine.playSfx('unlock');
      this.openDialogue([
        'All 3 Cellar Floor Runes glow brightly! The Sunburst Vault Gate unsealed!',
      ]);
    }
  }

  public healWholeParty(): void {
    for (const mon of this.save.party) {
      mon.currentHp = mon.maxHp;
      mon.status = 'NONE';
      for (const m of mon.moves) {
        m.pp = m.maxPp;
      }
    }
  }

  public addItem(itemId: string, quantity: number): void {
    const existing = this.save.bag.find((s) => s.itemId === itemId);
    if (existing) {
      existing.quantity += quantity;
    } else {
      this.save.bag.push({ itemId, quantity });
    }
  }

  private consumeItem(itemId: string): boolean {
    const idx = this.save.bag.findIndex((s) => s.itemId === itemId);
    if (idx === -1) return false;
    this.save.bag[idx].quantity -= 1;
    if (this.save.bag[idx].quantity <= 0) {
      this.save.bag.splice(idx, 1);
    }
    return true;
  }

  private markSpeciesSeenAndCaught(speciesId: string, caught: boolean): void {
    if (!this.save.seenSpecies.includes(speciesId)) {
      this.save.seenSpecies.push(speciesId);
    }
    if (caught && !this.save.caughtSpecies.includes(speciesId)) {
      this.save.caughtSpecies.push(speciesId);
    }
  }

  // ---- START MENU & SUBVIEWS ----

  private handleStartMenuInput(btn: GameButton): void {
    const options = 5; // PARTY, BAG, DEX, SAVE, CLOSE
    if (btn === 'UP') {
      this.startMenuCursor = (this.startMenuCursor + options - 1) % options;
      soundEngine.playSfx('blip');
    } else if (btn === 'DOWN') {
      this.startMenuCursor = (this.startMenuCursor + 1) % options;
      soundEngine.playSfx('blip');
    } else if (btn === 'B' || btn === 'START') {
      soundEngine.playSfx('blip');
      this.mode = 'OVERWORLD';
    } else if (btn === 'A') {
      soundEngine.playSfx('confirm');
      if (this.startMenuCursor === 0) {
        this.partyCursor = 0;
        this.partySwapIndex = null;
        this.mode = 'PARTY_VIEW';
      } else if (this.startMenuCursor === 1) {
        this.bagCursor = 0;
        this.bagTargetPartyMode = false;
        this.mode = 'BAG_VIEW';
      } else if (this.startMenuCursor === 2) {
        this.dexCursor = 0;
        this.mode = 'DEX_VIEW';
      } else if (this.startMenuCursor === 3) {
        saveGameData(this.save);
        this.hasSave = true;
        soundEngine.playSfx('catch');
        this.openDialogue([`${this.save.playerName} saved the game!`]);
      } else {
        this.mode = 'OVERWORLD';
      }
    }
  }

  private handlePartyViewInput(btn: GameButton): void {
    if (this.save.party.length === 0) {
      if (btn === 'B' || btn === 'A') this.mode = 'START_MENU';
      return;
    }
    if (btn === 'UP') {
      this.partyCursor = (this.partyCursor + this.save.party.length - 1) % this.save.party.length;
      soundEngine.playSfx('blip');
    } else if (btn === 'DOWN') {
      this.partyCursor = (this.partyCursor + 1) % this.save.party.length;
      soundEngine.playSfx('blip');
    } else if (btn === 'B') {
      soundEngine.playSfx('blip');
      if (this.partySwapIndex !== null) {
        this.partySwapIndex = null;
      } else {
        this.mode = 'START_MENU';
      }
    } else if (btn === 'A') {
      if (this.partySwapIndex === null) {
        this.partySwapIndex = this.partyCursor;
        soundEngine.playSfx('confirm');
      } else {
        const a = this.partySwapIndex;
        const b = this.partyCursor;
        const temp = this.save.party[a];
        this.save.party[a] = this.save.party[b];
        this.save.party[b] = temp;
        this.partySwapIndex = null;
        soundEngine.playSfx('confirm');
      }
    }
  }

  private handleBagViewInput(btn: GameButton): void {
    if (!this.bagTargetPartyMode && (btn === 'LEFT' || btn === 'RIGHT')) {
      this.bagTab = this.bagTab === 'ITEMS' ? 'RELICS' : 'ITEMS';
      this.bagCursor = 0;
      soundEngine.playSfx('blip');
      return;
    }

    if (this.bagTab === 'RELICS') {
      const wing = isHallWingMapId(this.save.mapId) ? this.save.mapId : undefined;
      const relics = getHeldHallItemIds(this.save, wing);
      if (btn === 'B') {
        soundEngine.playSfx('blip');
        this.mode = 'START_MENU';
      } else if (btn === 'UP' && relics.length > 0) {
        this.bagCursor = (this.bagCursor + relics.length - 1) % relics.length;
        soundEngine.playSfx('blip');
      } else if (btn === 'DOWN' && relics.length > 0) {
        this.bagCursor = (this.bagCursor + 1) % relics.length;
        soundEngine.playSfx('blip');
      } else if (btn === 'A' && relics.length > 0) {
        const item = HALL_ITEMS[relics[this.bagCursor]];
        if (item) {
          soundEngine.playSfx('confirm');
          this.openDialogue([`${item.name.toUpperCase()}: ${item.tier2_detail}`], () => {
            this.mode = 'BAG_VIEW';
          });
        }
      }
      return;
    }

    if (this.bagTargetPartyMode) {
      if (btn === 'UP') {
        this.partyCursor = (this.partyCursor + this.save.party.length - 1) % this.save.party.length;
        soundEngine.playSfx('blip');
      } else if (btn === 'DOWN') {
        this.partyCursor = (this.partyCursor + 1) % this.save.party.length;
        soundEngine.playSfx('blip');
      } else if (btn === 'B') {
        this.bagTargetPartyMode = false;
        soundEngine.playSfx('blip');
      } else if (btn === 'A') {
        const slot = this.save.bag[this.bagCursor];
        const target = this.save.party[this.partyCursor];
        if (!slot || !target) return;
        const item = ITEMS[slot.itemId];
        if (item.category === 'HEAL' && target.currentHp < target.maxHp && target.currentHp > 0) {
          this.consumeItem(item.id);
          target.currentHp = Math.min(target.maxHp, target.currentHp + (item.healAmount ?? 25));
          soundEngine.playSfx('heal');
          this.bagTargetPartyMode = false;
          this.bagCursor = Math.min(this.bagCursor, Math.max(0, this.save.bag.length - 1));
        } else if (item.category === 'STATUS' && target.status !== 'NONE') {
          this.consumeItem(item.id);
          target.status = 'NONE';
          soundEngine.playSfx('heal');
          this.bagTargetPartyMode = false;
          this.bagCursor = Math.min(this.bagCursor, Math.max(0, this.save.bag.length - 1));
        } else {
          soundEngine.playSfx('bump');
        }
      }
      return;
    }

    if (btn === 'UP' && this.save.bag.length > 0) {
      this.bagCursor = (this.bagCursor + this.save.bag.length - 1) % this.save.bag.length;
      soundEngine.playSfx('blip');
    } else if (btn === 'DOWN' && this.save.bag.length > 0) {
      this.bagCursor = (this.bagCursor + 1) % this.save.bag.length;
      soundEngine.playSfx('blip');
    } else if (btn === 'B') {
      soundEngine.playSfx('blip');
      this.mode = 'START_MENU';
    } else if (btn === 'A' && this.save.bag.length > 0) {
      const slot = this.save.bag[this.bagCursor];
      const item = ITEMS[slot.itemId];
      if ((item.category === 'HEAL' || item.category === 'STATUS') && this.save.party.length > 0) {
        this.bagTargetPartyMode = true;
        this.partyCursor = 0;
        soundEngine.playSfx('confirm');
      } else {
        soundEngine.playSfx('bump');
      }
    }
  }

  private handleDexViewInput(btn: GameButton): void {
    const total = Object.keys(SPECIES).length;
    if (btn === 'UP') {
      this.dexCursor = (this.dexCursor + total - 1) % total;
      soundEngine.playSfx('blip');
    } else if (btn === 'DOWN') {
      this.dexCursor = (this.dexCursor + 1) % total;
      soundEngine.playSfx('blip');
    } else if (btn === 'B' || btn === 'A') {
      soundEngine.playSfx('blip');
      this.mode = 'START_MENU';
    }
  }

  private handleMartViewInput(btn: GameButton): void {
    const count = MART_STOCK.length + 1; // + Exit
    if (btn === 'UP') {
      this.martCursor = (this.martCursor + count - 1) % count;
      soundEngine.playSfx('blip');
    } else if (btn === 'DOWN') {
      this.martCursor = (this.martCursor + 1) % count;
      soundEngine.playSfx('blip');
    } else if (btn === 'B') {
      soundEngine.playSfx('blip');
      this.mode = 'OVERWORLD';
    } else if (btn === 'A') {
      if (this.martCursor === MART_STOCK.length) {
        soundEngine.playSfx('blip');
        this.mode = 'OVERWORLD';
        return;
      }
      const item = ITEMS[MART_STOCK[this.martCursor]];
      if (this.save.gold >= item.price) {
        this.save.gold -= item.price;
        this.addItem(item.id, 1);
        soundEngine.playSfx('confirm');
        saveGameData(this.save);
      } else {
        soundEngine.playSfx('bump');
      }
    }
  }

  // ---- BATTLE START & LOOP ----

  private triggerWildEncounter(): void {
    const map = MAPS[this.save.mapId];
    const totalWeight = map.encounters.reduce((acc, e) => acc + e.weight, 0);
    let roll = Math.random() * totalWeight;
    let picked = map.encounters[0];
    for (const entry of map.encounters) {
      roll -= entry.weight;
      if (roll <= 0) {
        picked = entry;
        break;
      }
    }
    const level =
      picked.minLevel + Math.floor(Math.random() * (picked.maxLevel - picked.minLevel + 1));

    soundEngine.playSfx('alert');
    this.encounterFlashTimer = 0.55;
    this.pendingBattleStart = () => {
      const wildMon = createMonster(picked.speciesId, level);
      this.markSpeciesSeenAndCaught(picked.speciesId, false);
      const firstHealthy = Math.max(
        0,
        this.save.party.findIndex((m) => m.currentHp > 0)
      );
      this.battle = {
        isWild: true,
        rewardGold: 0,
        playerPartyIndex: firstHealthy,
        enemyParty: [wildMon],
        enemyIndex: 0,
        playerStages: createStatStages(),
        enemyStages: createStatStages(),
        turnCount: 1,
        escapeAttempts: 0,
      };
      this.battleCursor = 0;
      this.moveCursor = 0;
      this.forcedSwitch = false;
      this.battleStepQueue = [];
      this.battleAnim = {
        phase: 'INTRO',
        message: `A wild ${SPECIES[wildMon.speciesId].name} appeared!`,
        messageQueue: [],
        playerShake: 0,
        enemyShake: 0,
        playerFlash: 0,
        enemyFlash: 0,
        playerLunge: 0,
        enemyLunge: 0,
      };
      this.pendingEvolutions = [];
      this.mode = 'BATTLE';
    };
  }

  private startTrainerBattle(npc: NpcDefinition): void {
    if (!npc.trainer) return;
    const tr = npc.trainer;
    this.encounterFlashTimer = 0.55;
    this.pendingBattleStart = () => {
      const enemyParty = tr.party.map((p) => {
        this.markSpeciesSeenAndCaught(p.speciesId, false);
        return createMonster(p.speciesId, p.level);
      });
      const firstHealthy = Math.max(
        0,
        this.save.party.findIndex((m) => m.currentHp > 0)
      );
      this.battle = {
        isWild: false,
        trainerId: npc.id,
        trainerName: npc.name,
        trainerTitle: tr.title,
        rewardGold: tr.rewardGold,
        isGymLeader: tr.isGymLeader,
        badgeName: tr.badgeName,
        defeatDialogue: tr.defeatDialogue,
        playerPartyIndex: firstHealthy,
        enemyParty,
        enemyIndex: 0,
        playerStages: createStatStages(),
        enemyStages: createStatStages(),
        turnCount: 1,
        escapeAttempts: 0,
      };
      this.battleCursor = 0;
      this.moveCursor = 0;
      this.forcedSwitch = false;
      this.battleStepQueue = [];
      this.battleAnim = {
        phase: 'INTRO',
        message: `${tr.title} ${npc.name} sent out ${SPECIES[enemyParty[0].speciesId].name}!`,
        messageQueue: [],
        playerShake: 0,
        enemyShake: 0,
        playerFlash: 0,
        enemyFlash: 0,
        playerLunge: 0,
        enemyLunge: 0,
      };
      this.pendingEvolutions = [];
      this.mode = 'BATTLE';
    };
  }

  private updateBattle(dt: number): void {
    const anim = this.battleAnim!;
    anim.playerShake = Math.max(0, anim.playerShake - dt);
    anim.enemyShake = Math.max(0, anim.enemyShake - dt);
    anim.playerFlash = Math.max(0, anim.playerFlash - dt);
    anim.enemyFlash = Math.max(0, anim.enemyFlash - dt);
    anim.playerLunge = Math.max(0, anim.playerLunge - dt);
    anim.enemyLunge = Math.max(0, anim.enemyLunge - dt);

    if (anim.phase === 'ORB_THROW' && anim.orbState) {
      const orb = anim.orbState;
      if (orb.progress < 1) {
        orb.progress = Math.min(1, orb.progress + dt * 2.1);
        return;
      }
      orb.timer += dt;
      if (orb.timer >= 0.55) {
        orb.timer = 0;
        if (orb.shakes < orb.maxShakes) {
          orb.shakes++;
          soundEngine.playSfx('orb_shake');
        } else {
          if (orb.caught) {
            this.finishWildCapture();
          } else {
            anim.orbState = undefined;
            anim.message = 'Oh no! The wild monster broke free!';
            anim.phase = 'EXECUTING';
            this.battleStepQueue = [
              () => this.executeEnemyTurnOnly(),
              () => this.endTurnStatusChecks(),
              () => {
                if (this.battleAnim && this.battleAnim.phase !== 'DEFEAT') {
                  this.battleAnim.phase = 'COMMAND';
                  this.battleAnim.message = `What will ${this.getActivePlayerName()} do?`;
                }
              },
            ];
            this.battleDelayTimer = 0.85;
          }
        }
      }
      return;
    }

    if (this.battleDelayTimer > 0) {
      this.battleDelayTimer = Math.max(0, this.battleDelayTimer - dt);
    }
    while (this.battleDelayTimer === 0 && this.battleStepQueue.length > 0 && this.battleAnim) {
      const nextStep = this.battleStepQueue.shift()!;
      nextStep();
    }
  }

  private getActivePlayer(): MonsterInstance {
    return this.save.party[this.battle!.playerPartyIndex];
  }

  private getActiveEnemy(): MonsterInstance {
    return this.battle!.enemyParty[this.battle!.enemyIndex];
  }

  private getActivePlayerName(): string {
    return SPECIES[this.getActivePlayer().speciesId].name;
  }

  private getActiveEnemyName(): string {
    return SPECIES[this.getActiveEnemy().speciesId].name;
  }

  private handleBattleInput(btn: GameButton): void {
    const anim = this.battleAnim;
    const b = this.battle;
    if (!anim || !b) return;

    if (anim.phase === 'INTRO') {
      if (btn === 'A' || btn === 'B') {
        soundEngine.playSfx('blip');
        anim.phase = 'COMMAND';
        anim.message = `What will ${this.getActivePlayerName()} do?`;
      }
      return;
    }

    if (anim.phase === 'VICTORY' || anim.phase === 'ESCAPED') {
      if (btn === 'A' || btn === 'B') {
        soundEngine.playSfx('confirm');
        this.closeBattleAndCheckEvolutions();
      }
      return;
    }

    if (anim.phase === 'DEFEAT') {
      if (btn === 'A' || btn === 'B') {
        soundEngine.playSfx('heal');
        this.healWholeParty();
        this.battle = null;
        this.battleAnim = null;
        this.heldDirections.clear();
        this.save.isTiny = false;
        this.save.mapId = this.save.flags.visitedCinderbrook ? 'heal_center' : 'home_inside';
        this.save.x = this.save.mapId === 'heal_center' ? 5 : 4;
        this.save.y = this.save.mapId === 'heal_center' ? 5 : 5;
        this.save.dir = 'DOWN';
        this.fromX = this.save.x;
        this.fromY = this.save.y;
        this.toX = this.save.x;
        this.toY = this.save.y;
        this.snapFollowerToPlayer();
        saveGameData(this.save);
        this.mode = 'OVERWORLD';
        this.openDialogue(['You hurried back to safety and healed your team!']);
      }
      return;
    }

    if (anim.phase === 'COMMAND') {
      if (btn === 'LEFT' || btn === 'RIGHT') {
        this.battleCursor ^= 1;
        soundEngine.playSfx('blip');
      } else if (btn === 'UP' || btn === 'DOWN') {
        this.battleCursor ^= 2;
        soundEngine.playSfx('blip');
      } else if (btn === 'A') {
        soundEngine.playSfx('confirm');
        if (this.battleCursor === 0) {
          this.moveCursor = 0;
          anim.phase = 'FIGHT_MENU';
        } else if (this.battleCursor === 1) {
          this.battleBagCursor = 0;
          anim.phase = 'BAG_MENU';
        } else if (this.battleCursor === 2) {
          this.battlePartyCursor = b.playerPartyIndex;
          this.forcedSwitch = false;
          anim.phase = 'PARTY_MENU';
        } else if (this.battleCursor === 3) {
          this.attemptRun();
        }
      }
      return;
    }

    if (anim.phase === 'FIGHT_MENU') {
      const moves = this.getActivePlayer().moves;
      if (btn === 'LEFT' || btn === 'RIGHT') {
        const next = this.moveCursor ^ 1;
        if (next < moves.length) {
          this.moveCursor = next;
          soundEngine.playSfx('blip');
        }
      } else if (btn === 'UP' || btn === 'DOWN') {
        const next = this.moveCursor ^ 2;
        if (next < moves.length) {
          this.moveCursor = next;
          soundEngine.playSfx('blip');
        }
      } else if (btn === 'B') {
        soundEngine.playSfx('blip');
        anim.phase = 'COMMAND';
      } else if (btn === 'A') {
        const chosen = moves[this.moveCursor];
        if (!chosen || chosen.pp <= 0) {
          soundEngine.playSfx('bump');
          return;
        }
        soundEngine.playSfx('confirm');
        this.executeFightTurn(this.moveCursor);
      }
      return;
    }

    if (anim.phase === 'BAG_MENU') {
      const count = this.save.bag.length;
      if (btn === 'UP' && count > 0) {
        this.battleBagCursor = (this.battleBagCursor + count - 1) % count;
        soundEngine.playSfx('blip');
      } else if (btn === 'DOWN' && count > 0) {
        this.battleBagCursor = (this.battleBagCursor + 1) % count;
        soundEngine.playSfx('blip');
      } else if (btn === 'B') {
        soundEngine.playSfx('blip');
        anim.phase = 'COMMAND';
      } else if (btn === 'A' && count > 0) {
        this.useBattleItem(this.save.bag[this.battleBagCursor].itemId);
      }
      return;
    }

    if (anim.phase === 'PARTY_MENU') {
      const count = this.save.party.length;
      if (btn === 'UP') {
        this.battlePartyCursor = (this.battlePartyCursor + count - 1) % count;
        soundEngine.playSfx('blip');
      } else if (btn === 'DOWN') {
        this.battlePartyCursor = (this.battlePartyCursor + 1) % count;
        soundEngine.playSfx('blip');
      } else if (btn === 'B' && !this.forcedSwitch) {
        soundEngine.playSfx('blip');
        anim.phase = 'COMMAND';
      } else if (btn === 'A') {
        const picked = this.save.party[this.battlePartyCursor];
        if (picked.currentHp <= 0 || this.battlePartyCursor === b.playerPartyIndex) {
          soundEngine.playSfx('bump');
          return;
        }
        soundEngine.playSfx('confirm');
        b.playerPartyIndex = this.battlePartyCursor;
        b.playerStages = createStatStages();
        const wasForced = this.forcedSwitch;
        this.forcedSwitch = false;
        anim.phase = 'EXECUTING';
        anim.message = `Go! ${this.getActivePlayerName()}!`;
        if (wasForced) {
          this.battleStepQueue = [
            () => {
              anim.phase = 'COMMAND';
              anim.message = `What will ${this.getActivePlayerName()} do?`;
            },
          ];
        } else {
          this.battleStepQueue = [
            () => this.executeEnemyTurnOnly(),
            () => this.endTurnStatusChecks(),
            () => {
              if (this.battleAnim && this.battleAnim.phase !== 'DEFEAT') {
                this.battleAnim.phase = 'COMMAND';
                this.battleAnim.message = `What will ${this.getActivePlayerName()} do?`;
              }
            },
          ];
        }
        this.battleDelayTimer = 0.85;
      }
    }
  }

  private attemptRun(): void {
    const b = this.battle!;
    const anim = this.battleAnim!;
    if (!b.isWild) {
      soundEngine.playSfx('bump');
      anim.phase = 'EXECUTING';
      anim.message = "No! There's no running from a Trainer battle!";
      this.battleStepQueue = [
        () => {
          anim.phase = 'COMMAND';
          anim.message = `What will ${this.getActivePlayerName()} do?`;
        },
      ];
      this.battleDelayTimer = 0.9;
      return;
    }
    b.escapeAttempts++;
    const player = this.getActivePlayer();
    const enemy = this.getActiveEnemy();
    const chance = Math.min(0.98, 0.55 + (player.spd - enemy.spd) * 0.02 + b.escapeAttempts * 0.18);
    if (Math.random() < chance) {
      soundEngine.playSfx('jump');
      anim.phase = 'ESCAPED';
      anim.message = 'Got away safely!';
    } else {
      soundEngine.playSfx('bump');
      anim.phase = 'EXECUTING';
      anim.message = "Couldn't escape!";
      this.battleStepQueue = [
        () => this.executeEnemyTurnOnly(),
        () => this.endTurnStatusChecks(),
        () => {
          if (this.battleAnim && this.battleAnim.phase !== 'DEFEAT') {
            this.battleAnim.phase = 'COMMAND';
            this.battleAnim.message = `What will ${this.getActivePlayerName()} do?`;
          }
        },
      ];
      this.battleDelayTimer = 0.85;
    }
  }

  private useBattleItem(itemId: string): void {
    const b = this.battle!;
    const anim = this.battleAnim!;
    const item = ITEMS[itemId];
    if (!item) return;

    if (item.category === 'BALL') {
      if (!b.isWild) {
        soundEngine.playSfx('bump');
        anim.phase = 'EXECUTING';
        anim.message = "You can't catch another Trainer's monster!";
        this.battleStepQueue = [
          () => {
            anim.phase = 'BAG_MENU';
          },
        ];
        this.battleDelayTimer = 0.9;
        return;
      }
      this.consumeItem(itemId);
      this.battleBagCursor = Math.min(this.battleBagCursor, Math.max(0, this.save.bag.length - 1));
      soundEngine.playSfx('orb_throw');
      const result = calculateCatchAttempt(this.getActiveEnemy(), itemId);
      anim.phase = 'ORB_THROW';
      anim.message = `You threw a ${item.name}!`;
      anim.orbState = {
        progress: 0,
        shakes: 0,
        maxShakes: result.shakes,
        caught: result.caught,
        timer: 0,
      };
      return;
    }

    const player = this.getActivePlayer();
    if (item.category === 'HEAL') {
      if (player.currentHp >= player.maxHp) {
        soundEngine.playSfx('bump');
        return;
      }
      this.consumeItem(itemId);
      this.battleBagCursor = Math.min(this.battleBagCursor, Math.max(0, this.save.bag.length - 1));
      player.currentHp = Math.min(player.maxHp, player.currentHp + (item.healAmount ?? 25));
      soundEngine.playSfx('heal');
      anim.phase = 'EXECUTING';
      anim.message = `Used ${item.name} on ${this.getActivePlayerName()}!`;
    } else if (item.category === 'STATUS') {
      if (player.status === 'NONE') {
        soundEngine.playSfx('bump');
        return;
      }
      this.consumeItem(itemId);
      this.battleBagCursor = Math.min(this.battleBagCursor, Math.max(0, this.save.bag.length - 1));
      player.status = 'NONE';
      soundEngine.playSfx('heal');
      anim.phase = 'EXECUTING';
      anim.message = `${this.getActivePlayerName()} was cured!`;
    }

    this.battleStepQueue = [
      () => this.executeEnemyTurnOnly(),
      () => this.endTurnStatusChecks(),
      () => {
        if (this.battleAnim && this.battleAnim.phase !== 'DEFEAT') {
          this.battleAnim.phase = 'COMMAND';
          this.battleAnim.message = `What will ${this.getActivePlayerName()} do?`;
        }
      },
    ];
    this.battleDelayTimer = 0.9;
  }

  private finishWildCapture(): void {
    const b = this.battle!;
    const anim = this.battleAnim!;
    const caughtMon = this.getActiveEnemy();
    const name = SPECIES[caughtMon.speciesId].name;
    soundEngine.playSfx('catch');
    this.markSpeciesSeenAndCaught(caughtMon.speciesId, true);

    if (this.save.party.length < 6) {
      this.save.party.push(caughtMon);
      anim.message = `Gotcha! ${name} joined your party!`;
    } else {
      this.save.storage.push(caughtMon);
      anim.message = `Gotcha! ${name} was sent to Storage Box!`;
    }
    saveGameData(this.save);
    anim.phase = 'VICTORY';
  }

  private executeFightTurn(moveIdx: number): void {
    const b = this.battle!;
    const anim = this.battleAnim!;
    const player = this.getActivePlayer();
    const enemy = this.getActiveEnemy();
    const enemyMoveIdx = chooseEnemyMove(enemy, player);

    const playerSpd = getEffectiveSpeed(player, b.playerStages);
    const enemySpd = getEffectiveSpeed(enemy, b.enemyStages);
    const playerFirst = playerSpd >= enemySpd;

    anim.phase = 'EXECUTING';
    this.battleStepQueue = [];

    if (playerFirst) {
      this.battleStepQueue.push(() => this.performMove(true, moveIdx));
      this.battleStepQueue.push(() => {
        if (this.getActiveEnemy().currentHp > 0) {
          this.performMove(false, enemyMoveIdx);
        }
      });
    } else {
      this.battleStepQueue.push(() => this.performMove(false, enemyMoveIdx));
      this.battleStepQueue.push(() => {
        if (this.getActivePlayer().currentHp > 0) {
          this.performMove(true, moveIdx);
        }
      });
    }

    this.battleStepQueue.push(() => this.endTurnStatusChecks());
    this.battleStepQueue.push(() => {
      if (!this.battleAnim) return;
      if (this.battleAnim.phase === 'EXECUTING') {
        this.battleAnim.phase = 'COMMAND';
        this.battleAnim.message = `What will ${this.getActivePlayerName()} do?`;
      }
    });

    // Trigger first step immediately
    const first = this.battleStepQueue.shift()!;
    first();
  }

  private executeEnemyTurnOnly(): void {
    if (this.getActiveEnemy().currentHp <= 0) return;
    const idx = chooseEnemyMove(this.getActiveEnemy(), this.getActivePlayer());
    this.performMove(false, idx);
  }

  private performMove(isPlayerAttacking: boolean, moveIdx: number): void {
    const b = this.battle!;
    const anim = this.battleAnim!;
    const attacker = isPlayerAttacking ? this.getActivePlayer() : this.getActiveEnemy();
    const defender = isPlayerAttacking ? this.getActiveEnemy() : this.getActivePlayer();
    const atkStages = isPlayerAttacking ? b.playerStages : b.enemyStages;
    const defStages = isPlayerAttacking ? b.enemyStages : b.playerStages;
    const atkName = (isPlayerAttacking ? '' : 'Foe ') + SPECIES[attacker.speciesId].name;
    const defName = (isPlayerAttacking ? 'Foe ' : '') + SPECIES[defender.speciesId].name;

    if (attacker.status === 'PARALYZE' && Math.random() < 0.25) {
      anim.message = `${atkName} is paralyzed! It can't move!`;
      soundEngine.playSfx('bump');
      this.battleDelayTimer = 0.9;
      return;
    }

    const moveInst = attacker.moves[moveIdx] ?? attacker.moves[0];
    const moveDef = MOVES[moveInst.moveId];
    moveInst.pp = Math.max(0, moveInst.pp - 1);

    if (Math.random() * 100 > moveDef.accuracy) {
      anim.message = `${atkName} used ${moveDef.name}, but missed!`;
      soundEngine.playSfx('bump');
      this.battleDelayTimer = 0.85;
      return;
    }

    if (isPlayerAttacking) anim.playerLunge = 0.22;
    else anim.enemyLunge = 0.22;

    if (moveDef.category === 'STATUS' && moveDef.statChange) {
      const sc = moveDef.statChange;
      const targetStages = sc.target === 'SELF' ? atkStages : defStages;
      targetStages[sc.stat] = Math.max(-6, Math.min(6, targetStages[sc.stat] + sc.stages));
      const targetLabel = sc.target === 'SELF' ? atkName : defName;
      const statWord = sc.stat === 'atk' ? 'Attack' : sc.stat === 'def' ? 'Defense' : 'Speed';
      const dirWord = sc.stages > 0 ? 'rose' : 'fell';
      soundEngine.playSfx('blip');
      anim.message = `${atkName} used ${moveDef.name}! ${targetLabel} ${statWord} ${dirWord}!`;
      this.battleDelayTimer = 0.95;
      return;
    }

    const { damage, effectiveness, isCrit } = calculateDamage(
      attacker,
      defender,
      moveDef,
      atkStages,
      defStages
    );
    defender.currentHp = Math.max(0, defender.currentHp - damage);

    if (isPlayerAttacking) {
      anim.enemyFlash = 0.35;
      anim.enemyShake = 0.35;
    } else {
      anim.playerFlash = 0.35;
      anim.playerShake = 0.35;
    }

    soundEngine.playSfx(effectiveness >= 2 ? 'super_hit' : 'hit');

    let note = `${atkName} used ${moveDef.name}!`;
    if (effectiveness >= 2) note += " It's super effective!";
    else if (effectiveness < 1) note += ' Not very effective...';
    if (isCrit) note += ' Critical hit!';

    if (
      defender.currentHp > 0 &&
      defender.status === 'NONE' &&
      moveDef.statusEffect &&
      Math.random() < moveDef.statusEffect.chance
    ) {
      defender.status = moveDef.statusEffect.condition;
      note += ` ${defName} got ${moveDef.statusEffect.condition}!`;
    }

    anim.message = note;
    this.battleDelayTimer = 1.05;

    if (defender.currentHp === 0) {
      this.battleStepQueue.unshift(() => this.handleFaint(isPlayerAttacking));
    }
  }

  private endTurnStatusChecks(): void {
    const anim = this.battleAnim;
    if (!anim || anim.phase !== 'EXECUTING') return;

    const p = this.getActivePlayer();
    const e = this.getActiveEnemy();
    let msg = '';

    if (p.currentHp > 0 && (p.status === 'BURN' || p.status === 'POISON')) {
      const dmg = Math.max(1, Math.floor(p.maxHp / 8));
      p.currentHp = Math.max(0, p.currentHp - dmg);
      msg = `${this.getActivePlayerName()} is hurt by ${p.status.toLowerCase()}!`;
      anim.playerShake = 0.25;
      if (p.currentHp === 0) {
        anim.message = msg;
        this.battleStepQueue.unshift(() => this.handleFaint(false));
        this.battleDelayTimer = 0.85;
        return;
      }
    }

    if (e.currentHp > 0 && (e.status === 'BURN' || e.status === 'POISON')) {
      const dmg = Math.max(1, Math.floor(e.maxHp / 8));
      e.currentHp = Math.max(0, e.currentHp - dmg);
      msg = `Foe ${this.getActiveEnemyName()} is hurt by ${e.status.toLowerCase()}!`;
      anim.enemyShake = 0.25;
      if (e.currentHp === 0) {
        anim.message = msg;
        this.battleStepQueue.unshift(() => this.handleFaint(true));
        this.battleDelayTimer = 0.85;
        return;
      }
    }

    if (msg) {
      anim.message = msg;
      this.battleDelayTimer = 0.8;
    }
  }

  private handleFaint(enemyFainted: boolean): void {
    const b = this.battle!;
    const anim = this.battleAnim!;
    soundEngine.playSfx('faint');

    if (enemyFainted) {
      const defeated = this.getActiveEnemy();
      const player = this.getActivePlayer();
      const expResult = awardExpAndCheckLevel(player, defeated, !b.isWild);

      let msg = `Foe ${SPECIES[defeated.speciesId].name} fainted! +${expResult.expGained} EXP!`;
      if (expResult.leveledUp) {
        soundEngine.playSfx('level_up');
        msg = `${this.getActivePlayerName()} grew to Lv.${expResult.newLevel}!`;
        if (expResult.learnedMoves.length > 0) {
          msg += ` Learned ${expResult.learnedMoves[0]}!`;
        }
      }
      if (expResult.canEvolveTo) {
        if (!this.pendingEvolutions.some((e) => e.partyIndex === b.playerPartyIndex)) {
          this.pendingEvolutions.push({
            partyIndex: b.playerPartyIndex,
            fromSpeciesId: player.speciesId,
            toSpeciesId: expResult.canEvolveTo,
            timer: 0,
            completed: false,
          });
        }
      }

      anim.message = msg;

      // Check if trainer has more monsters
      if (b.enemyIndex + 1 < b.enemyParty.length) {
        this.battleStepQueue = [
          () => {
            b.enemyIndex += 1;
            b.enemyStages = createStatStages();
            anim.message = `${b.trainerTitle} ${b.trainerName} sent out ${this.getActiveEnemyName()}!`;
            this.battleDelayTimer = 0.95;
          },
          () => {
            anim.phase = 'COMMAND';
            anim.message = `What will ${this.getActivePlayerName()} do?`;
          },
        ];
        this.battleDelayTimer = 1.25;
      } else {
        // Battle Won!
        this.battleStepQueue = [
          () => {
            if (!b.isWild && b.trainerId) {
              this.save.flags[`defeated_${b.trainerId}`] = true;
              this.save.gold += b.rewardGold;
              if (b.badgeName && !this.save.badges.includes(b.badgeName)) {
                this.save.badges.push(b.badgeName);
                soundEngine.playSfx('badge');
                anim.message = `Won ${b.rewardGold}G and earned the ${b.badgeName}!`;
              } else {
                soundEngine.playSfx('level_up');
                anim.message = `Defeated ${b.trainerTitle} ${b.trainerName}! Got ${b.rewardGold}G!`;
              }
            } else {
              anim.message = `Victory! ${this.getActivePlayerName()} gained ${expResult.expGained} EXP!`;
            }
            saveGameData(this.save);
            anim.phase = 'VICTORY';
          },
        ];
        this.battleDelayTimer = 1.2;
      }
    } else {
      anim.message = `${this.getActivePlayerName()} fainted!`;
      const nextHealthy = this.save.party.findIndex((m) => m.currentHp > 0);
      if (nextHealthy === -1) {
        this.battleStepQueue = [
          () => {
            anim.message = 'You have no more healthy monsters! Hurrying back to safety...';
            anim.phase = 'DEFEAT';
          },
        ];
        this.battleDelayTimer = 1.1;
      } else {
        this.battleStepQueue = [
          () => {
            this.forcedSwitch = true;
            this.battlePartyCursor = nextHealthy;
            anim.phase = 'PARTY_MENU';
          },
        ];
        this.battleDelayTimer = 1.0;
      }
    }
  }

  private closeBattleAndCheckEvolutions(): void {
    const b = this.battle;
    this.battle = null;
    this.battleAnim = null;

    if (this.pendingEvolutions.length > 0) {
      this.activeEvolution = this.pendingEvolutions.shift()!;
      this.mode = 'EVOLUTION';
      return;
    }

    this.mode = 'OVERWORLD';
    if (b && !b.isWild && b.defeatDialogue) {
      this.openDialogue(b.defeatDialogue);
    }
  }

  private nextEvolutionOrOverworld(): void {
    if (this.pendingEvolutions.length > 0) {
      this.activeEvolution = this.pendingEvolutions.shift()!;
      this.mode = 'EVOLUTION';
    } else {
      this.activeEvolution = null;
      this.mode = 'OVERWORLD';
    }
  }

  // ==== UNIFIED 6-SLICE MANSION HALL ARCHIVE MECHANICS ====

  public enterHallMapSetup(mapId: string): void {
    if (!isHallWingMapId(mapId)) {
      this.hallRuntime.activeMinigame = null;
      return;
    }
    ensureHallLayerState(this.save, mapId);
    this.hallRuntime = createDefaultHallRuntime(mapId);
    const [safeX, safeY] = findNearestSafeTile(this.save.x, this.save.y, (tx, ty) =>
      isHallTileBlocked(this.save, this.hallRuntime, mapId, tx, ty)
    );
    this.save.x = safeX;
    this.save.y = safeY;
    this.fromX = safeX;
    this.fromY = safeY;
    this.toX = safeX;
    this.toY = safeY;
    this.snapFollowerToPlayer();
  }

  private openNexusGauntletPrompt(): void {
    const hall = ensureHallSave(this.save);
    soundEngine.playSfx('confirm');
    this.heldDirections.clear();
    this.choicePrompt = {
      prompt: `GAUNTLET CHALLENGE (${hall.cleared.length}/6 Wings, ${hall.relics.length}/3 Relics): Run all 6 Wings in order?`,
      options: ['START GAUNTLET', 'MAYBE LATER'],
      cursor: 0,
      onSelect: (idx) => {
        if (idx === 0) {
          hall.gauntletActive = true;
          soundEngine.playSfx('switch');
          this.pendingWarp = { mapId: 'hall_horror', x: 7, y: 8, dir: 'UP' };
          this.transitionDir = 'OUT';
        }
      },
    };
    this.mode = 'DIALOGUE';
  }

  public getFacingHallEntity(wingId: HallScenarioId): HallEntityDef | undefined {
    const dx = this.save.dir === 'LEFT' ? -1 : this.save.dir === 'RIGHT' ? 1 : 0;
    const dy = this.save.dir === 'UP' ? -1 : this.save.dir === 'DOWN' ? 1 : 0;
    const tx = this.save.x + dx;
    const ty = this.save.y + dy;
    const direct = getHallEntityAt(this.hallRuntime, wingId, tx, ty);
    if (direct) return direct;
    return HALL_SCENARIOS[wingId].entities.find(
      (e) => e.slot_id === 'floor_grid' && e.x === this.save.x && e.y === this.save.y
    );
  }

  private interactHallFacing(wingId: HallScenarioId): void {
    const ent = this.getFacingHallEntity(wingId);
    if (!ent) return;

    if (ent.slot_id === 'door_north' && isHallNorthDoorOpen(this.save, wingId)) {
      this.completeHallWing(wingId);
      return;
    }

    if (ent.entity_id === 'zelda_crystal_switch') {
      const cur = (getHallLayerFlag(this.save, wingId, 'crystal_state') as string) ?? 'red';
      const next = cur === 'red' ? 'blue' : 'red';
      setHallLayerFlag(this.save, wingId, 'crystal_state', next);
      soundEngine.playSfx('switch');
      saveGameData(this.save);
      this.showMapBanner(next === 'red' ? 'AMBER BLOCKS RAISED' : 'AZURE BLOCKS RAISED');
      return;
    }

    if (
      ent.entity_id === 'zelda_heavy_statue' &&
      this.save.x <= 3 &&
      this.save.y <= 3 &&
      (this.hallRuntime.statuePos[0] !== 3 || this.hallRuntime.statuePos[1] !== 3)
    ) {
      this.hallRuntime.statuePos = [3, 3];
      this.hallRuntime.slideQueue = [];
      setHallLayerFlag(this.save, wingId, 'zelda_statue_moved', false);
      setHallLayerFlag(this.save, wingId, 'zelda_plate_pressed', false);
      soundEngine.playSfx('jump');
      saveGameData(this.save);
      this.showMapBanner('STATUE RECALLED');
      return;
    }

    const { tier1, tier2 } = getHallClueTexts(this.save, wingId, ent);
    soundEngine.playSfx('blip');
    this.heldDirections.clear();
    this.choicePrompt = {
      prompt: tier1,
      options: ['INSPECT CLOSER', 'STEP BACK'],
      cursor: 0,
      onSelect: (idx) => {
        if (idx === 0) {
          soundEngine.playSfx('confirm');
          this.executeHallEntityTier2(wingId, ent, tier2);
        }
      },
    };
    this.mode = 'DIALOGUE';
  }

  private executeHallEntityTier2(
    wingId: HallScenarioId,
    ent: HallEntityDef,
    tier2Text: string
  ): void {
    const extraNotes: string[] = [tier2Text];

    if (ent.params.saves_game) {
      saveGameData(this.save);
      extraNotes.push('Archive progress saved!');
    }
    if (typeof ent.params.sets_flag_on_tier2 === 'string') {
      setHallLayerFlag(this.save, wingId, ent.params.sets_flag_on_tier2, true);
    }

    if (typeof ent.params.grants_item === 'string' && !ent.params.minigame_config) {
      if (giveHallItem(this.save, wingId, ent.params.grants_item)) {
        if (typeof ent.params.sets_flag_on_loot === 'string') {
          setHallLayerFlag(this.save, wingId, ent.params.sets_flag_on_loot, true);
        }
        const item = HALL_ITEMS[ent.params.grants_item];
        extraNotes.push(`Obtained ${item?.name.toUpperCase() ?? 'ITEM'}!`);
        soundEngine.playSfx('catch');
      }
    }

    if (ent.entity_id === 'escape_phosphor_wall' && hasHallItem(this.save, wingId, 'item_uv_flashlight')) {
      setHallLayerFlag(this.save, wingId, 'escape_uv_wall_read', true);
      soundEngine.playSfx('unlock');
      extraNotes.push('UV LIGHT REVEALS: Square=2  Triangle=4  Circle=7');
    }

    if (
      ent.entity_id === 'horror_hearth' &&
      hasHallItem(this.save, wingId, 'item_fireplace_tongs') &&
      !hasHallItem(this.save, wingId, 'item_brass_key')
    ) {
      this.launchHallMinigame(
        ent.params.minigame_config as MinigameConfig,
        'has_brass_key',
        'item_brass_key'
      );
      return;
    }

    if (
      ent.entity_id === 'horror_grandfather_clock' &&
      hasHallItem(this.save, wingId, 'item_brass_key') &&
      !hasHallItem(this.save, wingId, 'item_lion_medallion')
    ) {
      setHallLayerFlag(this.save, wingId, 'clock_unlocked', true);
      this.launchHallMinigame(
        ent.params.minigame_config as MinigameConfig,
        'has_medallion',
        'item_lion_medallion'
      );
      return;
    }

    if (ent.entity_id === 'escape_terminal') {
      if (!getHallLayerFlag(this.save, wingId, 'escape_code_verified')) {
        this.launchHallMinigame(ent.params.stage1_minigame as MinigameConfig, 'escape_code_verified');
        return;
      } else if (!getHallLayerFlag(this.save, wingId, 'escape_terminal_powered')) {
        this.launchHallMinigame(ent.params.stage2_minigame as MinigameConfig, 'escape_terminal_powered');
        return;
      }
    }

    if (ent.entity_id === 'zelda_relic_chest' && !getHallLayerFlag(this.save, wingId, 'zelda_bonus_opened')) {
      this.launchHallMinigame(
        ent.params.minigame_config as MinigameConfig,
        'zelda_bonus_opened',
        'item_crystal_shard'
      );
      return;
    }

    if (ent.entity_id === 'stealth_power_breaker' && !getHallLayerFlag(this.save, wingId, 'stealth_breaker_thrown')) {
      this.launchHallMinigame(ent.params.minigame_config as MinigameConfig, 'stealth_breaker_thrown');
      return;
    }

    if (ent.entity_id === 'pattern_singing_obelisk' && !getHallLayerFlag(this.save, wingId, 'pattern_seal_broken')) {
      this.startHallObeliskPlayback();
      this.openDialogue([tier2Text, 'Watch the Singing Obelisk replay its sequence!']);
      return;
    }

    if (ent.entity_id === 'pattern_harmony_alcove' && !getHallLayerFlag(this.save, wingId, 'pattern_clean_bonus')) {
      this.launchHallMinigame(
        ent.params.fallback_minigame as MinigameConfig,
        'pattern_clean_bonus',
        'item_tuning_crest'
      );
      return;
    }

    if (ent.entity_id === 'echo_resonator_bell') {
      this.toggleHallEchoLayer();
      return;
    }

    if (ent.entity_id === 'echo_split_portrait') {
      const sub = (getHallLayerFlag(this.save, wingId, 'active_sub_layer') as string) ?? 'day';
      if (sub === 'day') {
        setHallLayerFlag(this.save, wingId, 'echo_day_plaque_read', true);
      } else {
        setHallLayerFlag(this.save, wingId, 'echo_night_clue_read', true);
        if (giveHallItem(this.save, wingId, 'item_winding_key')) {
          setHallLayerFlag(this.save, wingId, 'has_winding_key', true);
          soundEngine.playSfx('catch');
          extraNotes.push('Obtained RUSTED WINDING KEY (etched: 03:00)!');
        }
      }
    }

    if (ent.entity_id === 'echo_noon_clock') {
      const sub = (getHallLayerFlag(this.save, wingId, 'active_sub_layer') as string) ?? 'day';
      if (sub === 'day' && hasHallItem(this.save, wingId, 'item_winding_key') && !getHallLayerFlag(this.save, wingId, 'echo_clock_wound')) {
        this.launchHallMinigame(ent.params.minigame_config as MinigameConfig, 'echo_clock_wound');
        return;
      }
    }

    saveGameData(this.save);
    this.openDialogue(extraNotes);
  }

  private launchHallMinigame(config: MinigameConfig, unlockFlag: string, rewardItem?: string): void {
    this.heldDirections.clear();
    this.hallRuntime.activeMinigame = createMinigameInstance(config, unlockFlag, rewardItem);
    this.mode = 'MINIGAME';
  }

  private handleHallMinigameInput(btn: GameButton): void {
    const mg = this.hallRuntime.activeMinigame;
    if (!mg) {
      this.mode = 'OVERWORLD';
      return;
    }
    const res = handleMinigameInput(mg, btn);
    if (res.status === 'CANCELLED') {
      soundEngine.playSfx('blip');
      this.hallRuntime.activeMinigame = null;
      this.mode = 'OVERWORLD';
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
      const wingId = this.save.mapId;
      this.hallRuntime.activeMinigame = null;
      this.mode = 'OVERWORLD';
      soundEngine.playSfx('unlock');

      if (isHallWingMapId(wingId)) {
        if (mg.unlockFlag) {
          setHallLayerFlag(this.save, wingId, mg.unlockFlag, true);
        }
        if (mg.rewardItem) {
          giveHallItem(this.save, wingId, mg.rewardItem);
        }
      }
      saveGameData(this.save);

      if (mg.unlockFlag === 'stealth_breaker_thrown') {
        this.hallRuntime.guardAlertLevel = 'BRISK_SOUTH';
        this.hallRuntime.guardPauseTimer = 0.25;
        this.showMapBanner('BREAKER CUT! HIDE IN NOOK!');
      } else if (mg.rewardItem) {
        const item = HALL_ITEMS[mg.rewardItem];
        this.openDialogue([`UNLOCKED! Obtained ${item?.name.toUpperCase() ?? 'RELIC'}!`]);
      } else {
        this.showMapBanner('MECHANISM UNLOCKED!');
      }
    }
  }

  private onHallTileLanded(wingId: HallScenarioId): void {
    if (wingId === 'hall_horror') {
      const grid = HALL_SCENARIOS.hall_horror.entities.find((e) => e.slot_id === 'floor_grid');
      const creaks = (grid?.params.creak_tiles as Array<[number, number]>) ?? [];
      if (creaks.some(([cx, cy]) => cx === this.save.x && cy === this.save.y)) {
        soundEngine.playSfx('bump');
      }
      return;
    }

    if (wingId === 'hall_stealth') {
      const inNook = this.save.x === 12 && this.save.y === 2;
      this.hallRuntime.hiddenInNook = inNook;
      if (inNook) {
        this.showMapBanner('HIDDEN IN CURTAIN NOOK');
      }
      const grid = HALL_SCENARIOS.hall_stealth.entities.find((e) => e.slot_id === 'floor_grid');
      const noisy = (grid?.params.noisy_tiles as Array<[number, number]>) ?? [];
      if (noisy.some(([nx, ny]) => nx === this.save.x && ny === this.save.y)) {
        soundEngine.playSfx('grass_step');
        const [gx, gy] = this.hallRuntime.guardPos;
        const dist = Math.abs(gx - this.save.x) + Math.abs(gy - this.save.y);
        if (dist <= 3) {
          this.hallRuntime.guardDir = this.hallDirectionToward(gx, gy, this.save.x, this.save.y);
          this.hallRuntime.guardAlertLevel = 'WARN';
          this.hallRuntime.guardGraceTimer = 0.25;
        }
      }
      return;
    }

    if (wingId === 'hall_pattern') {
      if (this.save.x === 12 && this.save.y === 2) {
        this.hallRuntime.patternBuffer = [];
        soundEngine.playSfx('switch');
        this.startHallObeliskPlayback();
        this.showMapBanner('REPLAYING PATTERN');
        return;
      }
      const plates: Array<{ dir: string; pos: [number, number] }> = [
        { dir: 'north', pos: [7, 2] },
        { dir: 'east', pos: [10, 4] },
        { dir: 'south', pos: [7, 6] },
        { dir: 'west', pos: [4, 4] },
      ];
      const stepped = plates.find((p) => p.pos[0] === this.save.x && p.pos[1] === this.save.y);
      if (stepped && !getHallLayerFlag(this.save, wingId, 'pattern_seal_broken')) {
        this.handleHallPatternPlateStep(stepped.dir);
      }
    }
  }

  private updateHallWingRealtime(wingId: HallScenarioId, dt: number): void {
    if (wingId === 'hall_zelda' && this.hallRuntime.slideQueue.length > 0) {
      this.hallRuntime.slideTimer -= dt;
      if (this.hallRuntime.slideTimer <= 0) {
        this.hallRuntime.slideTimer = 0.09;
        const nextPos = this.hallRuntime.slideQueue.shift()!;
        this.hallRuntime.statuePos = nextPos;
        soundEngine.playSfx('blip');
        if (this.hallRuntime.slideQueue.length === 0) {
          this.checkHallZeldaPlatePressed();
        }
      }
    }
    if (wingId === 'hall_stealth') {
      this.updateHallStealth(dt);
    } else if (wingId === 'hall_pattern') {
      this.updateHallPatternPlayback(dt);
    }
  }

  private tryPushHallZeldaStatue(dx: number, dy: number): void {
    if (this.hallRuntime.slideQueue.length > 0) return;
    const [sx, sy] = this.hallRuntime.statuePos;
    const nextX = sx + dx;
    const nextY = sy + dy;
    if (!this.canHallStatueOccupy(nextX, nextY)) {
      soundEngine.playSfx('bump');
      return;
    }

    setHallLayerFlag(this.save, 'hall_zelda', 'zelda_statue_moved', true);
    const isIce = (x: number, y: number) => x >= 9 && x <= 12 && y >= 3 && y <= 5;
    const queue: Array<[number, number]> = [[nextX, nextY]];
    let cx = nextX;
    let cy = nextY;
    while (isIce(cx, cy)) {
      const slideX = cx + dx;
      const slideY = cy + dy;
      if (!this.canHallStatueOccupy(slideX, slideY)) break;
      cx = slideX;
      cy = slideY;
      queue.push([cx, cy]);
    }
    this.hallRuntime.slideQueue = queue;
    this.hallRuntime.slideTimer = 0.02;
    soundEngine.playSfx('switch');
  }

  private canHallStatueOccupy(x: number, y: number): boolean {
    if (isOuterHallWall(x, y)) return false;
    if ((x === 7 && y === 4) || (x === 7 && y === 8) || (x === 2 && y === 2) || (x === 13 && y === 3)) {
      return false;
    }
    const crystal = (getHallLayerFlag(this.save, 'hall_zelda', 'crystal_state') as string) ?? 'red';
    const grid = HALL_SCENARIOS.hall_zelda.entities.find((e) => e.slot_id === 'floor_grid');
    const reds = (grid?.params.red_barriers as Array<[number, number]>) ?? [];
    const blues = (grid?.params.blue_barriers as Array<[number, number]>) ?? [];
    if (crystal === 'red' && reds.some(([bx, by]) => bx === x && by === y)) return false;
    if (crystal === 'blue' && blues.some(([bx, by]) => bx === x && by === y)) return false;
    return true;
  }

  private checkHallZeldaPlatePressed(): void {
    const [sx, sy] = this.hallRuntime.statuePos;
    if (sx === 12 && sy === 6) {
      setHallLayerFlag(this.save, 'hall_zelda', 'zelda_plate_pressed', true);
      soundEngine.playSfx('unlock');
      saveGameData(this.save);
      this.showMapBanner('PLATE PRESSED! GATE OPEN!');
    }
  }

  private ringHallServiceBell(): void {
    this.hallRuntime.lureTimer = 4.5;
    this.hallRuntime.lureTile = [2, 3];
    this.hallRuntime.guardPauseTimer = 0.1;
    soundEngine.playSfx('ring');
    this.showMapBanner('BELL RUNG! GUARD DRAWN WEST!');
  }

  private updateHallStealth(dt: number): void {
    const rt = this.hallRuntime;
    const waypoints: Array<[number, number]> = [
      [3, 2],
      [3, 7],
      [11, 7],
      [11, 2],
    ];

    if (rt.lureTimer > 0) {
      rt.lureTimer = Math.max(0, rt.lureTimer - dt);
    }

    if (rt.guardPauseTimer > 0) {
      rt.guardPauseTimer = Math.max(0, rt.guardPauseTimer - dt);
    } else {
      rt.guardMoveTimer += dt;
      const stepDelay = rt.guardAlertLevel === 'BRISK_SOUTH' ? 0.34 : 0.48;
      if (rt.guardMoveTimer >= stepDelay) {
        rt.guardMoveTimer = 0;
        if (rt.guardAlertLevel === 'BRISK_SOUTH') {
          this.stepHallGuardToward([7, 7]);
          if (rt.guardPos[0] === 7 && rt.guardPos[1] === 7) {
            rt.guardDir = 'DOWN';
            rt.guardPauseTimer = 1.6;
            rt.guardAlertLevel = 'PATROL';
          }
        } else if (rt.lureTimer > 0 && rt.lureTile) {
          this.stepHallGuardToward(rt.lureTile);
          if (rt.guardPos[0] === rt.lureTile[0] && rt.guardPos[1] === rt.lureTile[1]) {
            rt.guardDir = 'UP';
          }
        } else {
          const target = waypoints[rt.guardWaypointIdx];
          this.stepHallGuardToward(target);
          if (rt.guardPos[0] === target[0] && rt.guardPos[1] === target[1]) {
            rt.guardWaypointIdx = (rt.guardWaypointIdx + 1) % waypoints.length;
            rt.guardPauseTimer = 1.25;
            const nextWp = waypoints[rt.guardWaypointIdx];
            rt.guardDir = this.hallDirectionToward(rt.guardPos[0], rt.guardPos[1], nextWp[0], nextWp[1]);
          }
        }
      }
    }

    if (!rt.hiddenInNook && this.isPlayerInHallGuardVision()) {
      rt.guardAlertLevel = 'WARN';
      rt.guardGraceTimer += dt;
      if (rt.guardGraceTimer >= 0.45) {
        this.triggerHallStealthCapture();
      }
    } else if (rt.guardAlertLevel === 'WARN') {
      rt.guardGraceTimer = Math.max(0, rt.guardGraceTimer - dt * 2);
      if (rt.guardGraceTimer === 0) {
        rt.guardAlertLevel = 'PATROL';
      }
    }
  }

  private stepHallGuardToward(target: [number, number]): void {
    const rt = this.hallRuntime;
    const [gx, gy] = rt.guardPos;
    const dx = Math.sign(target[0] - gx);
    const dy = Math.sign(target[1] - gy);
    if (dx === 0 && dy === 0) return;

    const candidates: Array<[number, number, Direction]> = [];
    if (dx !== 0) candidates.push([gx + dx, gy, dx > 0 ? 'RIGHT' : 'LEFT']);
    if (dy !== 0) candidates.push([gx, gy + dy, dy > 0 ? 'DOWN' : 'UP']);

    for (const [nx, ny, dir] of candidates) {
      if (!isOuterHallWall(nx, ny) && !(nx === 7 && ny === 4)) {
        rt.guardPos = [nx, ny];
        rt.guardDir = dir;
        return;
      }
    }
  }

  private hallDirectionToward(x1: number, y1: number, x2: number, y2: number): Direction {
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'RIGHT' : 'LEFT';
    return dy >= 0 ? 'DOWN' : 'UP';
  }

  public getHallGuardVisionTiles(): Array<[number, number]> {
    const rt = this.hallRuntime;
    const [gx, gy] = rt.guardPos;
    const dx = rt.guardDir === 'LEFT' ? -1 : rt.guardDir === 'RIGHT' ? 1 : 0;
    const dy = rt.guardDir === 'UP' ? -1 : rt.guardDir === 'DOWN' ? 1 : 0;
    const tiles: Array<[number, number]> = [];
    for (let dist = 1; dist <= 4; dist++) {
      const cx = gx + dx * dist;
      const cy = gy + dy * dist;
      if (isOuterHallWall(cx, cy) || (cx === 7 && cy === 4)) break;
      tiles.push([cx, cy]);
    }
    return tiles;
  }

  private isPlayerInHallGuardVision(): boolean {
    return this.getHallGuardVisionTiles().some(([vx, vy]) => vx === this.save.x && vy === this.save.y);
  }

  private triggerHallStealthCapture(): void {
    soundEngine.playSfx('alert');
    setHallLayerFlag(this.save, 'hall_stealth', 'stealth_no_alert_bonus', false);
    setHallLayerFlag(this.save, 'hall_stealth', 'stealth_alert_triggered', true);
    this.hallRuntime.guardGraceTimer = 0;
    this.hallRuntime.guardAlertLevel = 'PATROL';
    this.hallRuntime.guardPos = [11, 2];
    this.hallRuntime.guardWaypointIdx = 0;
    this.save.x = 7;
    this.save.y = 5;
    this.fromX = 7;
    this.fromY = 5;
    this.toX = 7;
    this.toY = 5;
    this.snapFollowerToPlayer();
    this.isMoving = false;
    this.heldDirections.clear();
    saveGameData(this.save);
    this.showMapBanner('SPOTTED! BACK TO DESK');
  }

  private startHallObeliskPlayback(): void {
    this.hallRuntime.obeliskPlaybackIdx = 0;
    this.hallRuntime.obeliskPlaybackTimer = 0.05;
    this.hallRuntime.obeliskActiveLight = null;
  }

  private getCurrentHallPatternSequence(): string[] {
    const stage = Number(getHallLayerFlag(this.save, 'hall_pattern', 'pattern_stage') ?? 1);
    const obelisk = HALL_SCENARIOS.hall_pattern.entities.find(
      (e) => e.entity_id === 'pattern_singing_obelisk'
    );
    const stages = (obelisk?.params.stages as Record<string, string[]>) ?? {};
    return stages[String(stage)] ?? ['north', 'east', 'west'];
  }

  private updateHallPatternPlayback(dt: number): void {
    const rt = this.hallRuntime;
    if (rt.obeliskPlaybackIdx < 0) return;

    const seq = this.getCurrentHallPatternSequence();
    rt.obeliskPlaybackTimer -= dt;
    if (rt.obeliskPlaybackTimer > 0) return;

    if (rt.obeliskActiveLight !== null) {
      rt.obeliskActiveLight = null;
      rt.obeliskPlaybackIdx += 1;
      rt.obeliskPlaybackTimer = 0.16;
      if (rt.obeliskPlaybackIdx >= seq.length) {
        rt.obeliskPlaybackIdx = -1;
      }
    } else if (rt.obeliskPlaybackIdx < seq.length) {
      rt.obeliskActiveLight = seq[rt.obeliskPlaybackIdx];
      soundEngine.playSfx('blip');
      rt.obeliskPlaybackTimer = 0.44;
    } else {
      rt.obeliskPlaybackIdx = -1;
    }
  }

  private handleHallPatternPlateStep(dir: string): void {
    const rt = this.hallRuntime;
    const seq = this.getCurrentHallPatternSequence();
    const expected = seq[rt.patternBuffer.length];

    if (dir === expected) {
      rt.patternBuffer.push(dir);
      soundEngine.playSfx('confirm');
      if (rt.patternBuffer.length >= seq.length) {
        const stage = Number(getHallLayerFlag(this.save, 'hall_pattern', 'pattern_stage') ?? 1);
        rt.patternBuffer = [];
        if (stage === 1) {
          setHallLayerFlag(this.save, 'hall_pattern', 'pattern_stage', 2);
          soundEngine.playSfx('level_up');
          this.showMapBanner('STAGE 1 CLEAR! WATCH STAGE 2');
          this.startHallObeliskPlayback();
        } else {
          setHallLayerFlag(this.save, 'hall_pattern', 'pattern_seal_broken', true);
          const mistakes = Number(getHallLayerFlag(this.save, 'hall_pattern', 'pattern_mistakes') ?? 0);
          if (mistakes === 0) {
            setHallLayerFlag(this.save, 'hall_pattern', 'pattern_clean_bonus', true);
            giveHallItem(this.save, 'hall_pattern', 'item_tuning_crest');
            this.showMapBanner('CLEAN RUN! SEAL & CREST!');
          } else {
            this.showMapBanner('HARMONIC SEAL UNLOCKED!');
          }
          saveGameData(this.save);
        }
      }
    } else {
      const mistakes = Number(getHallLayerFlag(this.save, 'hall_pattern', 'pattern_mistakes') ?? 0) + 1;
      setHallLayerFlag(this.save, 'hall_pattern', 'pattern_mistakes', mistakes);
      rt.patternBuffer = [];
      soundEngine.playSfx('bump');
      this.showMapBanner('WRONG NOTE—REPLAYING!');
      this.startHallObeliskPlayback();
    }
  }

  private toggleHallEchoLayer(): void {
    if (this.shrinkAnimTimer > 0) return;
    const current = (getHallLayerFlag(this.save, 'hall_echo_shift', 'active_sub_layer') as string) ?? 'day';
    const next = current === 'day' ? 'horror_echo' : 'day';
    soundEngine.playSfx(next === 'horror_echo' ? 'shrink' : 'grow');
    this.shrinkAnimMode = next === 'horror_echo' ? 'SHRINK' : 'GROW';
    this.shrinkAnimTimer = 0.35;
    this.heldDirections.clear();
    this.pendingShrinkAction = () => {
      setHallLayerFlag(this.save, 'hall_echo_shift', 'active_sub_layer', next);
      const [sx, sy] = findNearestSafeTile(this.save.x, this.save.y, (x, y) =>
        isHallTileBlocked(this.save, this.hallRuntime, 'hall_echo_shift', x, y)
      );
      this.save.x = sx;
      this.save.y = sy;
      this.fromX = sx;
      this.fromY = sy;
      this.toX = sx;
      this.toY = sy;
      this.snapFollowerToPlayer();
      saveGameData(this.save);
      this.showMapBanner(next === 'horror_echo' ? 'SHIFTED: NIGHT ECHO' : 'SHIFTED: SUNLIT DAY');
    };
  }

  private completeHallWing(wingId: HallScenarioId): void {
    const hall = ensureHallSave(this.save);
    const scenario = HALL_SCENARIOS[wingId];
    const unlockFlag = scenario.entities.find((e) => e.slot_id === 'door_north')?.params
      .unlock_flag as string;
    if (unlockFlag) {
      setHallLayerFlag(this.save, wingId, unlockFlag, true);
    }

    if (wingId === 'hall_stealth' && getHallLayerFlag(this.save, wingId, 'stealth_no_alert_bonus')) {
      giveHallItem(this.save, wingId, 'item_watchman_emblem');
    }

    const firstClear = !hall.cleared.includes(wingId);
    if (firstClear) {
      hall.cleared.push(wingId);
      this.save.gold += 300;
    }

    let badgeEarned = false;
    if (hall.cleared.length >= GAUNTLET_ORDER.length && !this.save.badges.includes('ARCHIVE CROWN')) {
      this.save.badges.push('ARCHIVE CROWN');
      this.save.gold += 1000;
      badgeEarned = true;
    }

    soundEngine.playSfx('badge');
    saveGameData(this.save);

    if (hall.gauntletActive) {
      const idx = GAUNTLET_ORDER.indexOf(wingId);
      if (idx >= 0 && idx + 1 < GAUNTLET_ORDER.length) {
        const nextId = GAUNTLET_ORDER[idx + 1];
        this.pendingWarp = { mapId: nextId, x: 7, y: 8, dir: 'UP' };
        this.transitionDir = 'OUT';
        return;
      }
      hall.gauntletActive = false;
      saveGameData(this.save);
      this.pendingWarp = { mapId: 'hall_nexus', x: 11, y: 7, dir: 'DOWN' };
      this.transitionDir = 'OUT';
      this.openDialogue([
        badgeEarned
          ? 'GAUNTLET COMPLETE! Claimed the ARCHIVE CROWN BADGE and +1000G!'
          : 'GAUNTLET COMPLETE! All 6 Archive Wings conquered!',
      ]);
      return;
    }

    const door = HALL_NEXUS_DOORS[wingId];
    this.pendingWarp = {
      mapId: 'hall_nexus',
      x: door.landingX,
      y: door.landingY,
      dir: 'DOWN',
    };
    this.transitionDir = 'OUT';
    if (badgeEarned) {
      this.openDialogue([
        `${scenario.title} cleared! All 6 Wings complete—you earned the ARCHIVE CROWN BADGE and +1000G!`,
      ]);
    } else if (firstClear) {
      this.showMapBanner(`${HALL_NEXUS_DOORS[wingId].label} CLEAR! +300G`);
    } else {
      this.showMapBanner(`${HALL_NEXUS_DOORS[wingId].label} CLEAR!`);
    }
  }

  // ==== DEVELOPER DEBUG MODE TOOLS ====

  public toggleDebugMode(force?: boolean): boolean {
    this.debugMode = force ?? !this.debugMode;
    if (!this.debugMode) {
      this.debugNoclip = false;
      this.debugNoEncounters = false;
      this.debugShowGrid = false;
      const map = MAPS[this.save.mapId];
      if (map) {
        const isBlocked = (x: number, y: number) => {
          const tile = this.getTileAt(map.id, x, y);
          if (!tile || SOLID_TILES.has(tile)) return true;
          if (this.getNpcAt(map.id, x, y)) return true;
          const prop = this.getPropAt(map.id, x, y);
          if (prop && PROP_SPECS[prop.kind].solid) return true;
          if (isHallWingMapId(map.id) && isHallTileBlocked(this.save, this.hallRuntime, map.id, x, y)) {
            return true;
          }
          return false;
        };
        if (isBlocked(this.save.x, this.save.y)) {
          const [sx, sy] = findNearestSafeTile(this.save.x, this.save.y, isBlocked);
          this.save.x = sx;
          this.save.y = sy;
          this.fromX = sx;
          this.fromY = sy;
          this.toX = sx;
          this.toY = sy;
          this.snapFollowerToPlayer();
        }
      }
    }
    return this.debugMode;
  }

  public debugWarpToMap(mapId: string, targetX?: number, targetY?: number): boolean {
    const map = MAPS[mapId];
    if (!map) return false;

    const isWalkable = (x: number, y: number, allowWarp: boolean) => {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
      const tile = this.getTileAt(mapId, x, y);
      if (!tile || SOLID_TILES.has(tile) || tile === 'LEDGE_DOWN') return false;
      if (!allowWarp && map.warps.some((w) => w.x === x && w.y === y)) return false;
      if (this.getNpcAt(mapId, x, y)) return false;
      const prop = this.getPropAt(mapId, x, y);
      if (prop && PROP_SPECS[prop.kind].solid) return false;
      return true;
    };

    let wx = targetX !== undefined ? Math.max(0, Math.min(map.width - 1, targetX)) : -1;
    let wy = targetY !== undefined ? Math.max(0, Math.min(map.height - 1, targetY)) : -1;

    if (wx < 0 || wy < 0) {
      if (isHallWingMapId(mapId)) {
        wx = 7;
        wy = 8;
      } else {
        const cx = Math.floor(map.width / 2);
        const cy = Math.floor(map.height / 2);
        if (isWalkable(cx, cy, false)) {
          wx = cx;
          wy = cy;
        } else {
          // Spiral outward for nearest clean walkable tile
          outer: for (let rad = 1; rad < Math.max(map.width, map.height); rad++) {
            for (let dy = -rad; dy <= rad; dy++) {
              for (let dx = -rad; dx <= rad; dx++) {
                if (isWalkable(cx + dx, cy + dy, false)) {
                  wx = cx + dx;
                  wy = cy + dy;
                  break outer;
                }
              }
            }
          }
          if (wx < 0) {
            for (let y = 0; y < map.height && wx < 0; y++) {
              for (let x = 0; x < map.width; x++) {
                if (isWalkable(x, y, true)) {
                  wx = x;
                  wy = y;
                  break;
                }
              }
            }
          }
        }
      }
    }

    if (wx < 0 || wy < 0) {
      wx = Math.floor(map.width / 2);
      wy = Math.floor(map.height / 2);
    }

    this.heldDirections.clear();
    this.dialogueQueue = [];
    this.dialogueAfterAction = null;
    this.choicePrompt = null;
    this.battle = null;
    this.battleAnim = null;
    this.battleStepQueue = [];
    this.pendingBattleStart = null;
    this.encounterFlashTimer = 0;
    this.alertTimer = 0;
    this.shrinkAnimTimer = 0;
    this.transitionDir = 'NONE';
    this.transitionAlpha = 0;
    this.pendingWarp = null;
    this.isMoving = false;
    this.isJumping = false;
    this.mode = 'OVERWORLD';

    this.save.mapId = mapId;
    this.save.x = wx;
    this.save.y = wy;
    this.save.dir = 'DOWN';
    this.save.isTiny = Boolean(map.isGiantWorld);
    this.fromX = wx;
    this.fromY = wy;
    this.toX = wx;
    this.toY = wy;
    this.snapFollowerToPlayer();
    this.enterHallMapSetup(mapId);
    saveGameData(this.save);
    soundEngine.playSfx('confirm');
    this.showMapBanner(`DBG: ${map.name}`);
    return true;
  }

  public debugGiveAllKeysAndTools(): void {
    if (this.save.party.length === 0) {
      const starter = createMonster('mosslet', 10);
      this.save.party.push(starter);
      this.markSpeciesSeenAndCaught('mosslet', true);
    }
    this.save.flags.hasStarter = true;
    this.save.flags.hasScissors = true;
    this.save.manorKeys = ['key_garden', 'key_brass', 'key_cellar', 'key_master'];
    this.save.gold += 5000;
    this.addItem('super_potion', 5);
    this.addItem('great_orb', 10);
    this.healWholeParty();
    saveGameData(this.save);
    soundEngine.playSfx('unlock');
    this.showMapBanner('DBG: KEYS + TOOLS + 5000G');
  }

  public debugBoostLeadLevel(levels = 2): void {
    if (this.save.party.length === 0) {
      const starter = createMonster('mosslet', 5);
      this.save.party.push(starter);
      this.markSpeciesSeenAndCaught('mosslet', true);
      this.save.flags.hasStarter = true;
    }
    const lead = this.save.party[0];
    const nextLv = Math.min(50, lead.level + levels);
    const rebuilt = createMonster(lead.speciesId, nextLv);
    rebuilt.uid = lead.uid;
    this.save.party[0] = rebuilt;
    this.healWholeParty();
    saveGameData(this.save);
    soundEngine.playSfx('level_up');
    this.showMapBanner(`${SPECIES[rebuilt.speciesId].name} LV.${rebuilt.level}!`);
  }

  public debugTriggerWildBattle(): void {
    if (this.mode !== 'OVERWORLD') {
      this.mode = 'OVERWORLD';
    }
    if (this.save.party.length === 0) {
      this.save.party.push(createMonster('mosslet', 6));
      this.save.flags.hasStarter = true;
    }
    if (!this.save.party.some((m) => m.currentHp > 0)) {
      this.healWholeParty();
    }
    const map = MAPS[this.save.mapId];
    const entry = map?.encounters[0] ?? { speciesId: 'sparkit', minLevel: 5, maxLevel: 5 };
    const wildMon = createMonster(entry.speciesId, entry.minLevel);
    this.markSpeciesSeenAndCaught(entry.speciesId, false);
    const firstHealthy = Math.max(
      0,
      this.save.party.findIndex((m) => m.currentHp > 0)
    );
    this.battle = {
      isWild: true,
      rewardGold: 0,
      playerPartyIndex: firstHealthy,
      enemyParty: [wildMon],
      enemyIndex: 0,
      playerStages: createStatStages(),
      enemyStages: createStatStages(),
      turnCount: 1,
      escapeAttempts: 0,
    };
    this.battleCursor = 0;
    this.moveCursor = 0;
    this.battleBagCursor = 0;
    this.battlePartyCursor = 0;
    this.battleStepQueue = [];
    this.battleDelayTimer = 0;
    this.battleAnim = {
      phase: 'COMMAND',
      message: `DBG WILD ${SPECIES[wildMon.speciesId].name} APPEARED!`,
      messageQueue: [],
      playerShake: 0,
      enemyShake: 0,
      playerFlash: 0,
      enemyFlash: 0,
      playerLunge: 0,
      enemyLunge: 0,
    };
    this.mode = 'BATTLE';
    soundEngine.playSfx('alert');
  }

  public debugSolveCurrentWingDoor(): void {
    if (isHallWingMapId(this.save.mapId)) {
      const wingId = this.save.mapId;
      const scenario = HALL_SCENARIOS[wingId];
      const unlockFlag = scenario.entities.find((e) => e.slot_id === 'door_north')?.params
        .unlock_flag as string | undefined;
      if (unlockFlag) {
        setHallLayerFlag(this.save, wingId, unlockFlag, true);
      }
      if (wingId === 'hall_horror') {
        giveHallItem(this.save, wingId, 'item_brass_key');
      } else if (wingId === 'hall_escape') {
        setHallLayerFlag(this.save, wingId, 'escape_code_verified', true);
        setHallLayerFlag(this.save, wingId, 'escape_terminal_powered', true);
      } else if (wingId === 'hall_zelda') {
        setHallLayerFlag(this.save, wingId, 'zelda_plate_pressed', true);
      } else if (wingId === 'hall_stealth') {
        setHallLayerFlag(this.save, wingId, 'stealth_breaker_thrown', true);
      } else if (wingId === 'hall_pattern') {
        setHallLayerFlag(this.save, wingId, 'pattern_seal_broken', true);
      } else if (wingId === 'hall_echo_shift') {
        setHallLayerFlag(this.save, wingId, 'echo_chime_solved', true);
      }
      saveGameData(this.save);
      soundEngine.playSfx('unlock');
      this.showMapBanner('DBG: WING DOOR OPENED');
      return;
    }

    // In Crestwood Manor or Overworld, unbolt Manor locked doors
    this.save.flags.door_garden_open = true;
    this.save.flags.door_brass_open = true;
    this.save.flags.door_cellar_open = true;
    this.save.flags.door_greenhouse_open = true;
    this.save.flags.door_vault_open = true;
    this.save.flags.door_master_exit_open = true;
    saveGameData(this.save);
    soundEngine.playSfx('unlock');
    this.showMapBanner('DBG: MANOR DOORS UNLOCKED');
  }

  public debugToggleSizeOrLayer(): void {
    if (this.save.mapId === 'hall_echo_shift') {
      this.toggleHallEchoLayer();
      return;
    }
    if (this.save.mapId === 'hall_zelda') {
      const cur = (getHallLayerFlag(this.save, 'hall_zelda', 'crystal_state') as string) ?? 'red';
      const next = cur === 'red' ? 'blue' : 'red';
      setHallLayerFlag(this.save, 'hall_zelda', 'crystal_state', next);
      soundEngine.playSfx('switch');
      this.showMapBanner(`DBG CRYSTAL: ${next.toUpperCase()}`);
      return;
    }
    const map = MAPS[this.save.mapId];
    if (!map.isIndoor && map.id !== 'manor_garden') {
      this.toggleShrink();
      return;
    }
    this.save.isTiny = !this.save.isTiny;
    soundEngine.playSfx('blip');
    this.showMapBanner(`DBG TINY: ${this.save.isTiny ? 'ON' : 'OFF'}`);
  }

  public getDebugSnapshot() {
    const map = MAPS[this.save.mapId];
    const dx = this.save.dir === 'LEFT' ? -1 : this.save.dir === 'RIGHT' ? 1 : 0;
    const dy = this.save.dir === 'UP' ? -1 : this.save.dir === 'DOWN' ? 1 : 0;
    const tx = this.save.x + dx;
    const ty = this.save.y + dy;
    const facingTile = this.getTileAt(this.save.mapId, tx, ty) ?? 'OOB';
    const hall = ensureHallSave(this.save);
    return {
      debugMode: this.debugMode,
      debugNoclip: this.debugNoclip,
      debugNoEncounters: this.debugNoEncounters,
      debugShowGrid: this.debugShowGrid,
      autoRun: this.autoRun,
      mode: this.mode,
      mapId: this.save.mapId,
      mapName: map?.name ?? this.save.mapId,
      x: this.save.x,
      y: this.save.y,
      dir: this.save.dir,
      facingTile,
      facingCoords: `${tx},${ty}`,
      isTiny: Boolean(this.save.isTiny || map?.isGiantWorld),
      gold: this.save.gold,
      badges: [...this.save.badges],
      manorKeys: [...(this.save.manorKeys ?? [])],
      hallCleared: [...hall.cleared],
      party: this.save.party.map((m) => ({
        name: SPECIES[m.speciesId]?.name ?? m.speciesId,
        level: m.level,
        hp: m.currentHp,
        maxHp: m.maxHp,
      })),
    };
  }
}


