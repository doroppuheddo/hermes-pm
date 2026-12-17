import { SPECIES } from '../data/species';
import { Direction, ElementType, TileType } from '../types';
import { PAL } from './palette';

export const TYPE_COLORS: Record<ElementType, { bg: string; text: string }> = {
  NORMAL: { bg: PAL.slate, text: PAL.white },
  FIRE: { bg: PAL.redMid, text: PAL.white },
  WATER: { bg: PAL.blueMid, text: PAL.white },
  GRASS: { bg: PAL.greenMid, text: PAL.white },
  ELECTRIC: { bg: PAL.goldMid, text: PAL.ink },
  FLYING: { bg: PAL.waterBright, text: PAL.ink },
  ROCK: { bg: PAL.cliffMid, text: PAL.white },
  BUG: { bg: PAL.greenBright, text: PAL.ink },
  POISON: { bg: PAL.lavenderMid, text: PAL.white },
};

function makeOffscreen(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function pxRoundBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  if (w <= 2 || h <= 2) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    return;
  }
  const c2 = w >= 8 && h >= 8 ? 2 : 1;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x + c2), Math.round(y), Math.round(w - c2 * 2), Math.round(h));
  ctx.fillRect(Math.round(x + 1), Math.round(y + 1), Math.round(w - 2), Math.round(h - 2));
  if (h >= 5) {
    ctx.fillRect(Math.round(x), Math.round(y + c2), Math.round(w), Math.round(h - c2 * 2));
  }
}

function pxConvexDome(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  mid: string,
  hi: string,
  deep?: string,
  shine: string = PAL.white
): void {
  pxRoundBox(ctx, x, y, w, h, PAL.ink);
  pxRoundBox(ctx, x + 1, y + 1, w - 2, h - 2, deep ?? mid);
  if (deep) {
    pxRoundBox(ctx, x + 1, y + 1, Math.max(2, w - 3), Math.max(2, h - 3), mid);
  }
  const hiW = Math.max(2, Math.floor((w - 4) * 0.58));
  const hiH = Math.max(1, Math.floor((h - 4) * 0.35));
  ctx.fillStyle = hi;
  ctx.fillRect(Math.round(x + 3), Math.round(y + 1), hiW, 1);
  ctx.fillRect(Math.round(x + 2), Math.round(y + 2), Math.max(2, hiW - 1), hiH);
  if (w >= 6 && h >= 5) {
    ctx.fillStyle = shine;
    ctx.fillRect(Math.round(x + 3), Math.round(y + 2), w >= 12 ? 2 : 1, 1);
  }
}

function pxSteppedOctagonPedestal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rimHi: string = PAL.white,
  topLight: string = PAL.cream,
  topMid: string = PAL.creamDark,
  frontMid: string = PAL.slate,
  frontDark: string = PAL.inkMid,
  deckFill: string = PAL.slate
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rect = (ox: number, oy: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(rx + ox, ry + oy, w, h);
  };

  // Grounding shadow following chamfered octagonal footprint (diagonal corners stay open)
  rect(1, 12, 14, 2, 'rgba(36, 34, 52, 0.26)');
  rect(2, 14, 12, 1, 'rgba(36, 34, 52, 0.28)');
  rect(4, 15, 8, 1, 'rgba(36, 34, 52, 0.24)');

  // Lower tier: wide octagonal plinth (8 -> 12 -> 14 -> 12 -> 8)
  rect(4, 7, 8, 8, PAL.ink);
  rect(2, 8, 12, 6, PAL.ink);
  rect(1, 9, 14, 4, PAL.ink);
  rect(4, 8, 8, 3, topMid);
  rect(2, 9, 12, 2, topMid);
  rect(2, 10, 10, 1, topLight);
  rect(2, 11, 2, 2, topMid);
  rect(4, 11, 8, 2, frontMid);
  rect(12, 11, 2, 2, frontDark);
  rect(3, 12, 1, 1, frontMid);
  rect(4, 13, 8, 1, frontDark);
  rect(12, 12, 1, 1, frontDark);

  // Upper tier: narrower octagonal step rising cleanly above base (6 -> 8 -> 10 -> 8 -> 6)
  rect(5, 2, 6, 9, PAL.ink);
  rect(4, 3, 8, 7, PAL.ink);
  rect(3, 4, 10, 5, PAL.ink);
  rect(5, 3, 6, 1, rimHi);
  rect(4, 4, 8, 3, topMid);
  rect(4, 4, 1, 2, rimHi);
  rect(5, 4, 6, 2, deckFill);
  rect(5, 4, 6, 1, frontDark);
  rect(5, 6, 6, 1, topLight);
  rect(4, 6, 1, 1, rimHi);
  rect(4, 7, 1, 2, topMid);
  rect(5, 7, 6, 1, topLight);
  rect(5, 8, 6, 1, frontMid);
  rect(11, 7, 1, 2, frontDark);
  rect(5, 9, 6, 1, frontDark);
}

const tileCache = new Map<string, HTMLCanvasElement>();

export function getTileSprite(tile: TileType, animFrame: number): HTMLCanvasElement {
  const animated =
    tile === 'WATER' ||
    tile === 'PUDDLE_WATER' ||
    tile === 'FLOWER' ||
    tile === 'TALL_GRASS' ||
    tile === 'CRYSTAL' ||
    tile === 'SHRINK_STUMP' ||
    tile === 'GIANT_GRASS_WALL' ||
    tile === 'GIANT_FLOWER' ||
    tile === 'TORCH_WALL' ||
    tile === 'FOUNTAIN';
  const frameIdx = animated ? animFrame % 3 : 0;
  const frameKey = `${tile}_${frameIdx}`;
  const cached = tileCache.get(frameKey);
  if (cached) return cached;

  const [canvas, ctx] = makeOffscreen(16, 16);

  const fillGrassBase = () => {
    ctx.fillStyle = PAL.greenBright;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = PAL.greenMid;
    ctx.fillRect(3, 5, 2, 1);
    ctx.fillRect(4, 4, 1, 2);
    ctx.fillRect(11, 12, 2, 1);
    ctx.fillStyle = PAL.greenHighlight;
    ctx.fillRect(10, 4, 1, 1);
    ctx.fillRect(3, 12, 1, 1);
  };

  switch (tile) {
    case 'GRASS':
      fillGrassBase();
      break;

    case 'FLOWER': {
      fillGrassBase();
      const shift = frameIdx === 1 ? 1 : frameIdx === 2 ? -1 : 0;
      const drawBloom = (fx: number, fy: number, petal: string, hi: string) => {
        pxRoundBox(ctx, fx, fy + 3, 6, 3, PAL.greenDeep);
        pxRoundBox(ctx, fx, fy, 6, 5, PAL.ink);
        pxRoundBox(ctx, fx + 1, fy + 1, 4, 3, petal);
        ctx.fillStyle = hi;
        ctx.fillRect(fx + 1, fy + 1, 2, 1);
        ctx.fillStyle = PAL.goldLight;
        ctx.fillRect(fx + 2, fy + 2, 2, 1);
        ctx.fillStyle = PAL.white;
        ctx.fillRect(fx + 1, fy + 1, 1, 1);
      };
      drawBloom(2 + shift, 2, PAL.redMid, PAL.redLight);
      drawBloom(8 - shift, 9, PAL.pinkMid, PAL.pinkLight);
      drawBloom(9 + shift, 2, PAL.goldMid, PAL.goldLight);
      break;
    }

    case 'TALL_GRASS': {
      fillGrassBase();
      const sway = frameIdx === 1 ? 1 : frameIdx === 2 ? -1 : 0;
      const drawClump = (cx: number, cy: number) => {
        pxRoundBox(ctx, cx, cy + 3, 7, 3, PAL.greenDeep);
        pxConvexDome(
          ctx,
          cx + sway,
          cy,
          7,
          5,
          PAL.greenMid,
          PAL.greenHighlight,
          PAL.greenDeep,
          PAL.cream
        );
      };
      drawClump(1, 2);
      drawClump(8, 3);
      drawClump(2, 9);
      drawClump(8, 9);
      break;
    }

    case 'PATH':
      // Crisp sunlit sandy-stone road with rounded pebble flecks
      ctx.fillStyle = PAL.pathLight;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 2, 3, 3, 2, PAL.pathMid);
      pxRoundBox(ctx, 10, 8, 3, 2, PAL.pathMid);
      pxRoundBox(ctx, 5, 12, 3, 2, PAL.pathMid);
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(8, 2, 2, 1);
      ctx.fillRect(11, 13, 2, 1);
      break;

    case 'WATER':
    case 'PUDDLE_WATER': {
      // Calm cerulean GBA pond water with crisp curved sparkles
      ctx.fillStyle = PAL.waterBright;
      ctx.fillRect(0, 0, 16, 16);
      const offset = frameIdx * 4;
      ctx.fillStyle = PAL.waterMid;
      ctx.fillRect((1 + offset) % 12, 5, 5, 1);
      ctx.fillRect((7 + offset) % 12, 12, 6, 1);
      ctx.fillStyle = PAL.waterFoam;
      ctx.fillRect((3 + offset) % 13, 3, 4, 1);
      ctx.fillRect((9 + offset) % 13, 10, 4, 1);
      ctx.fillStyle = PAL.white;
      ctx.fillRect((4 + offset) % 13, 3, 2, 1);
      break;
    }

    case 'TREE':
      // Plump circled 1x1 storybook puff tree with upper-left glossy crown sheen
      fillGrassBase();
      pxRoundBox(ctx, 3, 12, 10, 4, PAL.greenDeep);
      pxRoundBox(ctx, 5, 10, 6, 5, PAL.ink);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(6, 11, 4, 3);
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(6, 11, 2, 3);
      // Lower puffy crown ring
      pxConvexDome(ctx, 2, 3, 12, 10, PAL.greenMid, PAL.greenBright, PAL.greenDeep, PAL.greenHighlight);
      // Top round dome puff
      pxConvexDome(ctx, 4, 0, 8, 7, PAL.greenBright, PAL.greenHighlight, PAL.greenMid, PAL.white);
      break;

    case 'SHRINK_STUMP': {
      // Plump rounded glowing Minish shrink portal stump with dome gleam!
      fillGrassBase();
      const pulse = frameIdx === 1;
      pxConvexDome(ctx, 1, 2, 14, 12, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);
      pxRoundBox(ctx, 4, 4, 8, 6, PAL.blueDeep);
      pxRoundBox(ctx, 5, 5, 6, 4, pulse ? PAL.white : PAL.magicGlow);
      ctx.fillStyle = pulse ? PAL.goldLight : PAL.white;
      ctx.fillRect(6, 5, 2, 2);
      ctx.fillStyle = PAL.waterFoam;
      ctx.fillRect(2, 2, 1, 1);
      ctx.fillRect(13, 2, 1, 1);
      ctx.fillRect(2, 13, 1, 1);
      ctx.fillRect(13, 13, 1, 1);
      break;
    }

    case 'CLIFF_WALL':
      // Minish + Gen-3 cliff: overhanging jagged emerald turf lip + deep earthy strata + green ivy vine!
      ctx.fillStyle = PAL.greenBright;
      ctx.fillRect(0, 0, 16, 3);
      ctx.fillStyle = PAL.greenHighlight;
      ctx.fillRect(1, 1, 5, 2);
      ctx.fillRect(8, 1, 6, 2);
      // Jagged overhanging turf teeth
      ctx.fillStyle = PAL.greenMid;
      ctx.fillRect(0, 3, 16, 1);
      ctx.fillRect(2, 4, 3, 1);
      ctx.fillRect(7, 4, 3, 1);
      ctx.fillRect(12, 4, 3, 1);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 4, 2, 1);
      ctx.fillRect(5, 4, 2, 1);
      ctx.fillRect(10, 4, 2, 1);
      ctx.fillRect(15, 4, 1, 1);
      // Faceted warm sandstone / earth rock strata
      ctx.fillStyle = PAL.cliffMid;
      ctx.fillRect(0, 5, 16, 9);
      ctx.fillStyle = PAL.cliffTop;
      ctx.fillRect(1, 5, 5, 3);
      ctx.fillRect(9, 6, 5, 3);
      ctx.fillStyle = PAL.cliffDeep;
      ctx.fillRect(0, 9, 5, 4);
      ctx.fillRect(11, 10, 5, 3);
      ctx.fillRect(0, 12, 16, 2);
      // Trailing Minish cliff ivy accent
      ctx.fillStyle = PAL.greenDeep;
      ctx.fillRect(6, 5, 2, 6);
      ctx.fillStyle = PAL.greenHighlight;
      ctx.fillRect(6, 6, 1, 3);
      ctx.fillRect(7, 9, 1, 2);
      // Crisp cliff base outline
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 14, 16, 2);
      break;

    case 'ROOF_RED':
      // Bright storybook red shingle roof (3 shades + dark seam)
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.redLight;
      ctx.fillRect(0, 1, 16, 2);
      ctx.fillRect(0, 8, 16, 2);
      ctx.fillStyle = PAL.redDeep;
      ctx.fillRect(0, 5, 16, 2);
      ctx.fillRect(0, 13, 16, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 15, 16, 1);
      for (let x = 0; x < 16; x += 4) {
        ctx.fillStyle = PAL.redDeep;
        ctx.fillRect(x, 3, 1, 2);
        ctx.fillRect(x + 2, 10, 1, 3);
      }
      break;

    case 'ROOF_BLUE':
      // Bright sky-blue shingle roof (3 shades)
      ctx.fillStyle = PAL.blueMid;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.blueLight;
      ctx.fillRect(0, 1, 16, 2);
      ctx.fillRect(0, 8, 16, 2);
      ctx.fillStyle = PAL.blueDeep;
      ctx.fillRect(0, 5, 16, 2);
      ctx.fillRect(0, 13, 16, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 15, 16, 1);
      for (let x = 0; x < 16; x += 4) {
        ctx.fillStyle = PAL.blueDeep;
        ctx.fillRect(x, 3, 1, 2);
        ctx.fillRect(x + 2, 10, 1, 3);
      }
      break;

    case 'ROOF_LAVENDER':
      ctx.fillStyle = PAL.goldMid;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.goldLight;
      ctx.fillRect(0, 1, 16, 2);
      ctx.fillRect(0, 8, 16, 2);
      ctx.fillStyle = PAL.goldDeep;
      ctx.fillRect(0, 5, 16, 2);
      ctx.fillRect(0, 13, 16, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 15, 16, 1);
      break;

    case 'CHIMNEY':
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.redDeep;
      ctx.fillRect(0, 13, 16, 3);
      pxConvexDome(ctx, 3, 1, 10, 11, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);
      pxRoundBox(ctx, 2, 0, 12, 4, PAL.ink);
      pxRoundBox(ctx, 3, 1, 10, 2, PAL.cream);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(4, 1, 3, 1);
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(5, 0, 6, 1);
      break;

    case 'WALL':
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(0, 0, 16, 2);
      ctx.fillRect(0, 0, 2, 16);
      ctx.fillRect(14, 0, 2, 16);
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(1, 1, 14, 1);
      ctx.fillRect(0, 12, 16, 3);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 15, 16, 1);
      // Rounded convex amber window with shine
      pxConvexDome(ctx, 3, 3, 10, 9, PAL.goldLight, PAL.white, PAL.goldMid, PAL.white);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(7, 4, 2, 7);
      break;

    case 'DOOR':
      // 3/4 arched portal doorway with protruding keystone cap, carved jambs & threshold step
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 1, 0, 14, 15, PAL.ink);
      ctx.fillStyle = PAL.slate;
      ctx.fillRect(2, 1, 12, 2);
      ctx.fillStyle = PAL.creamDark;
      ctx.fillRect(6, 0, 4, 2);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(2, 2, 2, 12);
      ctx.fillRect(12, 2, 2, 12);
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(4, 2, 8, 2);
      pxRoundBox(ctx, 4, 3, 8, 11, PAL.blueMid);
      ctx.fillStyle = PAL.blueLight;
      ctx.fillRect(4, 4, 3, 9);
      pxRoundBox(ctx, 9, 8, 2, 3, PAL.goldLight);
      ctx.fillStyle = PAL.slate;
      ctx.fillRect(2, 14, 12, 2);
      break;

    case 'FLOOR_WOOD':
      // Calm restrained honey-oak planks (never competes with interactive props)
      ctx.fillStyle = PAL.timberLight;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#D5A963';
      ctx.fillRect(0, 0, 16, 7);
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(0, 7, 16, 1);
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(7, 0, 1, 7);
      ctx.fillRect(13, 8, 1, 7);
      break;

    case 'FLOOR_LAB':
      // Calm broken-seam clinic stone floor
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.creamDark;
      ctx.fillRect(0, 7, 16, 1);
      ctx.fillRect(0, 15, 13, 1);
      ctx.fillRect(9, 0, 1, 7);
      ctx.fillRect(4, 8, 1, 7);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(2, 2, 3, 1);
      ctx.fillRect(10, 10, 3, 1);
      break;

    case 'FLOOR_CENTER':
      // Calm warm ivory & blush Inn tiles (broken staggered seams)
      ctx.fillStyle = '#F7EAE8';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#EDD7D8';
      ctx.fillRect(1, 1, 8, 6);
      ctx.fillRect(8, 9, 7, 6);
      ctx.fillStyle = '#E0C6CA';
      ctx.fillRect(0, 7, 16, 1);
      ctx.fillRect(0, 15, 12, 1);
      ctx.fillRect(9, 0, 1, 7);
      ctx.fillRect(4, 8, 1, 7);
      break;

    case 'FLOOR_GYM':
      // Calm sandstone Grotto paving with subtle broken mortar seams
      ctx.fillStyle = PAL.cliffTop;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#C2A07A';
      ctx.fillRect(1, 1, 7, 6);
      ctx.fillRect(8, 9, 7, 6);
      ctx.fillStyle = PAL.cliffMid;
      ctx.fillRect(0, 7, 16, 1);
      ctx.fillRect(0, 15, 13, 1);
      ctx.fillRect(9, 0, 1, 7);
      ctx.fillRect(3, 8, 1, 7);
      ctx.fillStyle = PAL.pathLight;
      ctx.fillRect(2, 2, 2, 1);
      ctx.fillRect(10, 10, 2, 1);
      break;

    case 'FLOOR_MUSHROOM':
      // Cozy golden honey-oak wooden floor inside hollow mushroom / walnut hut
      ctx.fillStyle = PAL.timberLight;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(0, 4, 16, 1);
      ctx.fillRect(0, 12, 16, 1);
      ctx.fillRect(6, 0, 1, 4);
      ctx.fillRect(11, 5, 1, 7);
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(2, 2, 3, 1);
      ctx.fillRect(8, 8, 3, 1);
      break;

    case 'LEDGE_DOWN':
      fillGrassBase();
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 10, 16, 2);
      ctx.fillStyle = PAL.cliffDeep;
      ctx.fillRect(0, 7, 16, 3);
      ctx.fillStyle = PAL.cliffMid;
      ctx.fillRect(0, 5, 16, 2);
      ctx.fillStyle = PAL.cliffTop;
      ctx.fillRect(1, 5, 5, 1);
      ctx.fillRect(9, 5, 5, 1);
      break;

    case 'SIGN':
      // Plump rounded pale GBA town signpost with glossy convex edge
      fillGrassBase();
      pxRoundBox(ctx, 2, 12, 12, 3, PAL.greenDeep);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(3, 10, 2, 4);
      ctx.fillRect(11, 10, 2, 4);
      pxConvexDome(ctx, 1, 2, 14, 9, PAL.cream, PAL.white, PAL.slate, PAL.white);
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(3, 4, 4, 2);
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(8, 4, 4, 1);
      ctx.fillRect(3, 7, 9, 1);
      break;

    case 'HEAL_MACHINE':
      // Calm clinic floor behind a stepped octagonal crimson recovery console
      ctx.fillStyle = '#F7EAE8';
      ctx.fillRect(0, 0, 16, 16);
      pxSteppedOctagonPedestal(ctx, 0, 0, PAL.white, PAL.pinkLight, PAL.redLight, PAL.redMid, PAL.redDeep, PAL.cream);
      pxRoundBox(ctx, 4, 2, 8, 5, PAL.ink);
      pxRoundBox(ctx, 5, 3, 6, 3, PAL.cream);
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(5, 3, 2, 1);
      ctx.fillRect(9, 3, 2, 1);
      ctx.fillRect(5, 5, 2, 1);
      ctx.fillRect(9, 5, 2, 1);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(5, 3, 1, 1);
      ctx.fillRect(9, 3, 1, 1);
      break;

    case 'MART_COUNTER':
      // Chamfered cobalt-and-oak shop counter with grounding shadow
      ctx.fillStyle = '#F7EAE8';
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 0, 13, 16, 3, 'rgba(36, 34, 52, 0.24)');
      pxRoundBox(ctx, 0, 1, 16, 14, PAL.ink);
      pxRoundBox(ctx, 1, 2, 14, 5, PAL.blueMid);
      ctx.fillStyle = PAL.blueLight;
      ctx.fillRect(2, 2, 12, 2);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(3, 2, 4, 1);
      pxRoundBox(ctx, 1, 7, 14, 7, PAL.timberMid);
      ctx.fillStyle = PAL.timberLight;
      ctx.fillRect(2, 7, 12, 2);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(2, 12, 12, 2);
      break;

    case 'LAB_TABLE':
      // Chamfered oak workbench with overhanging beveled rim & grounding shadow
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 0, 12, 16, 3, 'rgba(36, 34, 52, 0.22)');
      pxRoundBox(ctx, 0, 1, 16, 13, PAL.ink);
      pxRoundBox(ctx, 1, 2, 14, 6, PAL.timberLight);
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(2, 2, 12, 1);
      ctx.fillRect(2, 7, 12, 1);
      pxRoundBox(ctx, 1, 8, 14, 5, PAL.timberMid);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(2, 11, 12, 2);
      break;

    case 'GYM_STATUE':
      // Calm sandstone floor + stepped octagonal Sunstone trophy pedestal
      ctx.fillStyle = PAL.cliffTop;
      ctx.fillRect(0, 0, 16, 16);
      pxSteppedOctagonPedestal(ctx, 0, 0, PAL.white, PAL.cream, PAL.creamDark, PAL.slate, PAL.inkMid, PAL.inkMid);
      pxConvexDome(ctx, 4, 0, 8, 6, PAL.goldMid, PAL.goldLight, PAL.goldDeep, PAL.white);
      break;

    case 'CARPET_EXIT':
      // Beveled recessed threshold mat with chamfered ends & directional chevron
      ctx.fillStyle = PAL.slate;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 1, 3, 14, 12, PAL.ink);
      pxRoundBox(ctx, 2, 4, 12, 10, PAL.redDeep);
      pxRoundBox(ctx, 3, 5, 10, 8, PAL.redMid);
      ctx.fillStyle = PAL.goldMid;
      ctx.fillRect(3, 12, 10, 1);
      ctx.fillStyle = PAL.goldLight;
      ctx.fillRect(7, 7, 2, 1);
      ctx.fillRect(6, 8, 4, 1);
      break;

    case 'FENCE':
      // Plump rounded dome-topped fence posts with glossy top-left sheen
      fillGrassBase();
      for (const pxPos of [1, 9]) {
        pxRoundBox(ctx, pxPos, 13, 6, 2, PAL.greenDeep);
        pxConvexDome(
          ctx,
          pxPos,
          2,
          6,
          12,
          PAL.timberMid,
          PAL.timberLight,
          PAL.timberDark,
          PAL.cream
        );
      }
      break;

    case 'SAND':
      ctx.fillStyle = PAL.pathLight;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 3, 4, 3, 2, PAL.pathMid);
      pxRoundBox(ctx, 10, 11, 3, 2, PAL.pathMid);
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(6, 12, 2, 1);
      break;

    case 'SHELL':
      ctx.fillStyle = PAL.pathLight;
      ctx.fillRect(0, 0, 16, 16);
      pxConvexDome(ctx, 3, 5, 9, 7, PAL.pinkLight, PAL.white, PAL.pinkMid, PAL.white);
      break;

    case 'UMBRELLA':
      ctx.fillStyle = PAL.pathLight;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 2, 10, 12, 4, PAL.pathMid);
      pxConvexDome(ctx, 1, 1, 14, 11, PAL.redMid, PAL.redLight, PAL.redDeep, PAL.white);
      pxRoundBox(ctx, 5, 2, 6, 9, PAL.white);
      break;

    case 'WOOD_BRIDGE':
    case 'TWIG_BRIDGE':
      // Minish lashed timber & rope footbridge with side rails and plank shading
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 0, 16, 16);
      // Left & right side timber rails + dark rope lashings
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(0, 0, 3, 16);
      ctx.fillRect(13, 0, 3, 16);
      ctx.fillStyle = PAL.timberLight;
      ctx.fillRect(1, 0, 1, 16);
      ctx.fillRect(14, 0, 1, 16);
      // Warm shaded wooden deck planks
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(3, 0, 10, 16);
      for (const pyOff of [1, 6, 11]) {
        ctx.fillStyle = PAL.timberLight;
        ctx.fillRect(3, pyOff, 10, 3);
        ctx.fillStyle = PAL.timberDark;
        ctx.fillRect(3, pyOff + 3, 10, 1);
        // Rope lashing knots on side posts
        ctx.fillStyle = PAL.ink;
        ctx.fillRect(0, pyOff + 1, 3, 2);
        ctx.fillRect(13, pyOff + 1, 3, 2);
      }
      break;

    case 'CAVE_WALL':
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.cliffDeep;
      ctx.fillRect(1, 1, 14, 12);
      ctx.fillStyle = PAL.cliffMid;
      ctx.fillRect(2, 2, 12, 6);
      ctx.fillStyle = PAL.cliffTop;
      ctx.fillRect(3, 3, 6, 2);
      break;

    case 'CAVE_FLOOR':
      ctx.fillStyle = PAL.cliffMid;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.cliffTop;
      ctx.fillRect(0, 0, 15, 15);
      ctx.fillStyle = PAL.pathLight;
      ctx.fillRect(3, 4, 2, 1);
      ctx.fillRect(11, 11, 2, 1);
      break;

    case 'CRYSTAL': {
      ctx.fillStyle = PAL.cliffDeep;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 1, 1, 14, 14, PAL.cliffMid);
      const glow = frameIdx === 1;
      pxConvexDome(
        ctx,
        4,
        2,
        8,
        12,
        glow ? PAL.goldLight : PAL.goldMid,
        PAL.white,
        PAL.goldDeep,
        PAL.white
      );
      pxConvexDome(
        ctx,
        1,
        6,
        5,
        8,
        glow ? PAL.waterFoam : PAL.waterBright,
        PAL.white,
        PAL.waterMid
      );
      pxConvexDome(
        ctx,
        10,
        5,
        5,
        9,
        glow ? PAL.waterFoam : PAL.waterBright,
        PAL.white,
        PAL.waterMid
      );
      break;
    }

    // ==== GIANT THUMB-SIZE WORLD TILES ====
    case 'GIANT_GRASS_FLOOR':
      ctx.fillStyle = PAL.greenMid;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 1, 2, 5, 3, PAL.greenBright);
      pxRoundBox(ctx, 8, 9, 6, 3, PAL.greenBright);
      pxRoundBox(ctx, 6, 6, 3, 2, PAL.greenDeep);
      break;

    case 'GIANT_GRASS_WALL': {
      const sway = frameIdx === 1 ? 1 : frameIdx === 2 ? -1 : 0;
      ctx.fillStyle = PAL.greenDeep;
      ctx.fillRect(0, 0, 16, 16);
      pxConvexDome(ctx, sway, 1, 8, 15, PAL.greenBright, PAL.greenHighlight, PAL.greenMid, PAL.white);
      pxConvexDome(
        ctx,
        8 + sway,
        2,
        8,
        14,
        PAL.greenBright,
        PAL.greenHighlight,
        PAL.greenMid,
        PAL.white
      );
      break;
    }

    case 'MUSHROOM_ROOF':
      // Giant glossy red mushroom cap with plump stepped-circle cream spots + shine!
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.redLight;
      ctx.fillRect(0, 1, 16, 3);
      ctx.fillStyle = PAL.redDeep;
      ctx.fillRect(0, 13, 16, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 15, 16, 1);
      pxConvexDome(ctx, 1, 3, 7, 7, PAL.cream, PAL.white, PAL.creamDark, PAL.white);
      pxConvexDome(ctx, 9, 6, 6, 6, PAL.cream, PAL.white, PAL.creamDark, PAL.white);
      break;

    case 'MUSHROOM_STEM':
      // Honey-oak hollow mushroom stem wall with circled glowing emerald window!
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.timberLight;
      ctx.fillRect(2, 0, 12, 14);
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(3, 1, 3, 12);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 15, 16, 1);
      pxConvexDome(
        ctx,
        4,
        3,
        9,
        9,
        PAL.greenHighlight,
        PAL.white,
        PAL.greenBright,
        PAL.white
      );
      ctx.fillStyle = PAL.greenMid;
      ctx.fillRect(8, 4, 1, 7);
      ctx.fillRect(5, 7, 7, 1);
      break;

    case 'MUSHROOM_DOOR':
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(0, 0, 16, 16);
      pxConvexDome(ctx, 2, 0, 12, 15, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);
      pxRoundBox(ctx, 9, 7, 3, 3, PAL.goldLight);
      ctx.fillStyle = PAL.pathLight;
      ctx.fillRect(2, 15, 12, 1);
      break;

    case 'LILYPAD':
      // Plump circular floating lilypad with glossy top-left highlight & V-notch
      ctx.fillStyle = PAL.waterBright;
      ctx.fillRect(0, 0, 16, 16);
      pxRoundBox(ctx, 2, 12, 12, 3, PAL.waterDeep);
      pxConvexDome(ctx, 1, 2, 14, 11, PAL.greenBright, PAL.greenHighlight, PAL.greenMid, PAL.white);
      ctx.fillStyle = PAL.waterBright;
      ctx.fillRect(10, 4, 5, 2);
      ctx.fillRect(12, 5, 3, 2);
      break;

    case 'PEBBLE_BOULDER':
      // Smooth circled giant pebble boulder with glossy upper-left shine!
      fillGrassBase();
      pxRoundBox(ctx, 2, 12, 12, 3, PAL.greenDeep);
      pxConvexDome(ctx, 2, 2, 12, 12, PAL.creamDark, PAL.cream, PAL.slate, PAL.white);
      break;

    case 'GIANT_FLOWER': {
      // Whimsical rotating rounded-petal Minish pinwheel blossom!
      fillGrassBase();
      ctx.fillStyle = PAL.greenDeep;
      ctx.fillRect(7, 10, 2, 5);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(7, 7, 2, 6);
      const rot = frameIdx % 2;
      if (rot === 0) {
        pxConvexDome(ctx, 5, 0, 6, 5, PAL.pinkMid, PAL.pinkLight, PAL.redDeep);
        pxConvexDome(ctx, 5, 9, 6, 5, PAL.waterBright, PAL.waterFoam, PAL.blueMid);
        pxConvexDome(ctx, 1, 4, 5, 6, PAL.lavenderMid, PAL.lavenderLight, PAL.lavenderDeep);
        pxConvexDome(ctx, 10, 4, 5, 6, PAL.goldMid, PAL.goldLight, PAL.goldDeep);
      } else {
        pxConvexDome(ctx, 2, 1, 5, 5, PAL.waterBright, PAL.waterFoam, PAL.blueMid);
        pxConvexDome(ctx, 9, 1, 5, 5, PAL.pinkMid, PAL.pinkLight, PAL.redDeep);
        pxConvexDome(ctx, 2, 8, 5, 5, PAL.goldMid, PAL.goldLight, PAL.goldDeep);
        pxConvexDome(ctx, 9, 8, 5, 5, PAL.lavenderMid, PAL.lavenderLight, PAL.lavenderDeep);
      }
      pxRoundBox(ctx, 6, 5, 4, 4, PAL.goldLight);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(7, 6, 1, 1);
      break;
    }

    // ==== CRESTWOOD MANOR & ARCHIVE HALL TILES ====
    case 'MANOR_WALL':
      // 3/4 stone wall: chamfered cornice cap + staggered ashlar masonry + carved oak trim
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.creamDark;
      ctx.fillRect(0, 0, 16, 3);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(2, 0, 5, 1);
      ctx.fillRect(10, 0, 4, 1);
      ctx.fillStyle = PAL.slate;
      ctx.fillRect(0, 3, 16, 9);
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(0, 6, 16, 1);
      ctx.fillRect(5, 3, 1, 3);
      ctx.fillRect(12, 7, 1, 5);
      ctx.fillRect(2, 9, 2, 1);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(0, 12, 16, 3);
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(1, 12, 14, 1);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 15, 16, 1);
      break;

    case 'MANOR_ROOF':
      // Deep manor slate & gilded trim roof
      ctx.fillStyle = PAL.lavenderDeep;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.lavenderMid;
      ctx.fillRect(0, 1, 16, 2);
      ctx.fillRect(0, 8, 16, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(0, 5, 16, 2);
      break;

    case 'MANOR_FLOOR':
      // Calm broken-seam staggered flagstones (no repetitive checkerboard)
      ctx.fillStyle = '#C9CEDB';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#C1C6D4';
      ctx.fillRect(1, 1, 8, 6);
      ctx.fillRect(8, 9, 7, 6);
      ctx.fillStyle = '#B5BCCB';
      ctx.fillRect(0, 7, 16, 1);
      ctx.fillRect(0, 15, 13, 1);
      ctx.fillRect(9, 0, 1, 7);
      ctx.fillRect(4, 8, 1, 7);
      ctx.fillStyle = '#D2D7E4';
      ctx.fillRect(2, 2, 2, 1);
      ctx.fillRect(11, 10, 2, 1);
      break;

    case 'MANOR_CARPET':
      // Plush crimson runner with beveled gold woven edges & subtle diamond weave
      ctx.fillStyle = PAL.goldMid;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.redDeep;
      ctx.fillRect(1, 0, 14, 16);
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(3, 0, 10, 16);
      ctx.fillStyle = PAL.goldLight;
      ctx.fillRect(2, 2, 1, 5);
      ctx.fillRect(13, 2, 1, 5);
      ctx.fillRect(2, 10, 1, 5);
      ctx.fillRect(13, 10, 1, 5);
      ctx.fillStyle = PAL.redLight;
      ctx.fillRect(7, 4, 2, 1);
      ctx.fillRect(6, 5, 4, 1);
      ctx.fillRect(7, 6, 2, 1);
      break;

    case 'HEDGE_WALL':
      // Plump rounded convex topiary manor hedge sphere
      fillGrassBase();
      pxConvexDome(
        ctx,
        0,
        1,
        16,
        15,
        PAL.greenMid,
        PAL.greenHighlight,
        PAL.greenDeep,
        PAL.white
      );
      break;

    case 'IRON_GATE':
      fillGrassBase();
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 4, 16, 2);
      ctx.fillRect(0, 12, 16, 2);
      for (let gx = 2; gx < 16; gx += 4) {
        ctx.fillStyle = PAL.ink;
        ctx.fillRect(gx, 2, 2, 13);
        pxRoundBox(ctx, gx - 1, 0, 4, 4, PAL.ink);
        ctx.fillStyle = PAL.goldLight;
        ctx.fillRect(gx, 1, 2, 2);
      }
      break;

    case 'LOCKED_DOOR':
      // Stepped arched stone portal + bolted oak leaves + ruby padlock socket
      pxRoundBox(ctx, 0, 0, 16, 16, PAL.ink);
      ctx.fillStyle = PAL.slate;
      ctx.fillRect(1, 1, 2, 14);
      ctx.fillRect(13, 1, 2, 14);
      ctx.fillStyle = PAL.creamDark;
      ctx.fillRect(5, 0, 6, 2);
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(3, 2, 10, 2);
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(3, 4, 10, 11);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(3, 13, 10, 2);
      ctx.fillRect(7, 4, 2, 11);
      pxRoundBox(ctx, 5, 6, 6, 6, PAL.ink);
      pxRoundBox(ctx, 6, 7, 4, 4, PAL.goldMid);
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(7, 8, 2, 2);
      break;

    case 'STAIRS_UP':
      pxRoundBox(ctx, 0, 0, 16, 16, PAL.ink);
      pxRoundBox(ctx, 1, 1, 14, 14, PAL.timberMid);
      pxRoundBox(ctx, 2, 2, 12, 3, PAL.timberLight);
      pxRoundBox(ctx, 2, 6, 12, 3, PAL.timberLight);
      pxRoundBox(ctx, 2, 10, 12, 3, PAL.timberLight);
      pxRoundBox(ctx, 6, 1, 4, 3, PAL.goldLight);
      break;

    case 'STAIRS_DOWN':
      pxRoundBox(ctx, 0, 0, 16, 16, PAL.ink);
      pxRoundBox(ctx, 2, 2, 12, 12, PAL.cliffDeep);
      pxRoundBox(ctx, 3, 3, 10, 3, PAL.cliffMid);
      pxRoundBox(ctx, 3, 7, 10, 3, PAL.cliffMid);
      pxRoundBox(ctx, 4, 11, 8, 4, PAL.ink);
      break;

    case 'FLOOR_SWITCH':
      // Calm broken-seam stone floor + chamfered octagonal ruby pressure rune
      ctx.fillStyle = PAL.cliffTop;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.cliffMid;
      ctx.fillRect(0, 15, 11, 1);
      ctx.fillRect(12, 0, 1, 6);
      ctx.fillStyle = 'rgba(36, 34, 52, 0.24)';
      ctx.fillRect(3, 13, 10, 2);
      // Chamfered octagonal stone socket
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(4, 2, 8, 12);
      ctx.fillRect(2, 4, 12, 8);
      ctx.fillStyle = PAL.creamDark;
      ctx.fillRect(4, 3, 8, 10);
      ctx.fillRect(3, 4, 10, 8);
      ctx.fillStyle = PAL.slate;
      ctx.fillRect(4, 11, 8, 2);
      // Raised beveled ruby button cap
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(5, 4, 6, 7);
      ctx.fillRect(4, 5, 8, 5);
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(5, 5, 6, 4);
      ctx.fillStyle = PAL.redLight;
      ctx.fillRect(5, 5, 6, 1);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(6, 5, 2, 1);
      ctx.fillStyle = PAL.redDeep;
      ctx.fillRect(5, 9, 6, 1);
      break;

    case 'TORCH_WALL': {
      // 3/4 ashlar wall + chamfered sconce plate & protruding octagonal brazier flame
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = PAL.creamDark;
      ctx.fillRect(0, 0, 16, 2);
      ctx.fillStyle = PAL.slate;
      ctx.fillRect(0, 2, 16, 10);
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(0, 12, 16, 3);
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(4, 2, 8, 9);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(5, 7, 6, 5);
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(6, 8, 4, 3);
      const flicker = frameIdx === 1 ? 1 : 0;
      pxConvexDome(ctx, 4, 1 + flicker, 8, 7, PAL.goldMid, PAL.goldLight, PAL.redMid, PAL.white);
      break;
    }

    case 'BOOKSHELF':
      // Chamfered mahogany bookcase with protruding overhanging cornice, books, and carved feet
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(0, 0, 16, 16);
      // Overhanging cornice cap
      ctx.fillStyle = PAL.timberLight;
      ctx.fillRect(0, 0, 16, 2);
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(1, 0, 10, 1);
      // Recessed cabinet body + angled side trims
      ctx.fillStyle = PAL.timberDark;
      ctx.fillRect(1, 2, 14, 12);
      ctx.fillStyle = PAL.timberMid;
      ctx.fillRect(1, 7, 14, 2);
      ctx.fillRect(1, 13, 14, 1);
      // Varied height colorful book spines
      pxRoundBox(ctx, 2, 3, 3, 4, PAL.redMid);
      pxRoundBox(ctx, 10, 9, 3, 4, PAL.redMid);
      pxRoundBox(ctx, 6, 2, 3, 5, PAL.blueMid);
      pxRoundBox(ctx, 3, 9, 3, 4, PAL.blueMid);
      pxRoundBox(ctx, 10, 3, 4, 4, PAL.goldMid);
      pxRoundBox(ctx, 7, 10, 2, 3, PAL.goldMid);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(2, 3, 1, 1);
      ctx.fillRect(6, 2, 1, 1);
      // Carved corner feet with gap shadow
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(4, 14, 8, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(1, 14, 3, 2);
      ctx.fillRect(12, 14, 3, 2);
      break;

    case 'FOUNTAIN': {
      // Stepped octagonal marble fountain basin with cerulean water & sparkling crest jet
      ctx.fillStyle = PAL.pathLight;
      ctx.fillRect(0, 0, 16, 16);
      pxSteppedOctagonPedestal(ctx, 0, 0, PAL.white, PAL.cream, PAL.creamDark, PAL.slate, PAL.inkMid, PAL.waterBright);
      ctx.fillStyle = PAL.waterDeep;
      ctx.fillRect(5, 4, 6, 1);
      ctx.fillStyle = PAL.waterBright;
      ctx.fillRect(5, 5, 6, 1);
      pxConvexDome(
        ctx,
        5,
        0,
        6,
        5,
        frameIdx === 1 ? PAL.white : PAL.waterFoam,
        PAL.white,
        PAL.waterBright
      );
      break;
    }
  }

  tileCache.set(frameKey, canvas);
  return canvas;
}

// Storybook GBA Characters:
// Large heads, short bodies, small simple faces, clean dark outlines,
// 2-3 shades per color, expressive squash-and-stretch animation!
export function drawCharacterSprite(
  ctx: CanvasRenderingContext2D,
  role:
    | 'PLAYER'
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
    | 'GYM_STATUE',
  dir: Direction,
  walkFrame: number,
  x: number,
  y: number,
  animTime = 0,
  extraScaleX = 1,
  extraScaleY = 1,
  walkPhase = 0
): void {
  const px = Math.round(x);
  const py = Math.round(y);

  if (role === 'LOCKED_DOOR') {
    pxConvexDome(ctx, px + 1, py + 1, 14, 14, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);
    pxConvexDome(ctx, px + 5, py + 4, 6, 7, PAL.goldMid, PAL.goldLight, PAL.goldDeep, PAL.white);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 7, py + 6, 2, 3);
    return;
  }

  if (role === 'SIGN') {
    pxConvexDome(ctx, px + 3, py + 3, 10, 9, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);
    ctx.fillStyle = PAL.goldLight;
    ctx.fillRect(px + 5, py + 5, 6, 1);
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(px + 5, py + 7, 6, 2);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 7, py + 12, 2, 3);
    return;
  }

  if (role === 'GYM_STATUE') {
    const sparkle = Math.floor(animTime * 4) % 2 === 0;
    // Two-tier stepped octagonal pedestal + golden crest/crystal relic on top cap
    pxSteppedOctagonPedestal(ctx, px, py, PAL.white, PAL.cream, PAL.creamDark, PAL.slate, PAL.inkMid, PAL.inkMid);
    pxConvexDome(
      ctx,
      px + 4,
      py - 2,
      8,
      7,
      sparkle ? PAL.goldLight : PAL.goldMid,
      PAL.white,
      PAL.goldDeep,
      PAL.white
    );
    return;
  }

  if (role === 'STARTER_ORB' || role === 'ITEM_ORB') {
    const isStarter = role === 'STARTER_ORB';
    const orbBounce = Math.floor(animTime * 4 + px) % 2 === 0 ? 0 : -1;
    // Chamfered octagonal display plinth pad + grounding shadow
    ctx.fillStyle = 'rgba(36, 34, 52, 0.26)';
    ctx.fillRect(px + 3, py + 13, 10, 2);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py + 10, 8, 4);
    ctx.fillRect(px + 3, py + 11, 10, 2);
    ctx.fillStyle = PAL.creamDark;
    ctx.fillRect(px + 4, py + 11, 8, 1);
    ctx.fillStyle = PAL.slate;
    ctx.fillRect(px + 4, py + 12, 8, 1);
    // Stepped circular plump glossy orb!
    pxConvexDome(
      ctx,
      px + 3,
      py + 2 + orbBounce,
      10,
      10,
      isStarter ? PAL.redMid : PAL.goldMid,
      isStarter ? PAL.redLight : PAL.goldLight,
      isStarter ? PAL.redDeep : PAL.goldDeep,
      PAL.white
    );
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(px + 5, py + 8 + orbBounce, 6, 2);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py + 7 + orbBounce, 8, 1);
    pxRoundBox(ctx, px + 6, py + 6 + orbBounce, 4, 3, PAL.ink);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(px + 7, py + 7 + orbBounce, 2, 1);
    return;
  }

  const palettes: Record<
    string,
    {
      hat: string;
      hatHi: string;
      hatShadow: string;
      hair: string;
      shirt: string;
      shirtShadow: string;
      pants: string;
    }
  > = {
    PLAYER: {
      hat: '#42C848',
      hatHi: PAL.greenHighlight,
      hatShadow: PAL.greenDeep,
      hair: PAL.goldLight,
      shirt: '#32A842',
      shirtShadow: PAL.greenDeep,
      pants: PAL.timberDark,
    },
    PROF: {
      hat: PAL.timberLight,
      hatHi: PAL.cream,
      hatShadow: PAL.timberMid,
      hair: PAL.creamDark,
      shirt: PAL.cream,
      shirtShadow: PAL.creamDark,
      pants: PAL.inkMid,
    },
    NURSE: {
      hat: PAL.redMid,
      hatHi: PAL.redLight,
      hatShadow: PAL.redDeep,
      hair: PAL.pinkMid,
      shirt: PAL.cream,
      shirtShadow: PAL.pinkLight,
      pants: PAL.redDeep,
    },
    CLERK: {
      hat: PAL.blueMid,
      hatHi: PAL.blueLight,
      hatShadow: PAL.blueDeep,
      hair: PAL.inkMid,
      shirt: PAL.blueMid,
      shirtShadow: PAL.blueDeep,
      pants: PAL.ink,
    },
    RIVAL: {
      hat: PAL.lavenderMid,
      hatHi: PAL.lavenderLight,
      hatShadow: PAL.lavenderDeep,
      hair: PAL.goldMid,
      shirt: PAL.redMid,
      shirtShadow: PAL.redDeep,
      pants: PAL.ink,
    },
    GIRL: {
      hat: PAL.goldMid,
      hatHi: PAL.goldLight,
      hatShadow: PAL.goldDeep,
      hair: PAL.timberMid,
      shirt: PAL.redLight,
      shirtShadow: PAL.redMid,
      pants: PAL.blueDeep,
    },
    BOY: {
      hat: PAL.blueMid,
      hatHi: PAL.blueLight,
      hatShadow: PAL.blueDeep,
      hair: PAL.timberDark,
      shirt: PAL.goldMid,
      shirtShadow: PAL.goldDeep,
      pants: PAL.inkMid,
    },
    GYM_LEADER: {
      hat: PAL.redMid,
      hatHi: PAL.goldLight,
      hatShadow: PAL.redDeep,
      hair: PAL.goldMid,
      shirt: PAL.redDeep,
      shirtShadow: PAL.ink,
      pants: PAL.ink,
    },
    TINY_SPRITE: {
      hat: PAL.redMid,
      hatHi: PAL.cream,
      hatShadow: PAL.redDeep,
      hair: PAL.greenBright,
      shirt: PAL.greenMid,
      shirtShadow: PAL.greenDeep,
      pants: PAL.timberDark,
    },
  };

  const p = palettes[role] ?? palettes.BOY;

  // Symmetric squash-and-stretch cycle around foot anchor
  const phase = animTime * 4.8 + (px + py) * 0.08;
  const wave = Math.sin(phase);
  let squashX = 1;
  let squashY = 1;
  if (walkPhase > 0) {
    const strideLift = Math.sin(walkPhase * Math.PI) - 0.35; // negative on plant, positive at mid-stride
    squashX = 1 - strideLift * 0.065;
    squashY = 1 + strideLift * 0.065;
  } else {
    squashX = 1 + wave * 0.032;
    squashY = 1 - wave * 0.032;
  }
  squashX *= extraScaleX;
  squashY *= extraScaleY;

  // Soft rounded oval ground shadow
  ctx.fillStyle = PAL.inkMid;
  if (walkFrame > 0) {
    ctx.fillRect(px + 5, py + 13, 6, 2);
    ctx.fillRect(px + 4, py + 13, 8, 1);
  } else {
    ctx.fillRect(px + 4, py + 13, 8, 2);
    ctx.fillRect(px + 3, py + 13, 10, 1);
  }

  ctx.save();
  ctx.translate(px + 8, py + 15);
  ctx.scale(squashX, squashY);
  ctx.translate(-(px + 8), -(py + 15));

  const stepBob = walkFrame > 0 ? -1 : 0;
  const isSide = dir === 'LEFT' || dir === 'RIGHT';

  // Plump rounded stubby boots with soft stride separation
  ctx.fillStyle = PAL.ink;
  if (isSide && walkFrame > 0) {
    ctx.fillRect(px + 4, py + 11, 8, 4);
  } else {
    ctx.fillRect(px + 5, py + 11, 6, 4);
  }
  ctx.fillStyle = p.pants;
  if (isSide) {
    if (walkFrame === 1) {
      ctx.fillRect(px + 4, py + 11, 2, 3);
      ctx.fillRect(px + 10, py + 12, 2, 2);
    } else if (walkFrame === 2) {
      ctx.fillRect(px + 4, py + 12, 2, 2);
      ctx.fillRect(px + 10, py + 11, 2, 3);
    } else {
      ctx.fillRect(px + 6, py + 12, 4, 2);
    }
  } else if (walkFrame === 1) {
    ctx.fillRect(px + 5, py + 11, 2, 3);
    ctx.fillRect(px + 9, py + 11, 2, 2);
  } else if (walkFrame === 2) {
    ctx.fillRect(px + 5, py + 11, 2, 2);
    ctx.fillRect(px + 9, py + 11, 2, 3);
  } else {
    ctx.fillRect(px + 5, py + 12, 2, 2);
    ctx.fillRect(px + 9, py + 12, 2, 2);
  }

  // Plump, convex rounded chubby torso
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(px + 4, py + 8 + stepBob, 8, 5);
  ctx.fillRect(px + 3, py + 9 + stepBob, 10, 3);
  ctx.fillStyle = p.shirt;
  ctx.fillRect(px + 4, py + 9 + stepBob, 8, 3);
  ctx.fillRect(px + 5, py + 8 + stepBob, 6, 4);
  // Convex belly highlight & bottom rim shade
  ctx.fillStyle = p.hatHi;
  ctx.fillRect(px + 5, py + 9 + stepBob, 2, 1);
  ctx.fillStyle = p.shirtShadow;
  ctx.fillRect(px + 5, py + 11 + stepBob, 6, 1);
  if (role === 'PLAYER') {
    ctx.fillStyle = PAL.timberDark;
    ctx.fillRect(px + 5, py + 10 + stepBob, 6, 1);
    ctx.fillStyle = PAL.goldLight;
    ctx.fillRect(px + 7, py + 10 + stepBob, 2, 1);
  }

  // Cute round mitten hands swinging gently
  const armOffset = walkFrame === 1 ? 1 : walkFrame === 2 ? -1 : 0;
  if (isSide) {
    const sideArmX = px + 7 + (dir === 'LEFT' ? -armOffset : armOffset);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(sideArmX, py + 9 + stepBob, 3, 3);
    ctx.fillStyle = PAL.skin;
    ctx.fillRect(sideArmX + 1, py + 10 + stepBob, 2, 1);
  } else {
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 2, py + 9 + stepBob + armOffset, 2, 3);
    ctx.fillRect(px + 12, py + 9 + stepBob - armOffset, 2, 3);
    ctx.fillStyle = PAL.skin;
    ctx.fillRect(px + 2, py + 10 + stepBob + armOffset, 2, 1);
    ctx.fillRect(px + 12, py + 10 + stepBob - armOffset, 2, 1);
  }

  // Rounded flowing Minish cap droplet tail
  const capFlutter = walkFrame > 0 ? (walkFrame === 1 ? -1 : 1) : 0;
  if (role === 'PLAYER' || role === 'TINY_SPRITE') {
    ctx.fillStyle = PAL.ink;
    if (dir === 'LEFT') {
      ctx.fillRect(px + 12, py - 3 + stepBob + capFlutter, 4, 4);
      ctx.fillRect(px + 13, py - 2 + stepBob + capFlutter, 4, 2);
      ctx.fillStyle = p.hat;
      ctx.fillRect(px + 12, py - 2 + stepBob + capFlutter, 4, 2);
    } else if (dir === 'RIGHT') {
      ctx.fillRect(px, py - 3 + stepBob + capFlutter, 4, 4);
      ctx.fillRect(px - 1, py - 2 + stepBob + capFlutter, 4, 2);
      ctx.fillStyle = p.hat;
      ctx.fillRect(px, py - 2 + stepBob + capFlutter, 4, 2);
    } else if (dir === 'UP') {
      ctx.fillRect(px + 5, py + 2 + stepBob + capFlutter, 6, 5);
      ctx.fillRect(px + 6, py + 6 + stepBob + capFlutter, 4, 2);
      ctx.fillStyle = p.hat;
      ctx.fillRect(px + 6, py + 3 + stepBob + capFlutter, 4, 4);
    }
  }

  // Stepped circled bubble head outline (rounded top crown, plump cheeks, soft curved chin!)
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(px + 5, py - 5 + stepBob, 6, 1);
  ctx.fillRect(px + 3, py - 4 + stepBob, 10, 2);
  ctx.fillRect(px + 1, py - 2 + stepBob, 14, 7);
  ctx.fillRect(px + 2, py + 5 + stepBob, 12, 2);
  ctx.fillRect(px + 4, py + 7 + stepBob, 8, 1);

  // Convex plump face skin fill
  ctx.fillStyle = PAL.skin;
  ctx.fillRect(px + 2, py - 1 + stepBob, 12, 6);
  ctx.fillRect(px + 3, py + 5 + stepBob, 10, 1);
  ctx.fillRect(px + 5, py + 6 + stepBob, 6, 1);
  // Soft convex lower cheek rim shadow
  ctx.fillStyle = PAL.skinShadow;
  ctx.fillRect(px + 4, py + 6 + stepBob, 8, 1);
  ctx.fillRect(px + 2, py + 4 + stepBob, 1, 2);
  ctx.fillRect(px + 13, py + 4 + stepBob, 1, 2);

  // Convex rounded cap / hair dome with glossy upper-left highlight crescent
  ctx.fillStyle = p.hat;
  ctx.fillRect(px + 5, py - 4 + stepBob, 6, 4);
  ctx.fillRect(px + 3, py - 3 + stepBob, 10, 3);
  ctx.fillRect(px + 2, py - 1 + stepBob, 12, 2);
  // Convex specular crest + white gleam dot
  ctx.fillStyle = p.hatHi;
  ctx.fillRect(px + 5, py - 4 + stepBob, 5, 1);
  ctx.fillRect(px + 4, py - 3 + stepBob, 6, 2);
  ctx.fillStyle = PAL.white;
  ctx.fillRect(px + 4, py - 3 + stepBob, 2, 1);
  // Arched lower cap brim shadow
  ctx.fillStyle = p.hatShadow;
  ctx.fillRect(px + 2, py + stepBob, 12, 1);

  if (role === 'TINY_SPRITE') {
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(px + 4, py - 2 + stepBob, 2, 2);
    ctx.fillRect(px + 10, py - 2 + stepBob, 2, 1);
  } else if (role === 'PLAYER' && dir === 'DOWN') {
    ctx.fillStyle = p.hair;
    ctx.fillRect(px + 4, py + stepBob, 8, 2);
    ctx.fillStyle = PAL.goldMid;
    ctx.fillRect(px + 7, py + 1 + stepBob, 2, 1);
  }

  // Expressive cute rounded face: shiny 2x3 eyes + rosy cheeks + tiny smile
  if (dir === 'DOWN') {
    // Shiny dark oval eyes
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py + 1 + stepBob, 2, 3);
    ctx.fillRect(px + 10, py + 1 + stepBob, 2, 3);
    // Crisp white upper-left catchlights
    ctx.fillStyle = PAL.white;
    ctx.fillRect(px + 4, py + 1 + stepBob, 1, 1);
    ctx.fillRect(px + 10, py + 1 + stepBob, 1, 1);
    ctx.fillStyle = PAL.waterFoam;
    ctx.fillRect(px + 5, py + 3 + stepBob, 1, 1);
    ctx.fillRect(px + 11, py + 3 + stepBob, 1, 1);
    // Cute rosy cheeks
    ctx.fillStyle = PAL.pinkMid;
    ctx.fillRect(px + 2, py + 4 + stepBob, 2, 1);
    ctx.fillRect(px + 12, py + 4 + stepBob, 2, 1);
    ctx.fillStyle = PAL.pinkLight;
    ctx.fillRect(px + 3, py + 4 + stepBob, 1, 1);
    ctx.fillRect(px + 12, py + 4 + stepBob, 1, 1);
    // Tiny gentle smile
    ctx.fillStyle = PAL.inkMid;
    ctx.fillRect(px + 7, py + 5 + stepBob, 2, 1);
    // Side hair curls
    ctx.fillStyle = p.hair;
    ctx.fillRect(px + 2, py + 1 + stepBob, 1, 2);
    ctx.fillRect(px + 13, py + 1 + stepBob, 1, 2);
  } else if (dir === 'UP') {
    ctx.fillStyle = p.hair;
    ctx.fillRect(px + 2, py + stepBob, 12, 5);
    ctx.fillRect(px + 4, py + 5 + stepBob, 8, 2);
  } else if (dir === 'LEFT') {
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py + 1 + stepBob, 2, 3);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(px + 4, py + 1 + stepBob, 1, 1);
    ctx.fillStyle = PAL.pinkMid;
    ctx.fillRect(px + 5, py + 4 + stepBob, 2, 1);
    ctx.fillStyle = p.hair;
    ctx.fillRect(px + 9, py + stepBob, 5, 5);
    ctx.fillRect(px + 10, py + 5 + stepBob, 3, 1);
  } else if (dir === 'RIGHT') {
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 10, py + 1 + stepBob, 2, 3);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(px + 10, py + 1 + stepBob, 1, 1);
    ctx.fillStyle = PAL.pinkMid;
    ctx.fillRect(px + 9, py + 4 + stepBob, 2, 1);
    ctx.fillStyle = p.hair;
    ctx.fillRect(px + 2, py + stepBob, 5, 5);
    ctx.fillRect(px + 3, py + 5 + stepBob, 3, 1);
  }

  ctx.restore();
}

// Original Storybook GBA Creatures:
// Clean dark outlines, 2-3 shades per color, large heads, short bodies,
// small simple faces, expressive squash-and-stretch animation!
export function drawMonsterSprite(
  ctx: CanvasRenderingContext2D,
  speciesId: string,
  cx: number,
  cy: number,
  scale = 4,
  isBack = false,
  animTime = 0
): void {
  const sp = SPECIES[speciesId];
  if (!sp) return;
  const pal = sp.palette;

  const wave = Math.sin(animTime * 4.8);
  const sx = 1 + wave * 0.055;
  const sy = 1 - wave * 0.055;

  // Soft oval shadow stays flat on ground
  ctx.fillStyle = PAL.inkMid;
  ctx.fillRect(Math.round(cx - 5 * scale), Math.round(cy + 9 * scale), 10 * scale, 1 * scale);
  ctx.fillRect(Math.round(cx - 7 * scale), Math.round(cy + 10 * scale), 14 * scale, 1 * scale);
  ctx.fillRect(Math.round(cx - 5 * scale), Math.round(cy + 11 * scale), 10 * scale, 1 * scale);

  ctx.save();
  ctx.translate(cx, cy + 10 * scale);
  ctx.scale(sx, sy);
  ctx.translate(-cx, -(cy + 10 * scale));

  const ox = Math.round(cx - 12 * scale);
  const oy = Math.round(cy - 12 * scale);
  const p = (gx: number, gy: number, gw: number, gh: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(ox + gx * scale, oy + gy * scale, gw * scale, gh * scale);
  };

  // Stepped rounded bubble helper for convex silhouettes
  const roundBox = (gx: number, gy: number, gw: number, gh: number, color: string) => {
    p(gx + 2, gy, Math.max(1, gw - 4), gh, color);
    p(gx + 1, gy + 1, Math.max(1, gw - 2), Math.max(1, gh - 2), color);
    if (gh >= 5) {
      p(gx, gy + 2, gw, gh - 4, color);
    }
  };

  const convexDome = (
    gx: number,
    gy: number,
    gw: number,
    gh: number,
    main: string,
    hi: string,
    belly?: string
  ) => {
    roundBox(gx, gy, gw, gh, PAL.ink);
    roundBox(gx + 1, gy + 1, gw - 2, gh - 2, main);
    // Upper-left convex sheen + specular catchlight
    p(gx + 3, gy + 1, Math.max(2, Math.floor((gw - 4) * 0.55)), 1, hi);
    p(gx + 2, gy + 2, Math.max(2, Math.floor((gw - 4) * 0.45)), 2, hi);
    p(gx + 3, gy + 2, 1, 1, PAL.white);
    if (belly && gh >= 7) {
      p(gx + 3, gy + gh - 4, Math.max(2, gw - 6), 2, belly);
      p(gx + 4, gy + gh - 3, Math.max(2, gw - 8), 2, belly);
    }
  };

  const drawSimpleFace = (lx: number, rx: number, ey: number, mouthX: number) => {
    if (isBack) return;
    p(lx, ey, 2, 3, PAL.ink);
    p(rx, ey, 2, 3, PAL.ink);
    p(lx, ey, 1, 1, PAL.white);
    p(rx, ey, 1, 1, PAL.white);
    p(lx + 1, ey + 2, 1, 1, PAL.waterFoam);
    p(rx + 1, ey + 2, 1, 1, PAL.waterFoam);
    p(lx - 1, ey + 2, 2, 1, PAL.pinkMid);
    p(rx + 1, ey + 2, 2, 1, PAL.pinkMid);
    p(mouthX, ey + 3, 2, 1, PAL.inkMid);
  };

  switch (sp.shape) {
    case 'FOX':
    case 'LION': {
      const big = sp.shape === 'LION';
      const flick = Math.floor(animTime * 7) % 2;
      roundBox(16, 12 - flick, 5, 6, PAL.ink);
      roundBox(17, 13 - flick, 3, 4, pal.secondary);
      p(18, 12 - flick, 1, 2, PAL.white);
      p(18, 11 - flick, 2, 2, pal.accent);
      // Rounded fluffy ears
      roundBox(5, 2, 4, 5, PAL.ink);
      p(6, 3, 2, 3, pal.primary);
      p(6, 4, 1, 2, PAL.pinkMid);
      roundBox(14, 2, 4, 5, PAL.ink);
      p(15, 3, 2, 3, pal.primary);
      p(16, 4, 1, 2, PAL.pinkMid);
      if (big) {
        roundBox(4, 5, 16, 12, PAL.ink);
        roundBox(5, 6, 14, 10, pal.secondary);
        roundBox(7, 4, 10, 4, pal.accent);
      }
      // Plump rounded body & little paws
      convexDome(7, 13, 10, 8, pal.primary, pal.secondary, pal.accent);
      roundBox(8, 19, 3, 3, PAL.ink);
      p(9, 19, 1, 2, pal.primary);
      roundBox(13, 19, 3, 3, PAL.ink);
      p(14, 19, 1, 2, pal.primary);
      // Large rounded convex head
      convexDome(5, 5, 14, 10, pal.primary, pal.secondary);
      drawSimpleFace(8, 13, 8, 11);
      break;
    }

    case 'FIN':
    case 'SERPENT': {
      const tall = sp.shape === 'SERPENT';
      roundBox(16, 14, 6, 6, PAL.ink);
      roundBox(17, 15, 4, 4, pal.secondary);
      roundBox(10, 2, 4, 4, PAL.ink);
      p(11, 3, 2, 2, pal.secondary);
      convexDome(7, tall ? 12 : 13, 10, tall ? 8 : 7, pal.primary, pal.secondary, pal.accent);
      convexDome(5, 5, 14, 10, pal.primary, pal.secondary);
      // Rounded cheek fins
      p(3, 9, 2, 3, PAL.ink);
      p(4, 9, 2, 3, pal.secondary);
      p(19, 9, 2, 3, PAL.ink);
      p(18, 9, 2, 3, pal.secondary);
      drawSimpleFace(8, 13, 8, 11);
      break;
    }

    case 'SPROUT':
    case 'BEAST': {
      const big = sp.shape === 'BEAST';
      roundBox(8, 2, 8, 4, PAL.ink);
      roundBox(9, 3, 6, 2, pal.secondary);
      if (big) {
        roundBox(9, 0, 6, 4, PAL.ink);
        p(10, 1, 4, 2, pal.accent);
      }
      convexDome(6, 13, 12, 8, pal.primary, pal.secondary, pal.accent);
      convexDome(5, 5, 14, 10, pal.primary, pal.secondary);
      roundBox(7, 19, 3, 3, PAL.ink);
      p(8, 19, 1, 2, pal.primary);
      roundBox(14, 19, 3, 3, PAL.ink);
      p(15, 19, 1, 2, pal.primary);
      drawSimpleFace(8, 14, 8, 11);
      break;
    }

    case 'RODENT':
    case 'SPARK': {
      roundBox(16, 10, 5, 7, PAL.ink);
      roundBox(17, 11, 3, 5, pal.secondary);
      // Tall rounded bunny/mouse ears
      roundBox(6, 1, 4, 6, PAL.ink);
      p(7, 2, 2, 4, pal.secondary);
      roundBox(14, 1, 4, 6, PAL.ink);
      p(15, 2, 2, 4, pal.secondary);
      // One plump rounded chubby body-head dome
      convexDome(5, 6, 14, 14, pal.primary, pal.secondary, pal.accent);
      roundBox(7, 18, 3, 3, PAL.ink);
      p(8, 19, 1, 1, pal.secondary);
      roundBox(14, 18, 3, 3, PAL.ink);
      p(15, 19, 1, 1, pal.secondary);
      drawSimpleFace(8, 13, 10, 11);
      break;
    }

    case 'BIRD':
    case 'FLAME_BOSS': {
      const flap = Math.floor(animTime * 6) % 2;
      roundBox(2, 11 - flap, 5, 5, PAL.ink);
      roundBox(3, 12 - flap, 3, 3, pal.secondary);
      roundBox(17, 11 - flap, 5, 5, PAL.ink);
      roundBox(18, 12 - flap, 3, 3, pal.secondary);
      roundBox(10, 2, 4, 4, PAL.ink);
      p(11, 3, 2, 2, pal.accent);
      convexDome(6, 5, 12, 14, pal.primary, pal.secondary, pal.accent);
      p(9, 19, 2, 3, pal.accent);
      p(13, 19, 2, 3, pal.accent);
      drawSimpleFace(8, 13, 8, 11);
      if (!isBack) {
        p(11, 11, 2, 2, PAL.goldMid);
        p(11, 11, 1, 1, PAL.white);
      }
      break;
    }

    case 'ROCK': {
      roundBox(9, 3, 6, 4, PAL.ink);
      p(10, 4, 4, 2, pal.accent);
      convexDome(5, 6, 14, 13, pal.primary, pal.secondary, pal.accent);
      roundBox(7, 18, 4, 4, PAL.ink);
      p(8, 19, 2, 2, pal.primary);
      roundBox(13, 18, 4, 4, PAL.ink);
      p(14, 19, 2, 2, pal.primary);
      drawSimpleFace(8, 14, 10, 11);
      break;
    }

    case 'BUG': {
      const buzz = Math.floor(animTime * 10) % 2;
      roundBox(2, 6 + buzz, 6, 5, PAL.ink);
      roundBox(3, 7 + buzz, 4, 3, PAL.white);
      roundBox(16, 6 + buzz, 6, 5, PAL.ink);
      roundBox(17, 7 + buzz, 4, 3, PAL.white);
      p(8, 3, 2, 3, PAL.ink);
      p(8, 2, 2, 2, pal.accent);
      p(14, 3, 2, 3, PAL.ink);
      p(14, 2, 2, 2, pal.accent);
      convexDome(6, 6, 12, 13, pal.primary, pal.secondary, pal.accent);
      drawSimpleFace(8, 13, 9, 11);
      break;
    }
  }

  ctx.restore();
}

export function drawWaterReflection(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tintColor: string,
  animTime: number
): void {
  const px = Math.round(x);
  const py = Math.round(y);
  const shimmer = Math.sin(animTime * 4 + px * 0.2) > 0 ? 1 : 0;

  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = tintColor;
  ctx.fillRect(px + 3 + shimmer, py + 15, 10, 3);
  ctx.fillRect(px + 4 - shimmer, py + 18, 8, 3);
  ctx.fillRect(px + 5 + shimmer, py + 21, 6, 2);
  ctx.fillStyle = PAL.waterFoam;
  ctx.fillRect(px + 2 + shimmer, py + 14, 12, 1);
  ctx.restore();
}

export function drawEmoteBubble(
  ctx: CanvasRenderingContext2D,
  emote: 'ZZZ' | '?' | '!' | 'WORRY' | 'HEART',
  x: number,
  y: number,
  animTime: number
): void {
  const px = Math.round(x);
  const py = Math.round(y);

  if (emote === 'ZZZ') {
    const cycle = (animTime * 0.9) % 1;
    const z1y = py - 2 - Math.round(cycle * 6);
    const z2y = py - 7 - Math.round(((cycle + 0.45) % 1) * 5);
    ctx.fillStyle = PAL.inkMid;
    ctx.fillRect(px + 11, z1y, 4, 1);
    ctx.fillRect(px + 13, z1y + 1, 1, 1);
    ctx.fillRect(px + 12, z1y + 2, 1, 1);
    ctx.fillRect(px + 11, z1y + 3, 4, 1);
    ctx.fillRect(px + 14, z2y, 3, 1);
    ctx.fillRect(px + 15, z2y + 1, 1, 1);
    ctx.fillRect(px + 14, z2y + 2, 3, 1);
    return;
  }

  if (emote === '?') {
    const bob = Math.sin(animTime * 4) > 0 ? -1 : 0;
    pxRoundBox(ctx, px + 4, py - 11 + bob, 8, 9, PAL.ink);
    pxRoundBox(ctx, px + 5, py - 10 + bob, 6, 7, PAL.white);
    ctx.fillStyle = PAL.redMid;
    ctx.fillRect(px + 6, py - 9 + bob, 4, 2);
    ctx.fillRect(px + 9, py - 7 + bob, 1, 2);
    ctx.fillRect(px + 7, py - 6 + bob, 2, 1);
    ctx.fillRect(px + 7, py - 4 + bob, 2, 1);
    return;
  }

  const bob = Math.sin(animTime * 3.5) > 0 ? -1 : 0;
  pxRoundBox(ctx, px + 2, py - 16 + bob, 12, 11, PAL.ink);
  ctx.fillRect(px + 6, py - 5 + bob, 3, 2);
  pxRoundBox(ctx, px + 3, py - 15 + bob, 10, 9, PAL.white);
  ctx.fillRect(px + 7, py - 6 + bob, 1, 2);

  if (emote === 'WORRY') {
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py - 13 + bob, 2, 1);
    ctx.fillRect(px + 10, py - 13 + bob, 2, 1);
    ctx.fillRect(px + 5, py - 11 + bob, 1, 2);
    ctx.fillRect(px + 10, py - 11 + bob, 1, 2);
    ctx.fillRect(px + 6, py - 8 + bob, 4, 1);
  } else if (emote === '!') {
    ctx.fillStyle = PAL.redMid;
    ctx.fillRect(px + 7, py - 14 + bob, 2, 5);
    ctx.fillRect(px + 7, py - 8 + bob, 2, 2);
  } else if (emote === 'HEART') {
    ctx.fillStyle = PAL.redMid;
    ctx.fillRect(px + 5, py - 13 + bob, 2, 2);
    ctx.fillRect(px + 9, py - 13 + bob, 2, 2);
    ctx.fillRect(px + 5, py - 11 + bob, 6, 2);
    ctx.fillRect(px + 7, py - 9 + bob, 2, 1);
  }
}

export function drawOverworldCritter(
  ctx: CanvasRenderingContext2D,
  speciesId: string,
  dir: Direction,
  x: number,
  y: number,
  animTime: number,
  behavior: 'SLEEP' | 'SWIM' | 'IDLE' | 'PERCH' = 'IDLE',
  walkFrame = 0
): void {
  const sp = SPECIES[speciesId];
  if (!sp) return;
  const pal = sp.palette;
  const px = Math.round(x);
  const py = Math.round(y);
  const breath = Math.sin(animTime * (behavior === 'SLEEP' ? 2.2 : 5.2) + px * 0.15);
  const stepBob = walkFrame > 0 ? -1 : breath > 0.55 ? -1 : 0;

  if (behavior === 'SWIM') {
    const pulse = Math.floor(animTime * 3.5) % 2;
    ctx.fillStyle = PAL.waterFoam;
    ctx.fillRect(px + 1 - pulse, py + 12, 14 + pulse * 2, 1);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(px + 3 + pulse, py + 14, 10 - pulse * 2, 1);
  } else {
    ctx.fillStyle = PAL.inkMid;
    ctx.fillRect(px + 3, py + 13, 10, 2);
  }

  if (behavior === 'SLEEP') {
    const puff = breath > 0.3 ? 1 : 0;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 1, py + 4 - puff, 14, 10 + puff);
    ctx.fillRect(px + 3, py + 2 - puff, 10, 12 + puff);
    ctx.fillStyle = pal.primary;
    ctx.fillRect(px + 2, py + 5 - puff, 12, 8 + puff);
    ctx.fillRect(px + 4, py + 3 - puff, 8, 10 + puff);
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(px + 5, py + 6 - puff, 7, 6);
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(px + 4, py + 3 - puff, 5, 2);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py + 7 - puff, 2, 1);
    ctx.fillRect(px + 9, py + 7 - puff, 2, 1);
    ctx.fillRect(px + 6, py + 9 - puff, 3, 1);
    return;
  }

  const swimClip = behavior === 'SWIM' ? 2 : 0;
  // Soft rounded ears / crest
  ctx.fillStyle = PAL.ink;
  if (sp.shape === 'BIRD' || sp.shape === 'FLAME_BOSS') {
    ctx.fillRect(px + 6, py + stepBob, 4, 3);
  } else {
    ctx.fillRect(px + 3, py + 1 + stepBob, 3, 3);
    ctx.fillRect(px + 10, py + 1 + stepBob, 3, 3);
  }
  ctx.fillStyle = pal.secondary;
  ctx.fillRect(px + 4, py + 1 + stepBob, 1, 2);
  ctx.fillRect(px + 11, py + 1 + stepBob, 1, 2);

  // Plump circular stepped critter body
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(px + 5, py + 2 + stepBob, 6, 11 - swimClip);
  ctx.fillRect(px + 3, py + 3 + stepBob, 10, 9 - swimClip);
  ctx.fillRect(px + 2, py + 5 + stepBob, 12, 6 - swimClip);

  ctx.fillStyle = pal.primary;
  ctx.fillRect(px + 5, py + 3 + stepBob, 6, 9 - swimClip);
  ctx.fillRect(px + 4, py + 4 + stepBob, 8, 7 - swimClip);
  ctx.fillRect(px + 3, py + 5 + stepBob, 10, 5 - swimClip);

  // Convex dome sheen & glossy highlight
  ctx.fillStyle = pal.secondary;
  ctx.fillRect(px + 5, py + 3 + stepBob, 5, 2);
  ctx.fillStyle = PAL.white;
  ctx.fillRect(px + 5, py + 3 + stepBob, 2, 1);

  if (swimClip === 0) {
    ctx.fillStyle = pal.accent;
    ctx.fillRect(px + 5, py + 9 + stepBob, 6, 2);
    const stepL = walkFrame === 1 ? -1 : 0;
    const stepR = walkFrame === 2 ? -1 : 0;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py + 12 + stepL, 3, 2);
    ctx.fillRect(px + 9, py + 12 + stepR, 3, 2);
  }

  if (dir === 'DOWN') {
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py + 5 + stepBob, 2, 3);
    ctx.fillRect(px + 10, py + 5 + stepBob, 2, 3);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(px + 4, py + 5 + stepBob, 1, 1);
    ctx.fillRect(px + 10, py + 5 + stepBob, 1, 1);
    ctx.fillStyle = PAL.pinkMid;
    ctx.fillRect(px + 3, py + 8 + stepBob, 2, 1);
    ctx.fillRect(px + 11, py + 8 + stepBob, 2, 1);
  } else if (dir === 'LEFT') {
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 4, py + 5 + stepBob, 2, 3);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(px + 4, py + 5 + stepBob, 1, 1);
    ctx.fillStyle = PAL.pinkMid;
    ctx.fillRect(px + 5, py + 8 + stepBob, 2, 1);
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(px + 12, py + 7 + stepBob, 3, 3);
  } else if (dir === 'RIGHT') {
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(px + 10, py + 5 + stepBob, 2, 3);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(px + 10, py + 5 + stepBob, 1, 1);
    ctx.fillStyle = PAL.pinkMid;
    ctx.fillRect(px + 9, py + 8 + stepBob, 2, 1);
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(px + 1, py + 7 + stepBob, 3, 3);
  } else {
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(px + 6, py + 7 + stepBob, 4, 4);
  }
}
