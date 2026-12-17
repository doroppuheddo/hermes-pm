export type ElementType =
  | 'NORMAL'
  | 'FIRE'
  | 'WATER'
  | 'GRASS'
  | 'ELECTRIC'
  | 'FLYING'
  | 'ROCK'
  | 'BUG'
  | 'POISON';

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type GameButton =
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

export type StatusCondition = 'NONE' | 'BURN' | 'POISON' | 'PARALYZE';

export type MoveCategory = 'PHYSICAL' | 'SPECIAL' | 'STATUS';

export interface StatStages {
  atk: number;
  def: number;
  spd: number;
}

export interface MoveDefinition {
  id: string;
  name: string;
  type: ElementType;
  category: MoveCategory;
  power: number;
  accuracy: number;
  maxPp: number;
  statChange?: {
    target: 'SELF' | 'FOE';
    stat: 'atk' | 'def' | 'spd';
    stages: number;
    chance?: number;
  };
  statusEffect?: {
    condition: Exclude<StatusCondition, 'NONE'>;
    chance: number;
  };
  description: string;
}

export interface MoveInstance {
  moveId: string;
  pp: number;
  maxPp: number;
}

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface SpeciesDefinition {
  id: string;
  dexNumber: number;
  name: string;
  types: [ElementType] | [ElementType, ElementType];
  baseStats: BaseStats;
  catchRate: number; // 1 to 255
  baseExpYield: number;
  learnset: Array<{ level: number; moveId: string }>;
  evolvesTo?: {
    speciesId: string;
    level: number;
  };
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    outline: string;
    eye: string;
  };
  shape:
    | 'FOX'
    | 'LION'
    | 'FIN'
    | 'SERPENT'
    | 'SPROUT'
    | 'BEAST'
    | 'RODENT'
    | 'BIRD'
    | 'SPARK'
    | 'ROCK'
    | 'BUG'
    | 'FLAME_BOSS';
  dexEntry: string;
}

export interface MonsterInstance {
  uid: string;
  speciesId: string;
  nickname?: string;
  level: number;
  exp: number;
  nextLevelExp: number;
  currentHp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  moves: MoveInstance[];
  status: StatusCondition;
}

export type ItemCategory = 'HEAL' | 'BALL' | 'STATUS';

export interface ItemDefinition {
  id: string;
  name: string;
  category: ItemCategory;
  price: number;
  healAmount?: number;
  curesStatus?: StatusCondition | 'ALL';
  catchMultiplier?: number;
  description: string;
}

export interface InventorySlot {
  itemId: string;
  quantity: number;
}

export type TileType =
  | 'GRASS'
  | 'TALL_GRASS'
  | 'PATH'
  | 'WATER'
  | 'TREE'
  | 'SHRINK_STUMP'
  | 'WALL'
  | 'ROOF_RED'
  | 'ROOF_BLUE'
  | 'ROOF_LAVENDER'
  | 'CHIMNEY'
  | 'DOOR'
  | 'FLOOR_WOOD'
  | 'FLOOR_LAB'
  | 'FLOOR_CENTER'
  | 'FLOOR_GYM'
  | 'FLOOR_MUSHROOM'
  | 'LEDGE_DOWN'
  | 'FLOWER'
  | 'SIGN'
  | 'HEAL_MACHINE'
  | 'MART_COUNTER'
  | 'LAB_TABLE'
  | 'GYM_STATUE'
  | 'CARPET_EXIT'
  | 'FENCE'
  | 'SAND'
  | 'SHELL'
  | 'UMBRELLA'
  | 'WOOD_BRIDGE'
  | 'CAVE_WALL'
  | 'CAVE_FLOOR'
  | 'CRYSTAL'
  | 'CLIFF_WALL'
  | 'GIANT_GRASS_WALL'
  | 'GIANT_GRASS_FLOOR'
  | 'MUSHROOM_ROOF'
  | 'MUSHROOM_STEM'
  | 'MUSHROOM_DOOR'
  | 'PUDDLE_WATER'
  | 'LILYPAD'
  | 'TWIG_BRIDGE'
  | 'PEBBLE_BOULDER'
  | 'GIANT_FLOWER'
  | 'MANOR_WALL'
  | 'MANOR_ROOF'
  | 'MANOR_FLOOR'
  | 'MANOR_CARPET'
  | 'HEDGE_WALL'
  | 'IRON_GATE'
  | 'LOCKED_DOOR'
  | 'STAIRS_UP'
  | 'STAIRS_DOWN'
  | 'FLOOR_SWITCH'
  | 'TORCH_WALL'
  | 'BOOKSHELF'
  | 'FOUNTAIN';

export interface WarpPoint {
  x: number;
  y: number;
  targetMapId: string;
  targetX: number;
  targetY: number;
  targetDir?: Direction;
}

export interface NpcDefinition {
  id: string;
  name: string;
  x: number;
  y: number;
  dir: Direction;
  sprite:
    | 'PROF'
    | 'NURSE'
    | 'CLERK'
    | 'RIVAL'
    | 'GIRL'
    | 'BOY'
    | 'GYM_LEADER'
    | 'TINY_SPRITE'
    | 'STARTER_ORB'
    | 'ITEM_ORB'
    | 'LOCKED_DOOR'
    | 'SIGN'
    | 'GYM_STATUE'
    | 'CRITTER';
  critter?: {
    speciesId: string;
    behavior?: 'SLEEP' | 'SWIM' | 'IDLE' | 'PERCH';
  };
  emote?: 'ZZZ' | '?' | '!' | 'WORRY' | 'HEART';
  dialogue: string[];
  healsParty?: boolean;
  opensMart?: boolean;
  starterChoice?: 'pyrokit' | 'tideling' | 'mosslet';
  itemPickup?: { itemId: string; quantity: number };
  manorKeyReward?: { keyId: string; keyName: string; flagName: string };
  riddle?: {
    prompt: string;
    options: string[];
    correctIndex: number;
    wrongText: string;
    successText: string;
    rewardKey?: { keyId: string; keyName: string };
    setsFlag?: string;
  };
  lockedDoor?: {
    requiredKeyId?: string;
    requiredFlag?: string;
    doorName: string;
    lockedMessage: string;
    unlockFlag: string;
  };
  trainer?: {
    title: string;
    sightRange: number;
    rewardGold: number;
    isGymLeader?: boolean;
    badgeName?: string;
    party: Array<{ speciesId: string; level: number }>;
    defeatDialogue: string[];
    afterDialogue: string[];
  };
  requiredFlagAbsent?: string;
  requiredFlagPresent?: string;
}

export interface WildEncounterEntry {
  speciesId: string;
  minLevel: number;
  maxLevel: number;
  weight: number;
}

export type PropKind =
  | 'TV'
  | 'TELEPHONE'
  | 'SCISSORS'
  | 'PLANT'
  | 'TABLE_SMALL'
  | 'TABLE_LARGE'
  | 'CAR_RED'
  | 'CAR_MINT'
  | 'THORN_BUSH';

export interface PropSpec {
  kind: PropKind;
  label: string;
  widthTiles: number;
  heightTiles: number;
  solid: boolean;
  category: 'ELEMENTARY' | 'MULTI_BLOCK';
  overhangTopPx?: number;
}

export interface MapPropInstance {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  dir?: Direction;
  dialogue?: string[];
  requiredFlagAbsent?: string;
  requiredFlagPresent?: string;
  pickupTool?: { flag: string; toolName: string };
  itemReward?: { itemId: string; quantity: number; flag: string; message: string };
}

export interface MapDefinition {
  id: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  isIndoor: boolean;
  isGiantWorld?: boolean;
  tiles: string[]; // Compact ASCII grid mapped to TileType
  warps: WarpPoint[];
  npcs: NpcDefinition[];
  props?: MapPropInstance[];
  encounters: WildEncounterEntry[];
}

export type GameScreenMode =
  | 'TITLE'
  | 'OVERWORLD'
  | 'DIALOGUE'
  | 'STARTER_PICK'
  | 'BATTLE'
  | 'START_MENU'
  | 'PARTY_VIEW'
  | 'BAG_VIEW'
  | 'DEX_VIEW'
  | 'MART_VIEW'
  | 'EVOLUTION'
  | 'MINIGAME';

export interface BattleAnimationState {
  phase:
    | 'INTRO'
    | 'COMMAND'
    | 'FIGHT_MENU'
    | 'BAG_MENU'
    | 'PARTY_MENU'
    | 'EXECUTING'
    | 'ORB_THROW'
    | 'LEVEL_UP'
    | 'VICTORY'
    | 'DEFEAT'
    | 'ESCAPED';
  message: string;
  messageQueue: string[];
  playerShake: number;
  enemyShake: number;
  playerFlash: number;
  enemyFlash: number;
  playerLunge: number;
  enemyLunge: number;
  orbState?: {
    progress: number; // 0..1 throw arc
    shakes: number;
    maxShakes: number;
    caught: boolean;
    timer: number;
  };
}

export interface HallLayerSave {
  flags: Record<string, boolean | number | string>;
  items: string[];
}

export interface HallSaveState {
  layers: Record<string, HallLayerSave>;
  relics: string[];
  cleared: string[];
  gauntletActive: boolean;
}

export interface SaveData {
  version: number;
  playerName: string;
  mapId: string;
  x: number;
  y: number;
  dir: Direction;
  isTiny?: boolean;
  returnMapId?: string;
  returnX?: number;
  returnY?: number;
  returnDir?: Direction;
  lastMushroomExit?: { mapId: string; x: number; y: number };
  gold: number;
  badges: string[];
  manorKeys?: string[];
  propDirs?: Record<string, Direction>;
  npcDirs?: Record<string, Direction>;
  flags: Record<string, boolean>;
  hall?: HallSaveState;
  party: MonsterInstance[];
  storage: MonsterInstance[];
  bag: InventorySlot[];
  seenSpecies: string[];
  caughtSpecies: string[];
  playTimeSeconds: number;
}
