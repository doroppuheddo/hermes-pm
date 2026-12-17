import { HallButton, MinigameConfig, RingDialConfig, TimingBarConfig } from '../types';

export interface ActiveTimingBar {
  kind: 'timing_bar';
  config: TimingBarConfig;
  unlockFlag: string;
  rewardItem?: string;
  cursor: number; // 0..1
  dir: 1 | -1;
  targetCenter: number;
  hits: number;
  flashTimer: number;
  feedbackText: string;
}

export interface ActiveRingDial {
  kind: 'ring_dial';
  config: RingDialConfig;
  unlockFlag: string;
  rewardItem?: string;
  dialIndices: number[];
  focusedDial: number;
  flashTimer: number;
  feedbackText: string;
}

export type ActiveMinigameState = ActiveTimingBar | ActiveRingDial;

export function createMinigameInstance(
  config: MinigameConfig,
  unlockFlag: string,
  rewardItem?: string
): ActiveMinigameState {
  if (config.mechanic === 'timing_bar') {
    return {
      kind: 'timing_bar',
      config,
      unlockFlag,
      rewardItem,
      cursor: 0.1,
      dir: 1,
      targetCenter: 0.5,
      hits: 0,
      flashTimer: 0,
      feedbackText: config.prompt,
    };
  }

  return {
    kind: 'ring_dial',
    config,
    unlockFlag,
    rewardItem,
    dialIndices: Array.from({ length: config.dial_count }, () => 0),
    focusedDial: 0,
    flashTimer: 0,
    feedbackText: config.prompt,
  };
}

export function updateMinigame(state: ActiveMinigameState, dt: number): void {
  if (state.flashTimer > 0) {
    state.flashTimer = Math.max(0, state.flashTimer - dt);
  }
  if (state.kind === 'timing_bar') {
    state.cursor += state.dir * state.config.cursor_speed * dt;
    if (state.cursor >= 1) {
      state.cursor = 1;
      state.dir = -1;
    } else if (state.cursor <= 0) {
      state.cursor = 0;
      state.dir = 1;
    }
  }
}

export function handleMinigameInput(
  state: ActiveMinigameState,
  btn: HallButton
): { status: 'ACTIVE' | 'SOLVED' | 'CANCELLED' | 'HIT' | 'MISS' } {
  if (btn === 'B') {
    return { status: 'CANCELLED' };
  }

  if (state.kind === 'timing_bar') {
    if (btn !== 'A') return { status: 'ACTIVE' };
    const half = state.config.zone_width / 2;
    if (Math.abs(state.cursor - state.targetCenter) <= half) {
      state.hits += 1;
      state.flashTimer = 0.25;
      if (state.hits >= state.config.beats) {
        return { status: 'SOLVED' };
      }
      // Shift target slightly between 0.30 and 0.72 so each beat feels alive
      state.targetCenter = state.hits % 2 === 1 ? 0.68 : 0.34;
      state.feedbackText = `NICE! (${state.hits}/${state.config.beats})`;
      return { status: 'HIT' };
    }
    state.hits = Math.max(0, state.hits - 1);
    state.flashTimer = 0.25;
    state.feedbackText = 'MISSED BEAT—STEADY!';
    return { status: 'MISS' };
  }

  // Ring Dial mechanic
  const { dials, solution, dial_count } = state.config;
  if (btn === 'LEFT') {
    state.focusedDial = (state.focusedDial + dial_count - 1) % dial_count;
    return { status: 'ACTIVE' };
  }
  if (btn === 'RIGHT') {
    state.focusedDial = (state.focusedDial + 1) % dial_count;
    return { status: 'ACTIVE' };
  }
  if (btn === 'UP') {
    const opts = dials[state.focusedDial];
    state.dialIndices[state.focusedDial] = (state.dialIndices[state.focusedDial] + 1) % opts.length;
    return { status: 'ACTIVE' };
  }
  if (btn === 'DOWN') {
    const opts = dials[state.focusedDial];
    state.dialIndices[state.focusedDial] =
      (state.dialIndices[state.focusedDial] + opts.length - 1) % opts.length;
    return { status: 'ACTIVE' };
  }
  if (btn === 'A') {
    const entered = state.dialIndices.map((idx, i) => dials[i][idx]);
    const match = entered.every((val, i) => val === solution[i]);
    if (match) {
      return { status: 'SOLVED' };
    }
    state.flashTimer = 0.3;
    state.feedbackText = 'NO CLICK—CHECK CLUES!';
    return { status: 'MISS' };
  }

  return { status: 'ACTIVE' };
}
