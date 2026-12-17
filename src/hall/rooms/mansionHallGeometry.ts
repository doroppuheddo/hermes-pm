import hallHorror from '../../../resources/scenarios/hall_horror.json' with { type: 'json' };
import hallEscape from '../../../resources/scenarios/hall_escape.json' with { type: 'json' };
import hallZelda from '../../../resources/scenarios/hall_zelda.json' with { type: 'json' };
import hallStealth from '../../../resources/scenarios/hall_stealth.json' with { type: 'json' };
import hallPattern from '../../../resources/scenarios/hall_pattern.json' with { type: 'json' };
import hallEchoShift from '../../../resources/scenarios/hall_echo_shift.json' with { type: 'json' };
import hallItemsJson from '../../../resources/items/hall_items.json' with { type: 'json' };
import hallCluesJson from '../../../resources/clues/hall_clues.json' with { type: 'json' };
import palettesJson from '../../../resources/styles/palettes.json' with { type: 'json' };
import {
  HallClueEntry,
  HallItemDef,
  HallPalette,
  HallPaletteId,
  HallScenarioDef,
  HallScenarioId,
} from '../types';

export const HALL_WIDTH_TILES = 15; // 15 * 16 = 240px native width
export const HALL_HEIGHT_TILES = 10; // 10 * 16 = 160px native height
export const HALL_TILE_PX = 16;

export const GAUNTLET_ORDER: HallScenarioId[] = [
  'hall_horror',
  'hall_escape',
  'hall_zelda',
  'hall_stealth',
  'hall_pattern',
  'hall_echo_shift',
];

export const HALL_SCENARIOS: Record<HallScenarioId, HallScenarioDef> = {
  hall_horror: hallHorror as unknown as HallScenarioDef,
  hall_escape: hallEscape as unknown as HallScenarioDef,
  hall_zelda: hallZelda as unknown as HallScenarioDef,
  hall_stealth: hallStealth as unknown as HallScenarioDef,
  hall_pattern: hallPattern as unknown as HallScenarioDef,
  hall_echo_shift: hallEchoShift as unknown as HallScenarioDef,
};

export const HALL_ITEMS: Record<string, HallItemDef> = Object.fromEntries(
  (hallItemsJson.items as HallItemDef[]).map((item) => [item.item_id, item])
);

export const HALL_CLUES: Record<string, HallClueEntry> =
  hallCluesJson as unknown as Record<string, HallClueEntry>;

export const HALL_PALETTES: Record<HallPaletteId, HallPalette> =
  palettesJson.palettes as unknown as Record<HallPaletteId, HallPalette>;

export function isOuterHallWall(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= HALL_WIDTH_TILES || y >= HALL_HEIGHT_TILES) return true;
  if (x === 7 && y === 0) return false; // door_north slot
  return x === 0 || y === 0 || x === HALL_WIDTH_TILES - 1 || y === HALL_HEIGHT_TILES - 1;
}

export function isInBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < HALL_WIDTH_TILES && y < HALL_HEIGHT_TILES;
}

export function findNearestSafeTile(
  startX: number,
  startY: number,
  isBlocked: (x: number, y: number) => boolean
): [number, number] {
  if (!isBlocked(startX, startY)) return [startX, startY];
  const queue: Array<[number, number]> = [[startX, startY]];
  const visited = new Set<string>([`${startX},${startY}`]);
  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    for (const [dx, dy] of [
      [0, 1],
      [0, -1],
      [-1, 0],
      [1, 0],
    ]) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (!isInBounds(nx, ny) || visited.has(key)) continue;
      visited.add(key);
      if (!isBlocked(nx, ny)) return [nx, ny];
      queue.push([nx, ny]);
    }
  }
  return [7, 7];
}
