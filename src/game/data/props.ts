import { Direction, MapDefinition, MapPropInstance, PropKind, PropSpec, TileType } from '../types';
import { CHAR_TO_TILE } from './maps';

/**
 * Declarative Prop & Object Registry.
 * Elementary items occupy 1x1 block; larger environmental objects occupy multi-tile footprints.
 * To add or resize an item, edit its spec here and its sprite routine in propSprites.ts.
 */
export const PROP_SPECS: Record<PropKind, PropSpec> = {
  TV: {
    kind: 'TV',
    label: 'Retro TV',
    widthTiles: 1,
    heightTiles: 1,
    solid: true,
    category: 'ELEMENTARY',
    overhangTopPx: 4,
  },
  TELEPHONE: {
    kind: 'TELEPHONE',
    label: 'Telephone',
    widthTiles: 1,
    heightTiles: 1,
    solid: true,
    category: 'ELEMENTARY',
    overhangTopPx: 3,
  },
  SCISSORS: {
    kind: 'SCISSORS',
    label: 'Garden Scissors',
    widthTiles: 1,
    heightTiles: 1,
    solid: true,
    category: 'ELEMENTARY',
  },
  PLANT: {
    kind: 'PLANT',
    label: 'Potted Plant',
    widthTiles: 1,
    heightTiles: 1,
    solid: true,
    category: 'ELEMENTARY',
    overhangTopPx: 5,
  },
  TABLE_SMALL: {
    kind: 'TABLE_SMALL',
    label: 'Side Table',
    widthTiles: 1,
    heightTiles: 1,
    solid: true,
    category: 'ELEMENTARY',
    overhangTopPx: 2,
  },
  THORN_BUSH: {
    kind: 'THORN_BUSH',
    label: 'Thorny Briar',
    widthTiles: 1,
    heightTiles: 1,
    solid: true,
    category: 'ELEMENTARY',
    overhangTopPx: 2,
  },
  TABLE_LARGE: {
    kind: 'TABLE_LARGE',
    label: 'Oak Dining Table',
    widthTiles: 2,
    heightTiles: 2,
    solid: true,
    category: 'MULTI_BLOCK',
    overhangTopPx: 3,
  },
  CAR_RED: {
    kind: 'CAR_RED',
    label: 'Crimson Retro Car',
    widthTiles: 3,
    heightTiles: 2,
    solid: true,
    category: 'MULTI_BLOCK',
    overhangTopPx: 6,
  },
  CAR_MINT: {
    kind: 'CAR_MINT',
    label: 'Mint Station Wagon',
    widthTiles: 3,
    heightTiles: 2,
    solid: true,
    category: 'MULTI_BLOCK',
    overhangTopPx: 6,
  },
};

const CW_ORDER: Direction[] = ['UP', 'RIGHT', 'DOWN', 'LEFT'];

export function rotateDirectionCW(dir: Direction): Direction {
  const idx = CW_ORDER.indexOf(dir);
  return CW_ORDER[(idx + 1) % CW_ORDER.length];
}

export function getPropDir(
  prop: MapPropInstance,
  propDirs?: Record<string, Direction>
): Direction {
  return propDirs?.[prop.id] ?? prop.dir ?? (prop.kind.startsWith('CAR_') ? 'LEFT' : 'DOWN');
}

export function getPropFootprint(
  kind: PropKind,
  dir: Direction
): { widthTiles: number; heightTiles: number } {
  const spec = PROP_SPECS[kind];
  if ((dir === 'UP' || dir === 'DOWN') && spec.widthTiles !== spec.heightTiles) {
    return { widthTiles: spec.heightTiles, heightTiles: spec.widthTiles };
  }
  return { widthTiles: spec.widthTiles, heightTiles: spec.heightTiles };
}

export interface BoldClusterAnchor {
  col: number;
  row: number;
  kind: 'BOLD_TREE' | 'BOLD_GIANT_GRASS';
}

export interface MapCompositeLayout {
  boldAnchors: BoldClusterAnchor[];
  /** Cell keys "col,row" consumed by a 2x2 bold cluster so single-tile renderer skips them */
  mergedCells: Set<string>;
}

const layoutCache = new Map<string, MapCompositeLayout>();

/**
 * Composite Build Rule:
 * Automatically merges any 2x2 block of identical 'T' (TREE) or 'g' (GIANT_GRASS_WALL)
 * tiles into a single bold 32x32 architectural/foliage cluster.
 */
export function getMapCompositeLayout(map: MapDefinition): MapCompositeLayout {
  const cached = layoutCache.get(map.id);
  if (cached) return cached;

  const mergedCells = new Set<string>();
  const boldAnchors: BoldClusterAnchor[] = [];

  const getTile = (c: number, r: number): TileType | null => {
    if (c < 0 || r < 0 || c >= map.width || r >= map.height) return null;
    return CHAR_TO_TILE[map.tiles[r]?.[c] ?? ''] ?? null;
  };

  for (let r = 0; r < map.height - 1; r++) {
    for (let c = 0; c < map.width - 1; c++) {
      const t = getTile(c, r);
      if (t !== 'TREE' && t !== 'GIANT_GRASS_WALL') continue;
      const keys = [`${c},${r}`, `${c + 1},${r}`, `${c},${r + 1}`, `${c + 1},${r + 1}`];
      if (keys.some((k) => mergedCells.has(k))) continue;

      if (
        getTile(c + 1, r) === t &&
        getTile(c, r + 1) === t &&
        getTile(c + 1, r + 1) === t
      ) {
        keys.forEach((k) => mergedCells.add(k));
        boldAnchors.push({
          col: c,
          row: r,
          kind: t === 'TREE' ? 'BOLD_TREE' : 'BOLD_GIANT_GRASS',
        });
      }
    }
  }

  const result: MapCompositeLayout = { boldAnchors, mergedCells };
  layoutCache.set(map.id, result);
  return result;
}

export interface BuildingNeighborMask {
  n: boolean;
  s: boolean;
  w: boolean;
  e: boolean;
}

const ROOF_TYPES = new Set<TileType>([
  'ROOF_RED',
  'ROOF_BLUE',
  'ROOF_LAVENDER',
  'MANOR_ROOF',
  'MUSHROOM_ROOF',
  'CHIMNEY',
]);

const WALL_TYPES = new Set<TileType>([
  'WALL',
  'MANOR_WALL',
  'DOOR',
  'MUSHROOM_STEM',
  'MUSHROOM_DOOR',
]);

export function isSameBuildingFamily(a: TileType | null, b: TileType | null): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (ROOF_TYPES.has(a) && b === 'CHIMNEY') return true;
  if (a === 'CHIMNEY' && ROOF_TYPES.has(b)) return true;
  if (WALL_TYPES.has(a) && WALL_TYPES.has(b)) {
    if (a === 'MUSHROOM_STEM' || b === 'MUSHROOM_STEM' || a === 'MUSHROOM_DOOR' || b === 'MUSHROOM_DOOR') {
      return (a === 'MUSHROOM_STEM' || a === 'MUSHROOM_DOOR') && (b === 'MUSHROOM_STEM' || b === 'MUSHROOM_DOOR');
    }
    if (a === 'MANOR_WALL' || b === 'MANOR_WALL') {
      return (a === 'MANOR_WALL' || a === 'DOOR') && (b === 'MANOR_WALL' || b === 'DOOR');
    }
    return (a === 'WALL' || a === 'DOOR') && (b === 'WALL' || b === 'DOOR');
  }
  return false;
}
