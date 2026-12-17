import { HallScenarioId } from '../types';

const HALL_SAVE_KEY = 'mansion_hall_slices_v1';

export type HallRunMode = 'sandbox' | 'gauntlet';

export interface HallGameStateData {
  global: {
    runMode: HallRunMode;
    activeScenario: HallScenarioId;
    clearedSlices: HallScenarioId[];
    relics: string[];
  };
  layers: Record<string, {
    flags: Record<string, boolean | number | string>;
    items: string[];
  }>;
  roomEphemeral: {
    hiddenInNook: boolean;
    lureTimer: number;
    lureTile: [number, number] | null;
    guardPos: [number, number];
    guardWaypointIdx: number;
    guardPauseTimer: number;
    guardMoveTimer: number;
    guardDir: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
    guardAlertLevel: 'PATROL' | 'WARN' | 'BRISK_SOUTH' | 'CAUGHT';
    guardGraceTimer: number;
    patternBuffer: string[];
    obeliskPlaybackIdx: number;
    obeliskPlaybackTimer: number;
    obeliskActiveLight: string | null;
    statuePos: [number, number];
    slideQueue: Array<[number, number]>;
    slideTimer: number;
  };
}

export function createDefaultEphemeral(): HallGameStateData['roomEphemeral'] {
  return {
    hiddenInNook: false,
    lureTimer: 0,
    lureTile: null,
    guardPos: [3, 2],
    guardWaypointIdx: 1,
    guardPauseTimer: 0.4,
    guardMoveTimer: 0,
    guardDir: 'DOWN',
    guardAlertLevel: 'PATROL',
    guardGraceTimer: 0,
    patternBuffer: [],
    obeliskPlaybackIdx: -1,
    obeliskPlaybackTimer: 0,
    obeliskActiveLight: null,
    statuePos: [3, 3],
    slideQueue: [],
    slideTimer: 0,
  };
}

export function createInitialHallGameState(): HallGameStateData {
  return {
    global: {
      runMode: 'sandbox',
      activeScenario: 'hall_horror',
      clearedSlices: [],
      relics: [],
    },
    layers: {},
    roomEphemeral: createDefaultEphemeral(),
  };
}

export function saveHallState(state: HallGameStateData): void {
  try {
    localStorage.setItem(
      HALL_SAVE_KEY,
      JSON.stringify({
        global: state.global,
        layers: state.layers,
      })
    );
  } catch {
    // ignore storage errors in headless tests or private browsing
  }
}

export function loadHallState(): HallGameStateData {
  const base = createInitialHallGameState();
  try {
    const raw = localStorage.getItem(HALL_SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<HallGameStateData>;
    return {
      global: {
        ...base.global,
        ...(parsed.global ?? {}),
        clearedSlices: Array.isArray(parsed.global?.clearedSlices)
          ? parsed.global!.clearedSlices
          : [],
        relics: Array.isArray(parsed.global?.relics) ? parsed.global!.relics : [],
      },
      layers: parsed.layers && typeof parsed.layers === 'object' ? parsed.layers : {},
      roomEphemeral: createDefaultEphemeral(),
    };
  } catch {
    return base;
  }
}

export function clearHallState(): void {
  try {
    localStorage.removeItem(HALL_SAVE_KEY);
  } catch {
    // ignore
  }
}
