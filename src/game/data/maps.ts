import { MapDefinition, TileType } from '../types';

import { crossroads, district } from './pearRoads';

export const CHAR_TO_TILE: Record<string, TileType> = {
  '.': 'GRASS',
  ',': 'TALL_GRASS',
  ':': 'PATH',
  '~': 'WATER',
  'T': 'TREE',
  'K': 'SHRINK_STUMP',
  '#': 'WALL',
  'R': 'ROOF_RED',
  'B': 'ROOF_BLUE',
  'P': 'ROOF_LAVENDER',
  'Q': 'CHIMNEY',
  'D': 'DOOR',
  '_': 'FLOOR_WOOD',
  'L': 'FLOOR_LAB',
  'C': 'FLOOR_CENTER',
  'G': 'FLOOR_GYM',
  'r': 'FLOOR_MUSHROOM',
  '-': 'LEDGE_DOWN',
  '*': 'FLOWER',
  'S': 'SIGN',
  'H': 'HEAL_MACHINE',
  'M': 'MART_COUNTER',
  'A': 'LAB_TABLE',
  'V': 'GYM_STATUE',
  'E': 'CARPET_EXIT',
  '=': 'FENCE',
  '%': 'SAND',
  '$': 'SHELL',
  'U': 'UMBRELLA',
  'W': 'TWIG_BRIDGE',
  'O': 'CLIFF_WALL',
  '^': 'CAVE_FLOOR',
  'X': 'CRYSTAL',
  'g': 'GIANT_GRASS_WALL',
  'j': 'GIANT_GRASS_FLOOR',
  'm': 'MUSHROOM_ROOF',
  'n': 'MUSHROOM_STEM',
  'd': 'MUSHROOM_DOOR',
  'u': 'PUDDLE_WATER',
  'l': 'LILYPAD',
  'p': 'PEBBLE_BOULDER',
  'f': 'GIANT_FLOWER',
  // Grand Mansion Tiles
  'w': 'MANOR_WALL',
  'z': 'MANOR_ROOF',
  'y': 'MANOR_FLOOR',
  'c': 'MANOR_CARPET',
  'h': 'HEDGE_WALL',
  'i': 'IRON_GATE',
  '[': 'STAIRS_UP',
  ']': 'STAIRS_DOWN',
  '+': 'FLOOR_SWITCH',
  't': 'TORCH_WALL',
  'b': 'BOOKSHELF',
  'o': 'FOUNTAIN',
};

export const SOLID_TILES = new Set<TileType>([
  'WATER',
  'PUDDLE_WATER',
  'TREE',
  'GIANT_GRASS_WALL',
  'MUSHROOM_ROOF',
  'MUSHROOM_STEM',
  'PEBBLE_BOULDER',
  'WALL',
  'ROOF_RED',
  'ROOF_BLUE',
  'ROOF_LAVENDER',
  'CHIMNEY',
  'SIGN',
  'HEAL_MACHINE',
  'MART_COUNTER',
  'LAB_TABLE',
  'GYM_STATUE',
  'FENCE',
  'UMBRELLA',
  'CAVE_WALL',
  'CLIFF_WALL',
  'CRYSTAL',
  'MANOR_WALL',
  'MANOR_ROOF',
  'HEDGE_WALL',
  'IRON_GATE',
  'TORCH_WALL',
  'BOOKSHELF',
  'FOUNTAIN',
]);

export const MAPS: Record<string, MapDefinition> = {
  crossroads,
  district,
  ashenvale: {
    id: 'ashenvale',
    name: 'TIMBERBROOK',
    subtitle: 'Cozy Timber Houses & Manor Road',
    width: 22,
    height: 18,
    isIndoor: false,
    tiles: [
      'OOOOOOOOOO::OOOOOOOOOO', // 0 layered cliff rim & north pass
      'OOT..*....::....*..TOO', // 1
      'T..RRQRR..::..PPQPPP.T', // 2 coral cottage & lavender studio
      'T..RRRRR..::..PPPPPP.T', // 3
      'T..#####..::..######.T', // 4
      'T..#####..::..######.T', // 5
      'T..##D##..::..##D###.T', // 6 doors: (5,6) home, (16,6) studio
      'O....:....::....:....T', // 7
      '::::::::::::::::::::::', // 8 east road -> CRESTWOOD MANOR!
      '%..S===...::...=====::', // 9 fenced garden pockets
      '%..**.....::....*....T', // 10
      '%$.......K::.........T', // 11 (9,11) Shrink Stump + western sandy shore
      '%..**....~~~....**...T', // 12 village pond right next to stump!
      '%..====..~~~.........T', // 13
      'O.TT......::..TT.....T', // 14 bold 2x2 tiered pine trees!
      'T.TT.**...::..TT...*.T', // 15
      'T....................T', // 16
      'TTTTTTTTTTTTTTTTTTTTTT', // 17
    ],
    warps: [
      { x: 0, y: 8, targetMapId: 'crossroads', targetX: 16, targetY: 15, targetDir: 'UP' },
      { x: 10, y: 0, targetMapId: 'ember_trail', targetX: 10, targetY: 24, targetDir: 'UP' },
      { x: 11, y: 0, targetMapId: 'ember_trail', targetX: 11, targetY: 24, targetDir: 'UP' },
      { x: 5, y: 6, targetMapId: 'home_inside', targetX: 4, targetY: 6, targetDir: 'UP' },
      { x: 16, y: 6, targetMapId: 'prof_lab', targetX: 6, targetY: 10, targetDir: 'UP' },
      { x: 21, y: 8, targetMapId: 'manor_grounds', targetX: 1, targetY: 10, targetDir: 'RIGHT' },
      { x: 21, y: 9, targetMapId: 'manor_grounds', targetX: 1, targetY: 11, targetDir: 'RIGHT' },
    ],
    npcs: [
      {
        id: 'ashen_girl',
        name: 'PIP',
        x: 8,
        y: 11,
        dir: 'RIGHT',
        sprite: 'GIRL',
        dialogue: [
          'PIP: See that glowing SHRINK STUMP by the puddle? Step on it or press C (SHRINK) anytime!',
          'Or follow the east cobblestone road straight to CRESTWOOD MANOR—rumor says puzzle keys are hidden across its floors!',
        ],
      },
      {
        id: 'ashen_boy',
        name: 'TED',
        x: 13,
        y: 9,
        dir: 'LEFT',
        sprite: 'BOY',
        dialogue: [
          "TED: Prof. Rowan's Timber Studio is right over there, and CRESTWOOD MANOR lies down the east path!",
          'Hold SHIFT or press SELECT to dash with your Running Shoes!',
        ],
      },
      {
        id: 'ashen_secret_orb',
        name: 'HIDDEN ORB',
        x: 20,
        y: 16,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'great_orb', quantity: 2 },
        dialogue: ['Snipped the briars! Found 2 ULTRA ORBs tucked behind the hedge!'],
      },
      {
        id: 'ashen_critter_swim',
        name: 'POND TIDELING',
        x: 10,
        y: 12,
        dir: 'DOWN',
        sprite: 'CRITTER',
        critter: { speciesId: 'tideling', behavior: 'SWIM' },
        emote: '?',
        dialogue: ['TIDELING: *blub-blub?* It tilts its head curiously in the clear town pond!'],
      },
      {
        id: 'ashen_critter_nap',
        name: 'DOZING PEBBLEON',
        x: 15,
        y: 11,
        dir: 'DOWN',
        sprite: 'CRITTER',
        critter: { speciesId: 'pebbleon', behavior: 'SLEEP' },
        emote: 'ZZZ',
        dialogue: ['Zzz... PEBBLEON is fast asleep in the warm afternoon clover!'],
      },
      {
        id: 'ashen_critter_shore',
        name: 'BEACH SCURRY',
        x: 1,
        y: 10,
        dir: 'RIGHT',
        sprite: 'CRITTER',
        critter: { speciesId: 'scurry', behavior: 'IDLE' },
        dialogue: ['SCURRY: *squeak!* It is hunting shiny seashells along the sandy shore!'],
      },
      {
        id: 'ashen_critter_bird',
        name: 'CLIFF GALEWING',
        x: 15,
        y: 1,
        dir: 'DOWN',
        sprite: 'CRITTER',
        critter: { speciesId: 'galewing', behavior: 'PERCH' },
        dialogue: ['GALEWING: *chirp!* Keeping watch over Timberbrook from the cliff ridge.'],
      },
      {
        id: 'ashen_critter_spark',
        name: 'TOWN SPARKIT',
        x: 7,
        y: 11,
        dir: 'RIGHT',
        sprite: 'CRITTER',
        critter: { speciesId: 'sparkit', behavior: 'IDLE' },
        emote: 'HEART',
        dialogue: ['SPARKIT: *pika-spark!* Excited to explore Thumb-Size World with Pip!'],
      },
    ],
    props: [
      {
        id: 'ashen_car_mint',
        kind: 'CAR_MINT',
        x: 17,
        y: 12,
        itemReward: {
          itemId: 'potion',
          quantity: 2,
          flag: 'car_mint_loot',
          message: 'HONK-HONK! Checked the Mint Wagon’s glovebox and found 2 POTIONs!',
        },
      },
      { id: 'ashen_phone', kind: 'TELEPHONE', x: 2, y: 7 },
      { id: 'ashen_plant_1', kind: 'PLANT', x: 4, y: 7 },
      { id: 'ashen_plant_2', kind: 'PLANT', x: 6, y: 7 },
      { id: 'ashen_plant_3', kind: 'PLANT', x: 15, y: 7 },
      { id: 'ashen_plant_4', kind: 'PLANT', x: 17, y: 7 },
      { id: 'ashen_thorn_1', kind: 'THORN_BUSH', x: 20, y: 15 },
      { id: 'ashen_thorn_2', kind: 'THORN_BUSH', x: 19, y: 16 },
    ],
    encounters: [],
  },

  home_inside: {
    id: 'home_inside',
    name: 'TIMBER COTTAGE',
    subtitle: 'Cozy Hearth & Loft',
    width: 10,
    height: 8,
    isIndoor: true,
    tiles: [
      '##########',
      '#________#',
      '#________#',
      '#________#',
      '#________#',
      '#________#',
      '#________#',
      '####EE####',
    ],
    warps: [
      { x: 4, y: 7, targetMapId: 'ashenvale', targetX: 5, targetY: 7, targetDir: 'DOWN' },
      { x: 5, y: 7, targetMapId: 'ashenvale', targetX: 5, targetY: 7, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'home_mom',
        name: 'MOM',
        x: 4,
        y: 3,
        dir: 'DOWN',
        sprite: 'NURSE',
        healsParty: true,
        dialogue: [
          'MOM: Welcome home! Rest by the timber hearth and share some warm honey bread.',
        ],
      },
    ],
    props: [
      { id: 'home_plant_l', kind: 'PLANT', x: 1, y: 1 },
      { id: 'home_tv', kind: 'TV', x: 2, y: 1 },
      { id: 'home_plant_r', kind: 'PLANT', x: 8, y: 1 },
      { id: 'home_table_big', kind: 'TABLE_LARGE', x: 6, y: 3 },
      { id: 'home_table_small', kind: 'TABLE_SMALL', x: 1, y: 4 },
      { id: 'home_phone', kind: 'TELEPHONE', x: 1, y: 5 },
      {
        id: 'home_scissors',
        kind: 'SCISSORS',
        x: 8,
        y: 5,
        pickupTool: { flag: 'hasScissors', toolName: 'GARDEN SCISSORS' },
      },
    ],
    encounters: [],
  },

  prof_lab: {
    id: 'prof_lab',
    name: "ROWAN'S STUDIO",
    subtitle: 'Storybook Creature Workshop',
    width: 13,
    height: 12,
    isIndoor: true,
    tiles: [
      '#############',
      '#LLLLLLLLLLL#',
      '#LAAALLLAAAL#',
      '#LLLLLLLLLLL#',
      '#LLLLLLLAAAL#',
      '#LLLLLLLLLLL#',
      '#LLLLLLLLLLL#',
      '#LLLLLLLLLLL#',
      '#LAAALLLAAAL#',
      '#LLLLLLLLLLL#',
      '#LLLLLLLLLLL#',
      '#####EEE#####',
    ],
    warps: [
      { x: 5, y: 11, targetMapId: 'ashenvale', targetX: 16, targetY: 7, targetDir: 'DOWN' },
      { x: 6, y: 11, targetMapId: 'ashenvale', targetX: 16, targetY: 7, targetDir: 'DOWN' },
      { x: 7, y: 11, targetMapId: 'ashenvale', targetX: 16, targetY: 7, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'prof_cedar',
        name: 'PROF. ROWAN',
        x: 6,
        y: 3,
        dir: 'DOWN',
        sprite: 'PROF',
        dialogue: [
          'ROWAN: Ready for a grand adventure? Pick a loyal partner from the orbs on my table!',
          'Explore Greenleaf Cliffs north, shrink down with C (SHRINK), or challenge the Crestwood Manor escape quest east!',
        ],
      },
      {
        id: 'starter_fire',
        name: 'PYROKIT ORB',
        x: 8,
        y: 4,
        dir: 'DOWN',
        sprite: 'STARTER_ORB',
        starterChoice: 'pyrokit',
        requiredFlagAbsent: 'hasStarter',
        dialogue: ['Inside this crimson orb is PYROKIT, the Fire-type partner!'],
      },
      {
        id: 'starter_water',
        name: 'TIDELING ORB',
        x: 9,
        y: 4,
        dir: 'DOWN',
        sprite: 'STARTER_ORB',
        starterChoice: 'tideling',
        requiredFlagAbsent: 'hasStarter',
        dialogue: ['Inside this sky orb is TIDELING, the Water-type partner!'],
      },
      {
        id: 'starter_grass',
        name: 'MOSSLET ORB',
        x: 10,
        y: 4,
        dir: 'DOWN',
        sprite: 'STARTER_ORB',
        starterChoice: 'mosslet',
        requiredFlagAbsent: 'hasStarter',
        dialogue: ['Inside this emerald orb is MOSSLET, the Grass-type partner!'],
      },
      {
        id: 'rival_kai',
        name: 'RIVAL KAI',
        x: 3,
        y: 6,
        dir: 'RIGHT',
        sprite: 'RIVAL',
        dialogue: [
          'KAI: Before heading up Greenleaf Cliffs or tackling Crestwood Manor, let’s test our team!',
        ],
        trainer: {
          title: 'RIVAL',
          sightRange: 0,
          rewardGold: 450,
          party: [{ speciesId: 'scurry', level: 5 }],
          defeatDialogue: ['KAI: Great match! I’m checking out the Manor riddles east of town next!'],
          afterDialogue: ['KAI: Giant grass blades and haunted manor libraries—what an adventure!'],
        },
      },
    ],
    props: [
      { id: 'lab_plant_1', kind: 'PLANT', x: 1, y: 1 },
      { id: 'lab_plant_2', kind: 'PLANT', x: 11, y: 1 },
      { id: 'lab_phone', kind: 'TELEPHONE', x: 1, y: 10 },
      { id: 'lab_tv', kind: 'TV', x: 11, y: 10 },
    ],
    encounters: [],
  },

  ember_trail: {
    id: 'ember_trail',
    name: 'GREENLEAF CLIFFS',
    subtitle: 'Layered Cliffs & Chunky Woods',
    width: 22,
    height: 26,
    isIndoor: false,
    tiles: [
      'OOOOOOOOOO::OOOOOOOOOO',
      'O,,,,..*..::..*..,,,,O',
      'O,,,,..---::---..,,,,O',
      'T.........::.........T',
      'T..OOOOO..::..OOOOO..T',
      'T..,,,,...::...,,,,..T',
      'T..,,,,.*.::.*.,,,,..T',
      'T..,,,,...::...,,,,..T',
      'O---......::......---O',
      'T......*..::..*......T',
      'T...~~K...::.........T',
      'T..,,,::..::..::,,,..T',
      'T..,,,::..**..::,,,..T',
      'T..,,,::......::,,,..T',
      'O-----::------::-----O',
      'T.....::......::.....T',
      'T..S..::::::::::.....T',
      'T.........::....,,,,.T',
      'T..,,,,...::....,,,,.T',
      'T..,,,,.*.::....,,,,.T',
      'T..,,,,...::.........T',
      'O---------::---------O',
      'T....*....::....*....T',
      'T..,,,,...::...,,,,..T',
      'T..,,,,...::...,,,,..T',
      'TTTTTTTTTT::TTTTTTTTTT',
    ],
    warps: [
      { x: 10, y: 25, targetMapId: 'ashenvale', targetX: 10, targetY: 1, targetDir: 'DOWN' },
      { x: 11, y: 25, targetMapId: 'ashenvale', targetX: 11, targetY: 1, targetDir: 'DOWN' },
      { x: 10, y: 0, targetMapId: 'cinderbrook', targetX: 10, targetY: 16, targetDir: 'UP' },
      { x: 11, y: 0, targetMapId: 'cinderbrook', targetX: 11, targetY: 16, targetDir: 'UP' },
    ],
    npcs: [
      {
        id: 'route_trainer_leo',
        name: 'SCOUT LEO',
        x: 8,
        y: 16,
        dir: 'RIGHT',
        sprite: 'BOY',
        dialogue: ['SCOUT LEO: Ready for a spirited duel along Greenleaf Cliffs?'],
        trainer: {
          title: 'SCOUT',
          sightRange: 3,
          rewardGold: 280,
          party: [
            { speciesId: 'scurry', level: 4 },
            { speciesId: 'galewing', level: 5 },
          ],
          defeatDialogue: ['LEO: Awesome battle! Those cliff ledges make shortcuts super breezy.'],
          afterDialogue: ['LEO: Try the Shrink Stump beside that woodland puddle up north!'],
        },
      },
      {
        id: 'route_trainer_maya',
        name: 'RANGER MAYA',
        x: 13,
        y: 7,
        dir: 'LEFT',
        sprite: 'GIRL',
        dialogue: ['MAYA: My Sparkit loves hopping down the sunlit cliffs! Let’s battle!'],
        trainer: {
          title: 'RANGER',
          sightRange: 3,
          rewardGold: 360,
          party: [
            { speciesId: 'buzztail', level: 5 },
            { speciesId: 'sparkit', level: 6 },
          ],
          defeatDialogue: ['MAYA: What a bright strategy! Brookhaven is just beyond the ridge.'],
          afterDialogue: ['MAYA: Have you explored Crestwood Manor east of Timberbrook yet?'],
        },
      },
      {
        id: 'route_item_potion',
        name: 'ITEM ORB',
        x: 3,
        y: 15,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'potion', quantity: 2 },
        dialogue: ['Found 2 POTIONs tucked beside a mossy oak tree!'],
      },
      {
        id: 'route_item_orbs',
        name: 'ITEM ORB',
        x: 18,
        y: 3,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'ember_orb', quantity: 3 },
        dialogue: ['Found 3 CAPTURE ORBs resting on the cliff top!'],
      },
    ],
    encounters: [
      { speciesId: 'scurry', minLevel: 2, maxLevel: 4, weight: 28 },
      { speciesId: 'galewing', minLevel: 2, maxLevel: 4, weight: 26 },
      { speciesId: 'buzztail', minLevel: 3, maxLevel: 5, weight: 22 },
      { speciesId: 'sparkit', minLevel: 4, maxLevel: 6, weight: 16 },
      { speciesId: 'mosslet', minLevel: 4, maxLevel: 5, weight: 8 },
    ],
  },

  cinderbrook: {
    id: 'cinderbrook',
    name: 'BROOKHAVEN',
    subtitle: 'Timber Inn, Puddle Pier & Cliff Grotto',
    width: 22,
    height: 18,
    isIndoor: false,
    tiles: [
      'OOOOOOOOOOOOOOOOOOOOOO',
      'O..*...OXOOOXO....*..O',
      'T..RRQRROOOOOO.OOOOO.T',
      'T..RRRRROOOOOO.OOOOO.T',
      'T..#####OOOOOO.OXXXO.T',
      'T..#####OOOOOO.OOOOO.T',
      'T..##D##::::::::D:::.T',
      'T....:..........W....T',
      'T.S..WWWWWWWWWWWW..S.T',
      'T.........WW.........T',
      'T..~~~~...WW.........T',
      'T..~~~~~..WW.....,,,.T',
      'T..~~~~~..WW.....,,,.T',
      'T..~~~~..KWW.........T',
      'T.........WW....*....T',
      'T....**...WW.........T',
      'T.........WW.........T',
      'TTTTTTTTTTWWTTTTTTTTTT',
    ],
    warps: [
      { x: 10, y: 17, targetMapId: 'ember_trail', targetX: 10, targetY: 1, targetDir: 'DOWN' },
      { x: 11, y: 17, targetMapId: 'ember_trail', targetX: 11, targetY: 1, targetDir: 'DOWN' },
      { x: 5, y: 6, targetMapId: 'heal_center', targetX: 5, targetY: 8, targetDir: 'UP' },
      { x: 16, y: 6, targetMapId: 'blaze_gym', targetX: 6, targetY: 12, targetDir: 'UP' },
    ],
    npcs: [
      {
        id: 'city_guide',
        name: 'GUIDE',
        x: 9,
        y: 8,
        dir: 'DOWN',
        sprite: 'BOY',
        dialogue: [
          'GUIDE: Welcome to BROOKHAVEN! Heal & shop inside our Timber Inn on the left, or challenge Sunstone Grotto on the right!',
          'Step on the Shrink Stump by the pond down south to visit giant PUDDLE LAKE!',
        ],
      },
      {
        id: 'city_trainer',
        name: 'ACE VERA',
        x: 15,
        y: 10,
        dir: 'LEFT',
        sprite: 'GIRL',
        dialogue: [
          'VERA: Have you seen how huge a simple puddle looks when you shrink to thumb size?',
          'Wild Tideling & Pebbleon live along this sunny clover patch too!',
        ],
      },
      {
        id: 'city_ultra_orb',
        name: 'ITEM ORB',
        x: 3,
        y: 15,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'great_orb', quantity: 2 },
        dialogue: ['Found 2 ULTRA ORBs beside the brook!'],
      },
      {
        id: 'city_pond_watcher',
        name: 'ANGLER SAM',
        x: 5,
        y: 9,
        dir: 'DOWN',
        sprite: 'BOY',
        emote: 'WORRY',
        dialogue: [
          'SAM: A giant CRESTFIN popped up in our town pond and splashed my fishing hat away!',
        ],
      },
      {
        id: 'city_pond_crestfin',
        name: 'POND CRESTFIN',
        x: 5,
        y: 11,
        dir: 'DOWN',
        sprite: 'CRITTER',
        critter: { speciesId: 'crestfin', behavior: 'SWIM' },
        emote: '?',
        dialogue: ['CRESTFIN: *splash!* Looks back up at the angler with a puzzled splash!'],
      },
    ],
    props: [
      {
        id: 'city_car_red',
        kind: 'CAR_RED',
        x: 13,
        y: 14,
        dialogue: ['HONK-HONK! A bright red touring car parked near Brookhaven Pier.'],
      },
      { id: 'city_plant_1', kind: 'PLANT', x: 4, y: 7 },
      { id: 'city_plant_2', kind: 'PLANT', x: 6, y: 7 },
      { id: 'city_phone', kind: 'TELEPHONE', x: 19, y: 7 },
    ],
    encounters: [
      { speciesId: 'tideling', minLevel: 4, maxLevel: 6, weight: 32 },
      { speciesId: 'galewing', minLevel: 5, maxLevel: 6, weight: 30 },
      { speciesId: 'sparkit', minLevel: 5, maxLevel: 7, weight: 22 },
      { speciesId: 'pebbleon', minLevel: 5, maxLevel: 7, weight: 16 },
    ],
  },

  heal_center: {
    id: 'heal_center',
    name: 'TIMBER INN & MART',
    subtitle: 'Rest, Healing & Provisions',
    width: 12,
    height: 10,
    isIndoor: true,
    tiles: [
      '############',
      '#CCCHHHCCCC#',
      '#CCCCCCCCCC#',
      '#CCCCCCCCCC#',
      '#CCCCCCCMMM#',
      '#CCCCCCCCCC#',
      '#CCCCCCCCCC#',
      '#CCCCCCCCCC#',
      '#CCCCCCCCCC#',
      '#####EE#####',
    ],
    warps: [
      { x: 5, y: 9, targetMapId: 'cinderbrook', targetX: 5, targetY: 7, targetDir: 'DOWN' },
      { x: 6, y: 9, targetMapId: 'cinderbrook', targetX: 5, targetY: 7, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'nurse_aria',
        name: 'NURSE ARIA',
        x: 5,
        y: 2,
        dir: 'DOWN',
        sprite: 'NURSE',
        healsParty: true,
        dialogue: ['ARIA: Welcome to Timber Inn! Let me restore your team to full strength!'],
      },
      {
        id: 'mart_clerk',
        name: 'CLERK',
        x: 9,
        y: 5,
        dir: 'DOWN',
        sprite: 'CLERK',
        opensMart: true,
        dialogue: ['CLERK: Stock up on Capture Orbs & Potions for your big and tiny journeys!'],
      },
    ],
    props: [
      { id: 'inn_plant_1', kind: 'PLANT', x: 1, y: 1 },
      { id: 'inn_tv', kind: 'TV', x: 2, y: 1 },
      { id: 'inn_plant_2', kind: 'PLANT', x: 10, y: 1 },
      { id: 'inn_phone', kind: 'TELEPHONE', x: 1, y: 7 },
    ],
    encounters: [],
  },

  blaze_gym: {
    id: 'blaze_gym',
    name: 'SUNSTONE GROTTO',
    subtitle: 'Layered Cliff Sanctuary',
    width: 13,
    height: 14,
    isIndoor: true,
    tiles: [
      'OOOOOOOOOOOOO',
      'O^^X^^^^^X^^O',
      'OX^^^^^^^^^XO',
      'O^^^^^^^^^^^O',
      'O^X^^^^^^^X^O',
      'O^OO^^^^^OO^O',
      'O^,,^^^^^,,^O',
      'O^,,^^^^^,,^O',
      'O^^^^^^^^^^^O',
      'O^OO^^^^^OO^O',
      'O^X^^^^^^^X^O',
      'O^V^^^^^^^V^O',
      'O^^^^^^^^^^^O',
      'OOOOOEEEOOOOO',
    ],
    warps: [
      { x: 5, y: 13, targetMapId: 'cinderbrook', targetX: 16, targetY: 7, targetDir: 'DOWN' },
      { x: 6, y: 13, targetMapId: 'cinderbrook', targetX: 16, targetY: 7, targetDir: 'DOWN' },
      { x: 7, y: 13, targetMapId: 'cinderbrook', targetX: 16, targetY: 7, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'gym_trainer_cole',
        name: 'WARDEN COLE',
        x: 4,
        y: 8,
        dir: 'RIGHT',
        sprite: 'BOY',
        dialogue: ['COLE: Sunstone Grotto tests both courage and spirit! Ready?'],
        trainer: {
          title: 'WARDEN',
          sightRange: 3,
          rewardGold: 520,
          party: [
            { speciesId: 'pyrokit', level: 7 },
            { speciesId: 'pebbleon', level: 7 },
          ],
          defeatDialogue: ['COLE: Brilliant! Leader Ignis awaits on the sunlit dais!'],
          afterDialogue: ['COLE: May your adventures big and small shine bright!'],
        },
      },
      {
        id: 'gym_leader_ignis',
        name: 'LEADER IGNIS',
        x: 6,
        y: 3,
        dir: 'DOWN',
        sprite: 'GYM_LEADER',
        dialogue: ['IGNIS: Welcome to SUNSTONE GROTTO! Show me the bond you and your tiny companions share!'],
        trainer: {
          title: 'SHRINE KEEPER',
          sightRange: 0,
          rewardGold: 1500,
          isGymLeader: true,
          badgeName: 'SUNSTONE BADGE',
          party: [
            { speciesId: 'pyrokit', level: 8 },
            { speciesId: 'cinderfox', level: 10 },
          ],
          defeatDialogue: ['IGNIS: Splendid! Take the SUNSTONE BADGE as proof of your storybook mastery!'],
          afterDialogue: ['IGNIS: Try Crestwood Manor east of Timberbrook if you love classic puzzle mansions!'],
        },
      },
    ],
    encounters: [
      { speciesId: 'pebbleon', minLevel: 6, maxLevel: 8, weight: 35 },
      { speciesId: 'sparkit', minLevel: 6, maxLevel: 8, weight: 35 },
      { speciesId: 'buzztail', minLevel: 6, maxLevel: 8, weight: 20 },
      { speciesId: 'cinderfox', minLevel: 7, maxLevel: 8, weight: 10 },
    ],
  },

  // ==== THUMB-SIZE GIANT WORLD MAPS ====
  giant_meadow: {
    id: 'giant_meadow',
    name: 'GRASSBLADE FOREST',
    subtitle: 'Thumb-Size World · Giant Grass & Mushrooms',
    width: 24,
    height: 20,
    isIndoor: false,
    isGiantWorld: true,
    tiles: [
      'gggggggggggggggggggggggg',
      'gjjj..f..jggggj..f...jjg',
      'gj..mmmmm.jggj..mmmmm.jg',
      'gj..mmmmm.jggj..mmmmm.jg',
      'gj..nnnnn.j..j..nnnnn.jg',
      'gj..nndnn.j..j..nndnn.jg',
      'gjjj..:..jj..jj...:..jjg',
      'gS....:::::::::::::...jg',
      'gj..p.::..f..f..::.p..jg',
      'gj,,,,::........::,,,,jg',
      'gj,,,,::..pppp..::,,,,::',
      'gj,,,,::........::,,,,::',
      'gjj...::..,,,,..::...jjg',
      'ggg...::..,,,,..::..gggg',
      'ggj...::::::::::::...jgg',
      'gj..f.....jKj.....f...jg',
      'gj...uu...jjj...uu....jg',
      'gj..uuu..p...p..uuu...jg',
      'gjjj......f.f.......jjjg',
      'gggggggggggggggggggggggg',
    ],
    warps: [
      { x: 6, y: 5, targetMapId: 'mushroom_inside', targetX: 5, targetY: 8, targetDir: 'UP' },
      { x: 18, y: 5, targetMapId: 'mushroom_inside', targetX: 5, targetY: 8, targetDir: 'UP' },
      { x: 23, y: 10, targetMapId: 'puddle_lake', targetX: 1, targetY: 10, targetDir: 'RIGHT' },
      { x: 23, y: 11, targetMapId: 'puddle_lake', targetX: 1, targetY: 11, targetDir: 'RIGHT' },
    ],
    npcs: [
      {
        id: 'tiny_elder_bramble',
        name: 'PIPPU',
        x: 9,
        y: 14,
        dir: 'UP',
        sprite: 'TINY_SPRITE',
        dialogue: [
          'PIPPU: Welcome to the Thumb-Size world! Around here, blades of grass form an endless emerald forest!',
          'Those giant red mushrooms are our cozy homes—step right inside, or head east to cross PUDDLE LAKE!',
        ],
      },
      {
        id: 'tiny_scout_clover',
        name: 'MOSSY',
        x: 15,
        y: 8,
        dir: 'LEFT',
        sprite: 'TINY_SPRITE',
        dialogue: [
          'MOSSY: Even a tiny pebble looks like a mountain boulder when you are the size of a thumb!',
          'Press C (SHRINK) or step on that Shrink Stump whenever you want to grow tall again!',
        ],
      },
      {
        id: 'giant_item_honey',
        name: 'DEW ORB',
        x: 3,
        y: 17,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'super_potion', quantity: 2 },
        dialogue: ['Found 2 SUPER POTIONs beside a colossal grass root!'],
      },
    ],
    encounters: [
      { speciesId: 'buzztail', minLevel: 4, maxLevel: 6, weight: 32 },
      { speciesId: 'mosslet', minLevel: 4, maxLevel: 6, weight: 28 },
      { speciesId: 'scurry', minLevel: 4, maxLevel: 6, weight: 22 },
      { speciesId: 'sparkit', minLevel: 5, maxLevel: 7, weight: 18 },
    ],
  },

  puddle_lake: {
    id: 'puddle_lake',
    name: 'PUDDLE LAKE',
    subtitle: 'Thumb-Size World · Lilypad Crossing',
    width: 24,
    height: 20,
    isIndoor: false,
    isGiantWorld: true,
    tiles: [
      'gggggggggggggggggggggggg',
      'gj..mmmmm..jj..f.....jjg',
      'gj..mmmmm..jj....pp...jg',
      'gj..nnnnn..jj..uuuuu..jg',
      'gj..nndnn..jj.uuuuuuu.jg',
      'gj....:....jKuuuuuuuuujg',
      'gj..:::::uuuuuuuuuuuuujg',
      'gj..j..::uuullluuuuuuujg',
      'gj..j..WWlllWWlllWWuuujg',
      'gj..j..uuuuullluuWWuuujg',
      '::..j..llluullluuWWllljg',
      '::..j..llluuuuuuuWWllljg',
      'gj..j..WWWWWWWWWWWWuuujg',
      'gj..j..uuuuullluuuuuuujg',
      'gj..p..uuuullluuuuup..jg',
      'gj,,,,,uuuullluuuu,,,,jg',
      'gj,,,,,::..lll..::,,,,jg',
      'gjj....:::::::::::...jjg',
      'gjjj..f.....p.....f..jjg',
      'gggggggggggggggggggggggg',
    ],
    warps: [
      { x: 0, y: 10, targetMapId: 'giant_meadow', targetX: 22, targetY: 10, targetDir: 'LEFT' },
      { x: 0, y: 11, targetMapId: 'giant_meadow', targetX: 22, targetY: 11, targetDir: 'LEFT' },
      { x: 6, y: 4, targetMapId: 'mushroom_inside', targetX: 5, targetY: 8, targetDir: 'UP' },
    ],
    npcs: [
      {
        id: 'puddle_skipper',
        name: 'SKIPPER',
        x: 10,
        y: 17,
        dir: 'UP',
        sprite: 'TINY_SPRITE',
        dialogue: [
          'SKIPPER: To big folk, this whole ocean was just a puddle after rain!',
          'Hop across the green lilypads and lashed twig bridges to reach the far shore!',
        ],
      },
      {
        id: 'puddle_orb',
        name: 'DEW ORB',
        x: 20,
        y: 17,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'great_orb', quantity: 3 },
        dialogue: ['Found 3 ULTRA ORBs sparkling beside Puddle Lake!'],
      },
    ],
    encounters: [
      { speciesId: 'tideling', minLevel: 5, maxLevel: 7, weight: 38 },
      { speciesId: 'galewing', minLevel: 5, maxLevel: 7, weight: 26 },
      { speciesId: 'buzztail', minLevel: 5, maxLevel: 7, weight: 20 },
      { speciesId: 'pebbleon', minLevel: 5, maxLevel: 7, weight: 16 },
    ],
  },

  mushroom_inside: {
    id: 'mushroom_inside',
    name: 'TOADSTOOL INN',
    subtitle: 'Cozy Hollow Mushroom House',
    width: 12,
    height: 10,
    isIndoor: true,
    isGiantWorld: true,
    tiles: [
      '############',
      '#rrrHHHrrrr#',
      '#rrrrrrrrrr#',
      '#rrrrrrrrrr#',
      '#rrrrrrrMMM#',
      '#rrrrrrrrrr#',
      '#rrrrrrrrrr#',
      '#rrrrrrrrrr#',
      '#rrrrrrrrrr#',
      '#####EE#####',
    ],
    warps: [
      { x: 5, y: 9, targetMapId: 'giant_meadow', targetX: 6, targetY: 6, targetDir: 'DOWN' },
      { x: 6, y: 9, targetMapId: 'giant_meadow', targetX: 6, targetY: 6, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'mushroom_host',
        name: 'ELDER SPORE',
        x: 5,
        y: 2,
        dir: 'DOWN',
        sprite: 'TINY_SPRITE',
        healsParty: true,
        dialogue: [
          'ELDER SPORE: Welcome inside our cozy mushroom cap! Warm dewdrop tea will heal all your partners!',
        ],
      },
      {
        id: 'mushroom_trader',
        name: 'ACORN TRADER',
        x: 9,
        y: 5,
        dir: 'DOWN',
        sprite: 'TINY_SPRITE',
        opensMart: true,
        dialogue: ['TRADER: Care for tiny supplies crafted from morning dew and acorns?'],
      },
    ],
    props: [
      { id: 'mush_plant_1', kind: 'PLANT', x: 1, y: 1 },
      { id: 'mush_plant_2', kind: 'PLANT', x: 10, y: 1 },
      { id: 'mush_table_1', kind: 'TABLE_SMALL', x: 1, y: 4 },
      { id: 'mush_table_2', kind: 'TABLE_SMALL', x: 1, y: 6 },
      { id: 'mush_phone', kind: 'TELEPHONE', x: 2, y: 8 },
      { id: 'mush_plant_3', kind: 'PLANT', x: 10, y: 8 },
    ],
    encounters: [],
  },

  // ==== CRESTWOOD MANOR (RESIDENT EVIL STYLE MULTI-FLOOR ESCAPE MANSION) ====
  manor_grounds: {
    id: 'manor_grounds',
    name: 'CRESTWOOD GROUNDS',
    subtitle: 'Estate Gate · Escape Quest Begins Inside',
    width: 22,
    height: 18,
    isIndoor: false,
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTT', // 0
      'Th..zzzzzzzzzzzzzz..hT', // 1 imposing manor slate roof
      'Th..zzzzzzzzzzzzzz..hT', // 2
      'Th..wwwwwwwwwwwwww..hT', // 3 stone manor walls
      'Th..wwtwwwDDwwwtDw..hT', // 4 grand oak doors (10..11,4) + East Archive Pavilion Arch (16,4)!
      'T...h....::::....h...T', // 5
      'T..**....::::....**..T', // 6
      'T..hh....::::....hh..T', // 7
      'T........::::........T', // 8
      'T.i..hh..::::..hh..i.T', // 9 iron gates & clipped hedges
      '::::.....::::........T', // 10 west exit -> Timberbrook!
      '::::..S..::::....o...T', // 11 stone fountain & caretaker sign
      'T........::::........T', // 12
      'T..hh....::::....hh..T', // 13
      'T..**............**..T', // 14
      'T.......h....h.......T', // 15
      'T....................T', // 16
      'TTTTTTTTTTTTTTTTTTTTTT', // 17
    ],
    warps: [
      { x: 0, y: 10, targetMapId: 'ashenvale', targetX: 20, targetY: 8, targetDir: 'LEFT' },
      { x: 0, y: 11, targetMapId: 'ashenvale', targetX: 20, targetY: 9, targetDir: 'LEFT' },
      { x: 10, y: 4, targetMapId: 'manor_1f', targetX: 12, targetY: 16, targetDir: 'UP' },
      { x: 11, y: 4, targetMapId: 'manor_1f', targetX: 12, targetY: 16, targetDir: 'UP' },
      { x: 16, y: 4, targetMapId: 'hall_nexus', targetX: 21, targetY: 8, targetDir: 'LEFT' },
    ],
    npcs: [
      {
        id: 'manor_caretaker',
        name: 'GROUNDSKEEPER',
        x: 8,
        y: 9,
        dir: 'DOWN',
        sprite: 'PROF',
        dialogue: [
          'GROUNDSKEEPER: Careful! The heavy oak doors of CRESTWOOD MANOR lock behind anyone who enters!',
          'You will have to explore 1F, 2F, the Moonlit Hedge Garden, and the Stone Cellar to gather 4 Crest Keys and solve riddles to escape!',
        ],
      },
      {
        id: 'manor_archive_guide',
        name: 'ARCHIVIST',
        x: 15,
        y: 6,
        dir: 'DOWN',
        sprite: 'GIRL',
        dialogue: [
          'ARCHIVIST: That East Terrace Arch leads straight into the 6-WING ARCHIVE HALL!',
          'Test your wits across Horror, Lockdown, Crystal Slide, Night Patrol, Rhythm Obelisk, and Mirror Shift wings!',
        ],
      },
      {
        id: 'manor_grounds_secret_orb',
        name: 'MANOR CACHE',
        x: 1,
        y: 16,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'great_orb', quantity: 2 },
        dialogue: ['Found 2 ULTRA ORBs hidden behind the thorny manor corner!'],
      },
    ],
    props: [
      {
        id: 'manor_car_red',
        kind: 'CAR_RED',
        x: 14,
        y: 12,
        itemReward: {
          itemId: 'super_potion',
          quantity: 1,
          flag: 'manor_car_loot',
          message: 'HONK-HONK! Checked the Lord’s Crimson Touring Car trunk and found a SUPER POTION!',
        },
      },
      { id: 'manor_thorn_1', kind: 'THORN_BUSH', x: 1, y: 15 },
      { id: 'manor_thorn_2', kind: 'THORN_BUSH', x: 2, y: 16 },
    ],
    encounters: [],
  },

  manor_1f: {
    id: 'manor_1f',
    name: 'MANOR 1F · FOYER',
    subtitle: 'Grand Hall · Library · Dining & Conservatory',
    width: 25,
    height: 20,
    isIndoor: true,
    tiles: [
      'wwwwwwwwwwwwwwwDwwwwwwwww', // 0 (15,0) Archive Wing Archway -> hall_nexus!
      'wwbbwyyyyyyt[tyyyyyywbbww', // 1 (12,1) grand staircase UP -> 2F!
      'wwywywyyyyycccyyyyywywbbw', // 2
      'wwy]ywyyyyycccyyyyywywybw', // 3 (3,3) Cellar Stairs DOWN!
      'wwyyywyyyyycccyyyyywywyyw', // 4
      'wwyyywyyyyycccyyyyywywAAw', // 5 NE Library desks & riddle pedestal
      'wwyyywyyyyycccyyyyywywyyw', // 6
      'wwyyywyyyyycccyyyyywybyyw', // 7
      'wwyyywyyyyycccyyyyywyyyyw', // 8
      'wwwwywwwwwwcccwwwwwwywwww', // 9 (4,9) Cellar Pantry door (locked!)
      'wyyyyyyyyyycccyyyyyyyyyyw', // 10 East/West open main corridor!
      'wyyyyyyyyyycccyyyyyyyyyyw', // 11
      'wwwwywwwwwwcccwwwwwwywwww', // 12
      'wyyyyyywyyycccyyywyyyyyyw', // 13 SW Dining Hall; SE Conservatory
      'wyyyyyywyyycccyyywyyyyyyy', // 14 (24,14) Garden Door -> manor_garden!
      'wyyyyyywyyycccyyywyyooyyy', // 15
      'wyyyyyywyyycccyyywyyyyyyw', // 16 foyer spawn (12,16)
      'wyyyyyywyyycccyyywyyyyyyw', // 17
      'wwwwwwwwwwwwcwwwwwwwwwwww', // 18 (12,18) Master Exit Lock!
      'wwwwwwwwwwwwEwwwwwwwwwwww', // 19 (12,19) Front Exit -> manor_grounds
    ],
    warps: [
      { x: 12, y: 1, targetMapId: 'manor_2f', targetX: 12, targetY: 14, targetDir: 'UP' },
      { x: 15, y: 0, targetMapId: 'hall_nexus', targetX: 11, targetY: 12, targetDir: 'UP' },
      { x: 3, y: 3, targetMapId: 'manor_cellar', targetX: 3, targetY: 4, targetDir: 'DOWN' },
      { x: 24, y: 14, targetMapId: 'manor_garden', targetX: 1, targetY: 9, targetDir: 'RIGHT' },
      { x: 24, y: 15, targetMapId: 'manor_garden', targetX: 1, targetY: 9, targetDir: 'RIGHT' },
      { x: 12, y: 19, targetMapId: 'manor_grounds', targetX: 10, targetY: 6, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'door_master_exit',
        name: 'FRONT CREST LOCK',
        x: 12,
        y: 18,
        dir: 'UP',
        sprite: 'LOCKED_DOOR',
        requiredFlagAbsent: 'door_master_exit_open',
        lockedDoor: {
          requiredKeyId: 'key_master',
          doorName: 'FRONT OAK DOORS',
          lockedMessage: 'The heavy oak front doors are bolted by a Sunburst Crest! Find the MASTER CREST KEY to escape!',
          unlockFlag: 'door_master_exit_open',
        },
        dialogue: ['The heavy oak front doors are locked!'],
      },
      {
        id: 'door_garden',
        name: 'CONSERVATORY DOOR',
        x: 23,
        y: 14,
        dir: 'LEFT',
        sprite: 'LOCKED_DOOR',
        requiredFlagAbsent: 'door_garden_open',
        lockedDoor: {
          requiredKeyId: 'key_garden',
          doorName: 'CONSERVATORY GATE',
          lockedMessage: 'Locked! An emerald leaf keyhole is carved here. Requires the GARDEN KEY.',
          unlockFlag: 'door_garden_open',
        },
        dialogue: ['Locked! Requires the GARDEN KEY.'],
      },
      {
        id: 'door_garden_b',
        name: 'CONSERVATORY DOOR',
        x: 23,
        y: 15,
        dir: 'LEFT',
        sprite: 'LOCKED_DOOR',
        requiredFlagAbsent: 'door_garden_open',
        lockedDoor: {
          requiredKeyId: 'key_garden',
          doorName: 'CONSERVATORY GATE',
          lockedMessage: 'Locked! An emerald leaf keyhole is carved here. Requires the GARDEN KEY.',
          unlockFlag: 'door_garden_open',
        },
        dialogue: ['Locked! Requires the GARDEN KEY.'],
      },
      {
        id: 'door_cellar',
        name: 'PANTRY IRON DOOR',
        x: 4,
        y: 9,
        dir: 'DOWN',
        sprite: 'LOCKED_DOOR',
        requiredFlagAbsent: 'door_cellar_open',
        lockedDoor: {
          requiredKeyId: 'key_cellar',
          doorName: 'CELLAR STAIR DOOR',
          lockedMessage: 'Sealed with a cold iron lock! Requires the CELLAR KEY from upstairs (2F).',
          unlockFlag: 'door_cellar_open',
        },
        dialogue: ['Locked! Requires the CELLAR KEY.'],
      },
      {
        id: 'manor_1f_foyer_plaque',
        name: 'FOYER PLAQUE',
        x: 11,
        y: 14,
        dir: 'DOWN',
        sprite: 'SIGN',
        dialogue: [
          'PLAQUE: "Seek the four Crest Keys: Garden, Brass, Cellar, and Master."',
          'Start in the East Library (up the right hall) to solve the Scholar’s Riddle!',
        ],
      },
      {
        id: 'manor_1f_ledger',
        name: 'ESTATE LEDGER',
        x: 23,
        y: 8,
        dir: 'LEFT',
        sprite: 'SIGN',
        dialogue: [
          'LEDGER NOTE: "The Garden Fountain dial responds to three numbers: Red Roses (4), Pool Lilies (2), and Stone Owls (3)."',
          'Also, search the Dining Hall southwest for helpful supplies!',
        ],
      },
      {
        id: 'manor_riddle_library',
        name: 'SCHOLAR PEDESTAL',
        x: 22,
        y: 6,
        dir: 'LEFT',
        sprite: 'GYM_STATUE',
        riddle: {
          prompt: 'I have cities, but no houses; forests, but no trees; water, but no fish. What am I?',
          options: ['A MIRAGE', 'A MAP', 'A PAINTING'],
          correctIndex: 1,
          wrongText: 'A faint click echoes... No, that is not the answer!',
          successText: 'Correct! A secret drawer snaps open—you found the GARDEN KEY!',
          rewardKey: { keyId: 'key_garden', keyName: 'GARDEN KEY' },
          setsFlag: 'solved_library_riddle',
        },
        dialogue: ['The brass plaque gleams softly.'],
      },
      {
        id: 'manor_1f_dining_orb',
        name: 'DINING SUPPLIES',
        x: 2,
        y: 14,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'super_potion', quantity: 2 },
        dialogue: ['Found 2 SUPER POTIONs on the grand banquet tray!'],
      },
    ],
    props: [
      { id: 'manor_1f_table_big', kind: 'TABLE_LARGE', x: 4, y: 14 },
      { id: 'manor_1f_table_sm', kind: 'TABLE_SMALL', x: 1, y: 16 },
      { id: 'manor_1f_plant_1', kind: 'PLANT', x: 1, y: 13 },
      { id: 'manor_1f_plant_2', kind: 'PLANT', x: 6, y: 13 },
      { id: 'manor_1f_plant_3', kind: 'PLANT', x: 10, y: 2 },
      { id: 'manor_1f_plant_4', kind: 'PLANT', x: 14, y: 2 },
      { id: 'manor_1f_phone', kind: 'TELEPHONE', x: 14, y: 16 },
      { id: 'manor_1f_tv', kind: 'TV', x: 20, y: 16 },
    ],
    encounters: [],
  },

  manor_garden: {
    id: 'manor_garden',
    name: 'MOONLIT HEDGE GARDEN',
    subtitle: 'Hedge Maze · Fountain Dial & Greenhouse',
    width: 22,
    height: 18,
    isIndoor: false,
    tiles: [
      'hhhhhhhhhhhhhhhhhhhhhh', // 0
      'h.+..h..,,,,..h....+.h', // 1 switches at (2,1) & (19,1)!
      'h....h..,,,,..h......h', // 2
      'h.hh.h..hhhh..h..hh..h', // 3
      'h....*........*..hh..h', // 4
      'hhhh.h..oooo..h......h', // 5 stone fountain courtyard (8..11, 5..6)
      'h....h..oooo..h..hh..h', // 6
      'h.hh.h........h..h...h', // 7
      'h.......::::.....hh.hh', // 8 (19,8) greenhouse gate (locked until 3 garden switches!)
      '::..hh..::::..hh.h...h', // 9 west exit (0,9) -> back inside manor_1f!
      '::......::::.....h.*,h', // 10 greenhouse cache at (19,10)!
      'h.hh.h..,,,,..h..h,,,h', // 11
      'h....h..,,,,..h..hhhhh', // 12
      'h.hh.h........h......h', // 13
      'h....*...hh...*..hh+.h', // 14 switch 3 at (19,14)!
      'h.hh.....hh......hh..h', // 15
      'h........,,..........h', // 16
      'hhhhhhhhhhhhhhhhhhhhhh', // 17
    ],
    warps: [
      { x: 0, y: 9, targetMapId: 'manor_1f', targetX: 22, targetY: 14, targetDir: 'LEFT' },
      { x: 0, y: 10, targetMapId: 'manor_1f', targetX: 22, targetY: 15, targetDir: 'LEFT' },
    ],
    npcs: [
      {
        id: 'garden_fountain_dial',
        name: 'FOUNTAIN DIAL',
        x: 10,
        y: 7,
        dir: 'UP',
        sprite: 'GYM_STATUE',
        riddle: {
          prompt: 'Fountain Lock: Set the 3-number Crest Code (Roses · Lilies · Owls):',
          options: ['2 - 4 - 3', '4 - 2 - 3', '3 - 2 - 4'],
          correctIndex: 1,
          wrongText: 'The stone tumblers refuse to budge! (Hint: Read the 1F Library Ledger!)',
          successText: 'Click! The fountain basin opens—you retrieved the BRASS KEY!',
          rewardKey: { keyId: 'key_brass', keyName: 'BRASS KEY' },
          setsFlag: 'solved_fountain_dial',
        },
        dialogue: ['A mechanical dial sits beneath the marble fountain.'],
      },
      {
        id: 'door_greenhouse',
        name: 'GREENHOUSE GATE',
        x: 19,
        y: 8,
        dir: 'DOWN',
        sprite: 'LOCKED_DOOR',
        requiredFlagAbsent: 'door_greenhouse_open',
        lockedDoor: {
          requiredFlag: 'garden_switches_solved',
          doorName: 'GREENHOUSE LOCK',
          lockedMessage: 'Sealed by 3 Hedge Lantern Switches! Step on all 3 glowing floor plates in the maze corners.',
          unlockFlag: 'door_greenhouse_open',
        },
        dialogue: ['Step on all 3 garden switches to unlock!'],
      },
      {
        id: 'garden_greenhouse_orb',
        name: 'GREENHOUSE ORB',
        x: 19,
        y: 10,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'great_orb', quantity: 3 },
        dialogue: ['Found 3 ULTRA ORBs inside the secret Greenhouse!'],
      },
      {
        id: 'garden_hint_sign',
        name: 'GARDEN PLAQUE',
        x: 6,
        y: 9,
        dir: 'DOWN',
        sprite: 'SIGN',
        dialogue: [
          'PLAQUE: 4 Red Roses · 2 Water Lilies · 3 Stone Owls watch over the Fountain Dial.',
          'Three hidden floor switches also unlock the eastern Greenhouse!',
        ],
      },
    ],
    encounters: [
      { speciesId: 'buzztail', minLevel: 5, maxLevel: 7, weight: 32 },
      { speciesId: 'mosslet', minLevel: 5, maxLevel: 7, weight: 28 },
      { speciesId: 'sparkit', minLevel: 5, maxLevel: 7, weight: 22 },
      { speciesId: 'galewing', minLevel: 6, maxLevel: 7, weight: 18 },
    ],
  },

  manor_2f: {
    id: 'manor_2f',
    name: 'MANOR 2F · GALLERY',
    subtitle: 'Upper Landing · Clock Gallery & Master Suite',
    width: 25,
    height: 18,
    isIndoor: true,
    tiles: [
      'wwwwwwwwwwwwwwwwwwwwwwwww', // 0
      'wbbwyytyyyyywyyyyytyywbbw', // 1
      'wyyyyyyyyyyywyyyyyyyyyyyw', // 2
      'wyyAAyyyyyyywyAAyyyyyAAyw', // 3
      'wyyyyyyyyyyywyyyyyyyyyyyw', // 4
      'wyyHyyyyyyyywyyyyyyyyyyyw', // 5 (3,5) Rest Altar heals party inside Manor!
      'wyyyyyyyyyyywyyyyyyyyyyyw', // 6
      'wwwwwwwwyyyywyyyywwwwwwww', // 7
      'wyyyyyyyyyyycccyyyyyyyyyw', // 8 (8,8) Brass Door west; (16,8) open east!
      'wyyyyyyywyyycccyyyyyyyyyw', // 9
      'wwwwwwwwyyyycccyywwwwwwww', // 10
      'wyyyyyyyyyyycccyyyyyyyyyw', // 11
      'wyyAAyyyyyyycccyyyyyyAAyw', // 12
      'wyyyyyyyyyyycccyyyyyyyyyw', // 13
      'wyyyyyyyyyyycccyyyyyyyyyw', // 14 (12,14) arrival from 1F
      'wyyyyyyyyyyy]ccyyyyyyyyyw', // 15 (12,15) STAIRS_DOWN -> manor_1f (12,2)
      'wwwwwwwwwwwwwwwwwwwwwwwww', // 16
      'wwwwwwwwwwwwwwwwwwwwwwwww', // 17
    ],
    warps: [
      { x: 12, y: 15, targetMapId: 'manor_1f', targetX: 12, targetY: 2, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'door_brass',
        name: 'BRASS SUITE DOOR',
        x: 8,
        y: 8,
        dir: 'RIGHT',
        sprite: 'LOCKED_DOOR',
        requiredFlagAbsent: 'door_brass_open',
        lockedDoor: {
          requiredKeyId: 'key_brass',
          doorName: 'MASTER SUITE DOOR',
          lockedMessage: 'Locked with an ornate brass keyhole! Requires the BRASS KEY from the Moonlit Hedge Garden.',
          unlockFlag: 'door_brass_open',
        },
        dialogue: ['Locked! Requires the BRASS KEY.'],
      },
      {
        id: 'manor_2f_clock_riddle',
        name: 'GRANDFATHER CLOCK',
        x: 21,
        y: 5,
        dir: 'LEFT',
        sprite: 'GYM_STATUE',
        riddle: {
          prompt: 'I run all day with no legs, have hands that cannot clap, and a face that tells the hour. What am I?',
          options: ['A SHADOW', 'A CLOCK', 'A COMPASS'],
          correctIndex: 1,
          wrongText: 'The pendulum stops... That is not the right answer!',
          successText: 'BONG! Midnight chimes and the pendulum drops the CELLAR KEY!',
          rewardKey: { keyId: 'key_cellar', keyName: 'CELLAR KEY' },
          setsFlag: 'solved_clock_riddle',
        },
        dialogue: ['An antique grandfather clock ticks mysteriously.'],
      },
      {
        id: 'manor_2f_watchmaker_note',
        name: 'GALLERY PLAQUE',
        x: 19,
        y: 12,
        dir: 'UP',
        sprite: 'SIGN',
        dialogue: [
          'GALLERY NOTE: "Solve the Clock Riddle northeast to open the 1F Pantry Cellar!"',
          'Also, unlock the Brass Suite west with the Garden’s Brass Key for healing & vault secrets!',
        ],
      },
      {
        id: 'manor_2f_heal_fountain',
        name: 'HEALING HEARTH',
        x: 3,
        y: 5,
        dir: 'DOWN',
        sprite: 'NURSE',
        healsParty: true,
        dialogue: [
          'CHAMBER SPIRIT: You braved the brass lock! Let the warm hearth restore all your partners!',
        ],
      },
      {
        id: 'manor_2f_master_journal',
        name: 'LORD’S JOURNAL',
        x: 4,
        y: 12,
        dir: 'DOWN',
        sprite: 'SIGN',
        dialogue: [
          'JOURNAL: "Down in the Stone Cellar, step on the 3 Glowing Floor Runes across the west, south, and east alcoves to unseal the Vault!"',
          'Inside the Vault rests the MASTER CREST KEY needed to unbolt the 1F Front Doors!',
        ],
      },
    ],
    props: [
      { id: 'manor_2f_plant_1', kind: 'PLANT', x: 1, y: 2 },
      { id: 'manor_2f_plant_2', kind: 'PLANT', x: 23, y: 2 },
      { id: 'manor_2f_tv', kind: 'TV', x: 6, y: 2 },
      { id: 'manor_2f_table', kind: 'TABLE_SMALL', x: 1, y: 13 },
    ],
    encounters: [],
  },

  manor_cellar: {
    id: 'manor_cellar',
    name: 'STONE CELLAR & VAULT',
    subtitle: 'B1F · Floor Rune Locks & Master Crest Vault',
    width: 22,
    height: 18,
    isIndoor: true,
    tiles: [
      'wwwwwwwwwwwwwwwwwwwwww', // 0
      'wwt^^^^w^^^^^^w^^^^tww', // 1
      'ww^[^^^w^^^^^^w^^^^^ww', // 2 (3,2) STAIRS_UP -> manor_1f (3,4)
      'ww^^^^^w^^^^^^w^^^^^ww', // 3
      'ww^^^^^w^^^^^^w^^^^^ww', // 4 vault chamber cols 8..13
      'ww^^^^^wwww^wwww^^^^ww', // 5 (11,5) Vault Gate (locked until 3 cellar switches!)
      'ww^^+^^w^^^^^^w^^+^^ww', // 6 West switch (4,6) & East switch (17,6)!
      'ww^^^^^w^^^^^^w^^^^^ww', // 7
      'ww^^p^^^^^^^^^^^p^^^ww', // 8
      'ww^^^^^,,,^^,,,^^^^^ww', // 9 cellar moss encounter patches
      'ww^^^^^,,,^^,,,^^^^^ww', // 10
      'ww^^wwww^^^^^^wwww^^ww', // 11
      'ww^^^^^^^^^^^^^^^^^^ww', // 12
      'ww^^^^p^^^^^^^^p^^^^ww', // 13
      'ww^^^^^^^^+^^^^^^^^^ww', // 14 South switch (10,14)!
      'wwt^^^^^^^^^^^^^^^^tww', // 15
      'wwwwwwwwwwwwwwwwwwwwww', // 16
      'wwwwwwwwwwwwwwwwwwwwww', // 17
    ],
    warps: [
      { x: 3, y: 2, targetMapId: 'manor_1f', targetX: 3, targetY: 4, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'door_vault',
        name: 'CELLAR VAULT GATE',
        x: 11,
        y: 5,
        dir: 'DOWN',
        sprite: 'LOCKED_DOOR',
        requiredFlagAbsent: 'door_vault_open',
        lockedDoor: {
          requiredFlag: 'cellar_switches_solved',
          doorName: 'RUNE VAULT GATE',
          lockedMessage: 'Sealed by 3 Cellar Floor Runes! Step on the West, South, and East glowing rune plates.',
          unlockFlag: 'door_vault_open',
        },
        dialogue: ['Step on all 3 Cellar Runes to open!'],
      },
      {
        id: 'cellar_vault_chest',
        name: 'MASTER CREST CHEST',
        x: 11,
        y: 2,
        dir: 'DOWN',
        sprite: 'GYM_STATUE',
        riddle: {
          prompt: 'FINAL SEAL: The more you take away from me, the bigger I grow. What am I?',
          options: ['A SHADOW', 'A HOLE', 'AN ECHO'],
          correctIndex: 1,
          wrongText: 'The vault crest trembles—try again!',
          successText: 'VICTORY! The Sunburst Vault pops open—you claimed the MASTER CREST KEY! Head back to 1F Front Doors to escape!',
          rewardKey: { keyId: 'key_master', keyName: 'MASTER CREST KEY' },
          setsFlag: 'solved_vault_riddle',
        },
        dialogue: ['The golden Crest Chest awaits its final riddle.'],
      },
      {
        id: 'cellar_orb_potion',
        name: 'CELLAR STASH',
        x: 18,
        y: 14,
        dir: 'DOWN',
        sprite: 'ITEM_ORB',
        itemPickup: { itemId: 'super_potion', quantity: 2 },
        dialogue: ['Found 2 SUPER POTIONs beside an old oak barrel!'],
      },
    ],
    encounters: [
      { speciesId: 'pebbleon', minLevel: 6, maxLevel: 8, weight: 36 },
      { speciesId: 'sparkit', minLevel: 6, maxLevel: 8, weight: 28 },
      { speciesId: 'buzztail', minLevel: 6, maxLevel: 8, weight: 24 },
      { speciesId: 'cinderfox', minLevel: 7, maxLevel: 8, weight: 12 },
    ],
  },

  // ==== ARCHIVE WING · 6 MANSION HALL SLICES (MERGED WORLD) ====
  hall_nexus: {
    id: 'hall_nexus',
    name: 'ARCHIVE NEXUS HALL',
    subtitle: '6 Puzzle Wings · Gauntlet Challenge & Relics',
    width: 23,
    height: 14,
    isIndoor: true,
    tiles: [
      'wwwwwwwwwwwwwwwwwwwwwww', // 0
      'wtDwwDwwDwwbwwDwwDwwDtw', // 1 Doors: (2,1) Horror, (5,1) Escape, (8,1) Zelda, (14,1) Stealth, (17,1) Pattern, (20,1) Mirror
      'wyyyyyyyyyycyyyyyyyyyyw', // 2
      'wyyyyyyyyyycyyyyyyyyyyw', // 3
      'wyybbyyyyyycyyyyyybbyyw', // 4
      'wyyyyyyyyycccyyyyyyyyyw', // 5
      'wyyyyyyyyycccyyyyyyyyyw', // 6
      'wyyyyyyyyycccyyyyyyyyyw', // 7
      'wyyyyyyyyycccyyyyyyyyyD', // 8 (22,8) East Terrace -> manor_grounds (16,5)
      'wyyyyyyyyycccyyyyyyyyyD', // 9 (22,9)
      'wyyyyyyyyyycyyyyyyyyyyw', // 10
      'wyybbyyyyyycyyyyyybbyyw', // 11
      'wyyyyyyyyyycyyyyyyyyyyw', // 12
      'wwwwwwwwwwwEwwwwwwwwwww', // 13 (11,13) South Foyer Arch -> manor_1f (15,1)
    ],
    warps: [
      { x: 2, y: 1, targetMapId: 'hall_horror', targetX: 7, targetY: 8, targetDir: 'UP' },
      { x: 5, y: 1, targetMapId: 'hall_escape', targetX: 7, targetY: 8, targetDir: 'UP' },
      { x: 8, y: 1, targetMapId: 'hall_zelda', targetX: 7, targetY: 8, targetDir: 'UP' },
      { x: 14, y: 1, targetMapId: 'hall_stealth', targetX: 7, targetY: 8, targetDir: 'UP' },
      { x: 17, y: 1, targetMapId: 'hall_pattern', targetX: 7, targetY: 8, targetDir: 'UP' },
      { x: 20, y: 1, targetMapId: 'hall_echo_shift', targetX: 7, targetY: 8, targetDir: 'UP' },
      { x: 22, y: 8, targetMapId: 'manor_grounds', targetX: 16, targetY: 5, targetDir: 'DOWN' },
      { x: 22, y: 9, targetMapId: 'manor_grounds', targetX: 16, targetY: 5, targetDir: 'DOWN' },
      { x: 11, y: 13, targetMapId: 'manor_1f', targetX: 15, targetY: 1, targetDir: 'DOWN' },
    ],
    npcs: [
      {
        id: 'nexus_curator',
        name: 'ARCHIVE CURATOR',
        x: 11,
        y: 4,
        dir: 'DOWN',
        sprite: 'PROF',
        dialogue: [
          'CURATOR: Welcome to the GRAND ARCHIVE NEXUS! Beyond these 6 Wing Doors lie distinct puzzle chambers:',
          'I: Last Recording · II: Lockdown · III: Plates & Crystals · IV: Night Patrol · V: Rhythm Obelisk · VI: Mirror Shift!',
          'Touch the GAUNTLET PEDESTAL south of me to run all 6 wings in sequence, or step through any door at your own pace!',
        ],
      },
      {
        id: 'nexus_gauntlet_altar',
        name: 'GAUNTLET ALTAR',
        x: 11,
        y: 6,
        dir: 'UP',
        sprite: 'GYM_STATUE',
        dialogue: ['The bronze Gauntlet Pedestal hums with Archive energy.'],
      },
      {
        id: 'nexus_heal_spirit',
        name: 'SANCTUARY MAIDEN',
        x: 3,
        y: 7,
        dir: 'RIGHT',
        sprite: 'NURSE',
        healsParty: true,
        dialogue: ['SANCTUARY MAIDEN: Let warm archive candlelight mend your party!'],
      },
      {
        id: 'nexus_quartermaster',
        name: 'ARCHIVE VENDOR',
        x: 19,
        y: 7,
        dir: 'LEFT',
        sprite: 'CLERK',
        opensMart: true,
        dialogue: ['VENDOR: Stock up on Capture Orbs and Potions before entering the Wings!'],
      },
    ],
    props: [
      { id: 'nexus_plant_1', kind: 'PLANT', x: 1, y: 12 },
      { id: 'nexus_plant_2', kind: 'PLANT', x: 21, y: 12 },
      { id: 'nexus_table_1', kind: 'TABLE_SMALL', x: 1, y: 9 },
      { id: 'nexus_table_2', kind: 'TABLE_SMALL', x: 19, y: 9 },
    ],
    encounters: [],
  },

  hall_horror: {
    id: 'hall_horror',
    name: 'WING I · LAST RECORDING',
    subtitle: 'Timber Hearth · Tape Desk & Grandfather Clock',
    width: 15,
    height: 10,
    isIndoor: true,
    tiles: [
      'wwwwwwwDwwwwwww',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wwwwwwwEwwwwwww',
    ],
    warps: [
      { x: 7, y: 0, targetMapId: 'hall_nexus', targetX: 2, targetY: 2, targetDir: 'DOWN' },
      { x: 7, y: 9, targetMapId: 'hall_nexus', targetX: 2, targetY: 2, targetDir: 'DOWN' },
    ],
    npcs: [],
    encounters: [],
  },

  hall_escape: {
    id: 'hall_escape',
    name: 'WING II · LOCKDOWN',
    subtitle: 'UV Phosphor Wall · Crest Code & Power Terminal',
    width: 15,
    height: 10,
    isIndoor: true,
    tiles: [
      'wwwwwwwDwwwwwww',
      'wLLLLLLcLLLLLLw',
      'wLLLLLLcLLLLLLw',
      'wLLLLLLcLLLLLLw',
      'wLLLLLLcLLLLLLw',
      'wLLLLLLcLLLLLLw',
      'wLLLLLLcLLLLLLw',
      'wLLLLLLcLLLLLLw',
      'wLLLLLLcLLLLLLw',
      'wwwwwwwEwwwwwww',
    ],
    warps: [
      { x: 7, y: 0, targetMapId: 'hall_nexus', targetX: 5, targetY: 2, targetDir: 'DOWN' },
      { x: 7, y: 9, targetMapId: 'hall_nexus', targetX: 5, targetY: 2, targetDir: 'DOWN' },
    ],
    npcs: [],
    encounters: [],
  },

  hall_zelda: {
    id: 'hall_zelda',
    name: 'WING III · ICE & CRYSTALS',
    subtitle: 'Guardian Statue · Amber/Azure Polarity & Slide',
    width: 15,
    height: 10,
    isIndoor: true,
    tiles: [
      'wwwwwwwDwwwwwww',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'wwwwwwwEwwwwwww',
    ],
    warps: [
      { x: 7, y: 0, targetMapId: 'hall_nexus', targetX: 8, targetY: 2, targetDir: 'DOWN' },
      { x: 7, y: 9, targetMapId: 'hall_nexus', targetX: 8, targetY: 2, targetDir: 'DOWN' },
    ],
    npcs: [],
    encounters: [],
  },

  hall_stealth: {
    id: 'hall_stealth',
    name: 'WING IV · NIGHT PATROL',
    subtitle: 'Watchman Lantern · Bell Decoy & Silent Breaker',
    width: 15,
    height: 10,
    isIndoor: true,
    tiles: [
      'wwwwwwwDwwwwwww',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wwwwwwwEwwwwwww',
    ],
    warps: [
      { x: 7, y: 0, targetMapId: 'hall_nexus', targetX: 14, targetY: 2, targetDir: 'DOWN' },
      { x: 7, y: 9, targetMapId: 'hall_nexus', targetX: 14, targetY: 2, targetDir: 'DOWN' },
    ],
    npcs: [],
    encounters: [],
  },

  hall_pattern: {
    id: 'hall_pattern',
    name: 'WING V · RHYTHM OBELISK',
    subtitle: 'Singing Obelisk · 2-Stage Harmonic Floor Plates',
    width: 15,
    height: 10,
    isIndoor: true,
    tiles: [
      'wwwwwwwDwwwwwww',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'w^^^^^^c^^^^^^w',
      'wwwwwwwEwwwwwww',
    ],
    warps: [
      { x: 7, y: 0, targetMapId: 'hall_nexus', targetX: 17, targetY: 2, targetDir: 'DOWN' },
      { x: 7, y: 9, targetMapId: 'hall_nexus', targetX: 17, targetY: 2, targetDir: 'DOWN' },
    ],
    npcs: [],
    encounters: [],
  },

  hall_echo_shift: {
    id: 'hall_echo_shift',
    name: 'WING VI · MIRROR SHIFT',
    subtitle: 'Press C (SHRINK) or R (TURN) to Shift Sun/Echo',
    width: 15,
    height: 10,
    isIndoor: true,
    tiles: [
      'wwwwwwwDwwwwwww',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wyyyyyycyyyyyyw',
      'wwwwwwwEwwwwwww',
    ],
    warps: [
      { x: 7, y: 0, targetMapId: 'hall_nexus', targetX: 20, targetY: 2, targetDir: 'DOWN' },
      { x: 7, y: 9, targetMapId: 'hall_nexus', targetX: 20, targetY: 2, targetDir: 'DOWN' },
    ],
    npcs: [],
    encounters: [],
  },
};
