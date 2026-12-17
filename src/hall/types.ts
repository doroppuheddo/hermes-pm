export type HallSlotId =
  | 'door_north'
  | 'center_piece'
  | 'west_corner'
  | 'east_corner'
  | 'south_wall'
  | 'floor_grid';

export type HallDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type HallButton =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'A'
  | 'B'
  | 'START'
  | 'SELECT'
  | 'SHRINK'
  | 'ROTATE';

export type HallScenarioId =
  | 'hall_horror'
  | 'hall_escape'
  | 'hall_zelda'
  | 'hall_stealth'
  | 'hall_pattern'
  | 'hall_echo_shift';

export type HallPaletteId = 'day' | 'horror' | 'escape' | 'zelda' | 'stealth' | 'pattern';

export interface TimingBarConfig {
  mechanic: 'timing_bar';
  skin: string;
  title: string;
  prompt: string;
  beats: number;
  zone_width: number;
  cursor_speed: number;
  unlock_flag?: string;
}

export interface RingDialConfig {
  mechanic: 'ring_dial';
  skin: string;
  title: string;
  prompt: string;
  dial_count: number;
  dials: string[][];
  solution: string[];
  unlock_flag?: string;
}

export type MinigameConfig = TimingBarConfig | RingDialConfig;

export interface HallEntityDef {
  entity_id: string;
  entity_type: string;
  slot_id: HallSlotId;
  x: number;
  y: number;
  tags: string[];
  params: Record<string, unknown>;
}

export interface HallScenarioDef {
  scenario_id: HallScenarioId;
  title: string;
  base_layout: 'mansion_hall';
  layer?: string;
  supported_layers?: string[];
  initial_sub_layer?: string;
  palette: HallPaletteId;
  initial_flags: Record<string, boolean | number | string>;
  entities: HallEntityDef[];
}

export interface HallItemDef {
  item_id: string;
  name: string;
  scope: 'layer' | 'global_relic';
  scenario_tags: string[];
  tier1_label: string;
  tier2_detail: string;
}

export interface HallClueEntry {
  tier1: string;
  before: string;
  after: string;
  resolved: string;
}

export interface HallPalette {
  label: string;
  used_in: string[];
  room: {
    ink_outline: string;
    wall_dark: string;
    wall_mid: string;
    wall_trim: string;
    floor_shadow: string;
    floor_base: string;
    floor_detail: string;
    prop_shadow: string;
    prop_mid: string;
    prop_highlight: string;
    accent_primary: string;
    accent_secondary: string;
  };
  ui_box: {
    bg: string;
    border_outer: string;
    border_inner: string;
    text: string;
    text_highlight: string;
  };
  cue_states: {
    neutral: string;
    alert: string;
    solved: string;
  };
}
