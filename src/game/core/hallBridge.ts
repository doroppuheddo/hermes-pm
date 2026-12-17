import {
  ActiveMinigameState,
} from '../../hall/mechanics/minigames';
import {
  GAUNTLET_ORDER,
  HALL_CLUES,
  HALL_ITEMS,
  HALL_SCENARIOS,
  isOuterHallWall,
} from '../../hall/rooms/mansionHallGeometry';
import { HallEntityDef, HallScenarioId } from '../../hall/types';
import { Direction, HallLayerSave, HallSaveState, SaveData } from '../types';

export interface HallRoomRuntime {
  statuePos: [number, number];
  slideQueue: Array<[number, number]>;
  slideTimer: number;
  guardPos: [number, number];
  guardDir: Direction;
  guardWaypointIdx: number;
  guardPauseTimer: number;
  guardMoveTimer: number;
  guardAlertLevel: 'PATROL' | 'WARN' | 'BRISK_SOUTH';
  guardGraceTimer: number;
  lureTimer: number;
  lureTile: [number, number] | null;
  hiddenInNook: boolean;
  obeliskPlaybackIdx: number;
  obeliskPlaybackTimer: number;
  obeliskActiveLight: string | null;
  patternBuffer: string[];
  activeMinigame: ActiveMinigameState | null;
}

export const HALL_NEXUS_DOORS: Record<
  HallScenarioId,
  { doorX: number; doorY: number; landingX: number; landingY: number; roman: string; label: string }
> = {
  hall_horror: { doorX: 2, doorY: 1, landingX: 2, landingY: 2, roman: 'I', label: 'RECORDING' },
  hall_escape: { doorX: 5, doorY: 1, landingX: 5, landingY: 2, roman: 'II', label: 'LOCKDOWN' },
  hall_zelda: { doorX: 8, doorY: 1, landingX: 8, landingY: 2, roman: 'III', label: 'CRYSTALS' },
  hall_stealth: { doorX: 14, doorY: 1, landingX: 14, landingY: 2, roman: 'IV', label: 'PATROL' },
  hall_pattern: { doorX: 17, doorY: 1, landingX: 17, landingY: 2, roman: 'V', label: 'OBELISK' },
  hall_echo_shift: { doorX: 20, doorY: 1, landingX: 20, landingY: 2, roman: 'VI', label: 'MIRROR' },
};

export function isHallWingMapId(mapId: string): mapId is HallScenarioId {
  return (GAUNTLET_ORDER as string[]).includes(mapId);
}

export function createDefaultHallRuntime(mapId?: string): HallRoomRuntime {
  const scenario = mapId && isHallWingMapId(mapId) ? HALL_SCENARIOS[mapId] : undefined;
  const statueEnt = scenario?.entities.find((e) => e.entity_id === 'zelda_heavy_statue');
  return {
    statuePos: statueEnt ? [statueEnt.x, statueEnt.y] : [3, 3],
    slideQueue: [],
    slideTimer: 0,
    guardPos: [11, 2],
    guardDir: 'LEFT',
    guardWaypointIdx: 0,
    guardPauseTimer: 0.7,
    guardMoveTimer: 0,
    guardAlertLevel: 'PATROL',
    guardGraceTimer: 0,
    lureTimer: 0,
    lureTile: null,
    hiddenInNook: false,
    obeliskPlaybackIdx: mapId === 'hall_pattern' ? 0 : -1,
    obeliskPlaybackTimer: 0.15,
    obeliskActiveLight: null,
    patternBuffer: [],
    activeMinigame: null,
  };
}

export function ensureHallSave(save: SaveData): HallSaveState {
  if (!save.hall) {
    save.hall = {
      layers: {},
      relics: [],
      cleared: [],
      gauntletActive: false,
    };
  }
  return save.hall;
}

export function ensureHallLayerState(save: SaveData, wingId: HallScenarioId): HallLayerSave {
  const hall = ensureHallSave(save);
  if (!hall.layers[wingId]) {
    hall.layers[wingId] = {
      flags: { ...HALL_SCENARIOS[wingId].initial_flags },
      items: [],
    };
  }
  return hall.layers[wingId];
}

export function getHallLayerFlag(
  save: SaveData,
  wingId: HallScenarioId,
  key: string
): boolean | number | string | undefined {
  return ensureHallLayerState(save, wingId).flags[key];
}

export function setHallLayerFlag(
  save: SaveData,
  wingId: HallScenarioId,
  key: string,
  value: boolean | number | string
): void {
  ensureHallLayerState(save, wingId).flags[key] = value;
}

export function hasHallItem(save: SaveData, wingId: HallScenarioId, itemId: string): boolean {
  const hall = ensureHallSave(save);
  const item = HALL_ITEMS[itemId];
  if (item?.scope === 'global_relic') {
    return hall.relics.includes(itemId);
  }
  return ensureHallLayerState(save, wingId).items.includes(itemId);
}

export function giveHallItem(save: SaveData, wingId: HallScenarioId, itemId: string): boolean {
  const hall = ensureHallSave(save);
  const item = HALL_ITEMS[itemId];
  if (!item) return false;
  if (item.scope === 'global_relic') {
    if (!hall.relics.includes(itemId)) {
      hall.relics.push(itemId);
      return true;
    }
    return false;
  }
  const layer = ensureHallLayerState(save, wingId);
  if (!layer.items.includes(itemId)) {
    layer.items.push(itemId);
    return true;
  }
  return false;
}

export function getHeldHallItemIds(save: SaveData, wingId?: HallScenarioId): string[] {
  const hall = ensureHallSave(save);
  const ids = new Set<string>(hall.relics);
  if (wingId) {
    for (const id of ensureHallLayerState(save, wingId).items) {
      ids.add(id);
    }
  } else {
    for (const layer of Object.values(hall.layers)) {
      for (const id of layer.items) ids.add(id);
    }
  }
  return Array.from(ids);
}

export function isHallNorthDoorOpen(save: SaveData, wingId: HallScenarioId): boolean {
  switch (wingId) {
    case 'hall_horror':
      return hasHallItem(save, wingId, 'item_lion_medallion');
    case 'hall_escape':
      return Boolean(getHallLayerFlag(save, wingId, 'escape_terminal_powered'));
    case 'hall_zelda':
      return Boolean(getHallLayerFlag(save, wingId, 'zelda_plate_pressed'));
    case 'hall_stealth':
      return Boolean(getHallLayerFlag(save, wingId, 'stealth_breaker_thrown'));
    case 'hall_pattern':
      return Boolean(getHallLayerFlag(save, wingId, 'pattern_seal_broken'));
    case 'hall_echo_shift':
      return Boolean(getHallLayerFlag(save, wingId, 'echo_clock_wound'));
  }
}

export function isHallTileBlocked(
  save: SaveData,
  runtime: HallRoomRuntime,
  wingId: HallScenarioId,
  x: number,
  y: number
): boolean {
  if (isOuterHallWall(x, y)) return true;
  if (x === 7 && y === 0) {
    return !isHallNorthDoorOpen(save, wingId);
  }

  const scenario = HALL_SCENARIOS[wingId];
  for (const ent of scenario.entities) {
    if (ent.slot_id === 'floor_grid' || ent.slot_id === 'door_north') continue;
    if (ent.entity_id === 'zelda_heavy_statue') {
      const [sx, sy] = runtime.statuePos;
      if (x === sx && y === sy) return true;
      continue;
    }
    if (ent.entity_id === 'zelda_frost_sheet') continue;
    if (ent.entity_id === 'stealth_curtain_alcove') continue;
    if (ent.entity_id === 'pattern_reset_crystal' && x === ent.x && y === ent.y) continue;
    if (ent.entity_id === 'echo_shadow_rubble') {
      const sub = (getHallLayerFlag(save, wingId, 'active_sub_layer') as string) ?? 'day';
      if (sub === 'horror_echo') continue;
    }
    if (ent.x === x && ent.y === y) return true;
  }

  if (wingId === 'hall_zelda') {
    if (x === 13 && y === 3) return true;
    const crystal = (getHallLayerFlag(save, wingId, 'crystal_state') as string) ?? 'red';
    const grid = scenario.entities.find((e) => e.slot_id === 'floor_grid');
    if (grid) {
      const reds = (grid.params.red_barriers as Array<[number, number]>) ?? [];
      const blues = (grid.params.blue_barriers as Array<[number, number]>) ?? [];
      if (crystal === 'red' && reds.some(([bx, by]) => bx === x && by === y)) return true;
      if (crystal === 'blue' && blues.some(([bx, by]) => bx === x && by === y)) return true;
    }
  }

  if (wingId === 'hall_stealth') {
    const [gx, gy] = runtime.guardPos;
    if (x === gx && y === gy) return true;
  }

  return false;
}

export function getHallEntityAt(
  runtime: HallRoomRuntime,
  wingId: HallScenarioId,
  x: number,
  y: number
): HallEntityDef | undefined {
  const scenario = HALL_SCENARIOS[wingId];
  for (const ent of scenario.entities) {
    if (ent.entity_id === 'zelda_heavy_statue') {
      const [sx, sy] = runtime.statuePos;
      if (sx === x && sy === y) return ent;
      if (x === 2 && y === 2) return ent; // recall plinth
      continue;
    }
    if (ent.slot_id === 'floor_grid') continue;
    if (ent.x === x && ent.y === y) return ent;
  }
  return undefined;
}

export function getHallClueTexts(
  save: SaveData,
  wingId: HallScenarioId,
  ent: HallEntityDef
): { tier1: string; tier2: string; phase: 'before' | 'after' | 'resolved' } {
  const clueId = (ent.params.clue_id as string) ?? '';
  const clue = HALL_CLUES[clueId] ?? {
    tier1: 'An intriguing mechanism in the Archive Hall.',
    before: 'Nothing more stands out yet.',
    after: 'It reacts to what you carry.',
    resolved: 'Already resolved.',
  };
  const phase = resolveHallCluePhase(save, wingId, ent);
  const tier2 = phase === 'resolved' ? clue.resolved : phase === 'after' ? clue.after : clue.before;
  return { tier1: clue.tier1, tier2, phase };
}

export function resolveHallCluePhase(
  save: SaveData,
  wingId: HallScenarioId,
  ent: HallEntityDef
): 'before' | 'after' | 'resolved' {
  switch (ent.entity_id) {
    case 'horror_tape_desk':
      if (hasHallItem(save, wingId, 'item_lion_medallion')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'horror_tape_heard') ? 'after' : 'before';
    case 'horror_curio_cabinet':
    case 'horror_hearth':
      if (hasHallItem(save, wingId, 'item_brass_key')) return 'resolved';
      return hasHallItem(save, wingId, 'item_fireplace_tongs') ? 'after' : 'before';
    case 'horror_grandfather_clock':
      if (hasHallItem(save, wingId, 'item_lion_medallion')) return 'resolved';
      return hasHallItem(save, wingId, 'item_brass_key') ? 'after' : 'before';
    case 'horror_door_exit':
      if (getHallLayerFlag(save, wingId, 'hall_horror_escaped')) return 'resolved';
      return hasHallItem(save, wingId, 'item_lion_medallion') ? 'after' : 'before';

    case 'escape_crest_painting':
      if (getHallLayerFlag(save, wingId, 'escape_code_verified')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'escape_painting_read') ? 'after' : 'before';
    case 'escape_uv_cabinet':
    case 'escape_phosphor_wall':
      if (getHallLayerFlag(save, wingId, 'escape_uv_wall_read')) return 'resolved';
      return hasHallItem(save, wingId, 'item_uv_flashlight') ? 'after' : 'before';
    case 'escape_terminal':
      if (getHallLayerFlag(save, wingId, 'escape_terminal_powered')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'escape_code_verified') ? 'after' : 'before';
    case 'escape_door':
    case 'escape_blast_door':
      if (getHallLayerFlag(save, wingId, 'hall_escape_unlocked')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'escape_terminal_powered') ? 'after' : 'before';

    case 'zelda_relic_chest':
      if (getHallLayerFlag(save, wingId, 'zelda_bonus_opened')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'zelda_rule_read') ? 'after' : 'before';
    case 'zelda_north_gate':
      if (getHallLayerFlag(save, wingId, 'hall_zelda_cleared')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'zelda_plate_pressed') ? 'after' : 'before';

    case 'stealth_captain_desk':
      if (getHallLayerFlag(save, wingId, 'stealth_breaker_thrown')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'stealth_briefing_read') ? 'after' : 'before';
    case 'stealth_bell_stand':
      if (getHallLayerFlag(save, wingId, 'stealth_breaker_thrown')) return 'resolved';
      return hasHallItem(save, wingId, 'item_service_bell') ? 'after' : 'before';
    case 'stealth_power_breaker':
      if (getHallLayerFlag(save, wingId, 'stealth_breaker_thrown')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'stealth_briefing_read') ? 'after' : 'before';
    case 'stealth_maglock_door':
      if (getHallLayerFlag(save, wingId, 'hall_stealth_escaped')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'stealth_breaker_thrown') ? 'after' : 'before';

    case 'pattern_singing_obelisk':
      if (getHallLayerFlag(save, wingId, 'pattern_seal_broken')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'pattern_rule_read') ? 'after' : 'before';
    case 'pattern_harmony_alcove':
      if (getHallLayerFlag(save, wingId, 'pattern_clean_bonus')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'pattern_seal_broken') ? 'after' : 'before';

    case 'echo_split_portrait':
      if (getHallLayerFlag(save, wingId, 'echo_clock_wound')) return 'resolved';
      return hasHallItem(save, wingId, 'item_winding_key') ? 'after' : 'before';
    case 'echo_noon_clock':
      if (getHallLayerFlag(save, wingId, 'echo_clock_wound')) return 'resolved';
      return hasHallItem(save, wingId, 'item_winding_key') &&
        getHallLayerFlag(save, wingId, 'active_sub_layer') === 'day'
        ? 'after'
        : 'before';
    case 'echo_dual_door':
      if (getHallLayerFlag(save, wingId, 'hall_echo_escaped')) return 'resolved';
      return getHallLayerFlag(save, wingId, 'echo_clock_wound') ? 'after' : 'before';
  }
  return 'before';
}
