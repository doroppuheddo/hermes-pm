import { CHAR_TO_TILE } from '../data/maps';
import { isSameBuildingFamily } from '../data/props';
import { Direction, MapDefinition, MapPropInstance, TileType } from '../types';
import { PAL } from './palette';

function r(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Stepped circular/pill pixel silhouette helper (rounded 1px-2px stepped corners).
 */
function roundBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  if (w <= 2 || h <= 2) {
    r(ctx, x, y, w, h, color);
    return;
  }
  const c2 = w >= 8 && h >= 8 ? 2 : 1;
  r(ctx, x + c2, y, w - c2 * 2, h, color);
  r(ctx, x + 1, y + 1, w - 2, h - 2, color);
  if (h >= 5) {
    r(ctx, x, y + c2, w, h - c2 * 2, color);
  }
}

/**
 * Plump convex 3D bubble with dark outline, deep lower-right rim shade,
 * upper-left crescent dome highlight, and glossy specular shine dot.
 */
function convexDome(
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
  roundBox(ctx, x, y, w, h, PAL.ink);
  roundBox(ctx, x + 1, y + 1, w - 2, h - 2, deep ?? mid);
  if (deep) {
    roundBox(ctx, x + 1, y + 1, Math.max(2, w - 3), Math.max(2, h - 3), mid);
  }
  const hiW = Math.max(2, Math.floor((w - 4) * 0.58));
  const hiH = Math.max(1, Math.floor((h - 4) * 0.35));
  r(ctx, x + 3, y + 1, hiW, 1, hi);
  r(ctx, x + 2, y + 2, Math.max(2, hiW - 1), hiH, hi);
  if (w >= 6 && h >= 5) {
    r(ctx, x + 3, y + 2, w >= 12 ? 2 : 1, 1, shine);
  }
}

/**
 * Bold 2x2 (32x32 + crown overhang) Storybook Tree.
 * Reshaped into plump overlapping stepped-circle foliage puffs with glossy convex domes.
 */
export function drawBoldTree32(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  animTime: number
): void {
  const sway = Math.sin(animTime * 2.1 + sx * 0.05) > 0.55 ? 1 : 0;

  // Clean grass base + soft circular ground shadow
  r(ctx, sx, sy, 32, 32, PAL.greenBright);
  roundBox(ctx, sx + 4, sy + 26, 24, 5, PAL.greenMid);
  roundBox(ctx, sx + 7, sy + 27, 18, 3, PAL.greenDeep);

  // Plump rounded tapered trunk
  roundBox(ctx, sx + 10, sy + 19, 12, 11, PAL.ink);
  roundBox(ctx, sx + 11, sy + 20, 10, 9, PAL.timberDark);
  roundBox(ctx, sx + 11, sy + 20, 7, 9, PAL.timberMid);
  r(ctx, sx + 12, sy + 21, 2, 6, PAL.timberLight);

  // Lower plump side leaf domes (left & right scalloped puffs)
  convexDome(ctx, sx + 1, sy + 10, 17, 14, PAL.greenMid, PAL.greenBright, PAL.greenDeep, PAL.greenHighlight);
  convexDome(ctx, sx + 14, sy + 10, 17, 14, PAL.greenMid, PAL.greenBright, PAL.greenDeep, PAL.greenHighlight);

  // Central plump belly puff
  convexDome(ctx, sx + 5, sy + 5, 22, 16, PAL.greenMid, PAL.greenHighlight, PAL.greenDeep, PAL.cream);

  // Top round storybook crown puff with upper-left specular sheen
  convexDome(
    ctx,
    sx + 8 + sway,
    sy - 4,
    16,
    13,
    PAL.greenBright,
    PAL.greenHighlight,
    PAL.greenMid,
    PAL.white
  );
  // Crisp little highlight leaf cluster
  r(ctx, sx + 11 + sway, sy - 1, 3, 2, PAL.white);
  r(ctx, sx + 5, sy + 13, 2, 1, PAL.cream);
}

/**
 * Bold 2x2 Giant Grassblade & Fiddlehead Fern Grove (Thumb-Size World).
 * Stepped tapered curved blades, plump circular fern spiral dome, and round glossy dewdrops.
 */
export function drawBoldGiantGrass32(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  animTime: number
): void {
  const sway = Math.round(Math.sin(animTime * 2.4 + sx * 0.08) * 1);

  r(ctx, sx, sy, 32, 32, PAL.greenMid);
  roundBox(ctx, sx + 2, sy + 25, 28, 7, PAL.greenDeep);

  // Left curved rounded grass frond
  roundBox(ctx, sx + 3, sy + 4, 10, 26, PAL.ink);
  roundBox(ctx, sx + 4 + sway, sy - 2, 8, 12, PAL.ink);
  roundBox(ctx, sx + 4 + sway, sy - 1, 6, 28, PAL.greenMid);
  roundBox(ctx, sx + 5 + sway, sy, 4, 24, PAL.greenBright);
  r(ctx, sx + 5 + sway, sy, 2, 14, PAL.greenHighlight);
  r(ctx, sx + 6 + sway, sy + 1, 1, 2, PAL.white);

  // Center tall plump arching spire
  roundBox(ctx, sx + 11, sy - 5, 10, 34, PAL.ink);
  roundBox(ctx, sx + 12 + sway, sy - 4, 8, 32, PAL.greenDeep);
  roundBox(ctx, sx + 12 + sway, sy - 4, 6, 30, PAL.greenBright);
  r(ctx, sx + 13 + sway, sy - 3, 3, 18, PAL.greenHighlight);
  r(ctx, sx + 14 + sway, sy - 2, 1, 3, PAL.white);

  // Right curled Minish fiddlehead fern bulb
  r(ctx, sx + 22 - sway, sy + 15, 6, 15, PAL.ink);
  r(ctx, sx + 23 - sway, sy + 15, 4, 14, PAL.greenMid);
  convexDome(
    ctx,
    sx + 19 - sway,
    sy + 6,
    12,
    11,
    PAL.greenBright,
    PAL.greenHighlight,
    PAL.greenMid,
    PAL.white
  );
  roundBox(ctx, sx + 23 - sway, sy + 10, 4, 4, PAL.ink);
  r(ctx, sx + 24 - sway, sy + 11, 2, 2, PAL.greenMid);

  // Plump circular glistening dewdrop
  roundBox(ctx, sx + 14 + sway, sy + 5, 5, 5, PAL.ink);
  roundBox(ctx, sx + 15 + sway, sy + 6, 3, 3, PAL.waterBright);
  r(ctx, sx + 15 + sway, sy + 6, 2, 1, PAL.waterFoam);
  r(ctx, sx + 15 + sway, sy + 6, 1, 1, PAL.white);
}

/**
 * Composite GBA Gen-3 + Minish Building Rule:
 * Auto-merges contiguous roof blocks into rounded-eave convex GBA roofs with specular highlights,
 * clinic/mart circular crests, and arched/rounded 3-pane blue windows.
 */
export function drawUnifiedBuildingTile(
  ctx: CanvasRenderingContext2D,
  map: MapDefinition,
  col: number,
  row: number,
  sx: number,
  sy: number,
  tileType: TileType
): void {
  const getAt = (c: number, rOff: number): TileType | null => {
    if (c < 0 || rOff < 0 || c >= map.width || rOff >= map.height) return null;
    return CHAR_TO_TILE[map.tiles[rOff]?.[c] ?? ''] ?? null;
  };

  const sameN = isSameBuildingFamily(tileType, getAt(col, row - 1));
  const sameS = isSameBuildingFamily(tileType, getAt(col, row + 1));
  const sameW = isSameBuildingFamily(tileType, getAt(col - 1, row));
  const sameE = isSameBuildingFamily(tileType, getAt(col + 1, row));

  const isRoof =
    tileType === 'ROOF_RED' ||
    tileType === 'ROOF_BLUE' ||
    tileType === 'ROOF_LAVENDER' ||
    tileType === 'MANOR_ROOF';

  if (isRoof) {
    const pal =
      tileType === 'ROOF_RED'
        ? { hi: PAL.redLight, mid: PAL.redMid, deep: PAL.redDeep }
        : tileType === 'ROOF_BLUE'
        ? { hi: PAL.blueLight, mid: PAL.blueMid, deep: PAL.blueDeep }
        : tileType === 'ROOF_LAVENDER'
        ? { hi: PAL.lavenderLight, mid: PAL.lavenderMid, deep: PAL.lavenderDeep }
        : { hi: PAL.slate, mid: PAL.lavenderDeep, deep: PAL.inkMid };

    // Base continuous rounded roof surface
    r(ctx, sx, sy, 16, 16, pal.mid);

    if (tileType === 'ROOF_BLUE') {
      // Plump rounded cobalt tiles with upper-left gleam
      for (let gx = 0; gx < 16; gx += 4) {
        r(ctx, sx + gx, sy, 1, 16, pal.deep);
        r(ctx, sx + gx + 1, sy + 1, 2, 3, pal.hi);
        r(ctx, sx + gx + 1, sy + 1, 1, 1, PAL.waterFoam);
        r(ctx, sx + gx + 1, sy + 9, 2, 3, pal.hi);
      }
      r(ctx, sx, sy + 7, 16, 1, pal.deep);
      r(ctx, sx, sy + 15, 16, 1, pal.deep);
    } else {
      // Rounded convex roof ribs with top-left highlight dots
      for (let rx = 0; rx < 16; rx += 4) {
        r(ctx, sx + rx, sy, 1, 16, pal.deep);
        r(ctx, sx + rx + 1, sy, 2, 16, pal.hi);
        r(ctx, sx + rx + 1, sy + 2, 1, 2, PAL.white);
      }
    }

    // Convex rounded upper ridge
    if (!sameN) {
      r(ctx, sx, sy, 16, 1, PAL.ink);
      r(ctx, sx, sy + 1, 16, 2, pal.hi);
      r(ctx, sx, sy + 3, 16, 1, PAL.creamDark);
      r(ctx, sx + 2, sy + 1, 5, 1, PAL.white);
    }

    // Rounded sloped eaves on outer left/right edges
    if (!sameW) {
      r(ctx, sx, sy, 1, 16, PAL.ink);
      r(ctx, sx + 1, sy, 2, 16, PAL.creamDark);
      r(ctx, sx + 1, sy + 2, 1, 10, PAL.white);
      r(ctx, sx + 3, sy, 1, 16, pal.deep);
    }
    if (!sameE) {
      r(ctx, sx + 15, sy, 1, 16, PAL.ink);
      r(ctx, sx + 13, sy, 2, 16, PAL.slate);
      r(ctx, sx + 12, sy, 1, 16, pal.deep);
    }

    // Step-bevel outer top roof corners onto grass behind!
    if (!sameN && !sameW) {
      r(ctx, sx, sy, 2, 2, PAL.greenBright);
      r(ctx, sx + 1, sy + 1, 2, 2, PAL.ink);
      r(ctx, sx + 2, sy + 2, 2, 2, pal.hi);
    }
    if (!sameN && !sameE) {
      r(ctx, sx + 14, sy, 2, 2, PAL.greenBright);
      r(ctx, sx + 13, sy + 1, 2, 2, PAL.ink);
      r(ctx, sx + 12, sy + 2, 2, 2, pal.deep);
    }

    // Scalloped lower eave lip + rounded corners
    if (!sameS) {
      r(ctx, sx, sy + 13, 16, 2, pal.deep);
      r(ctx, sx, sy + 14, 16, 1, PAL.creamDark);
      r(ctx, sx, sy + 15, 16, 1, PAL.ink);
      for (let ex = 0; ex < 16; ex += 4) {
        r(ctx, sx + ex + 1, sy + 13, 2, 1, pal.hi);
      }
    }

    // Circular plump emblem badge on southern roof edge above Clinic / Mart door!
    const hasDoorBelow = getAt(col, row + 2) === 'DOOR' || getAt(col, row + 3) === 'DOOR';
    if (!sameS && hasDoorBelow && (tileType === 'ROOF_RED' || tileType === 'ROOF_BLUE')) {
      roundBox(ctx, sx + 2, sy + 5, 12, 11, PAL.ink);
      roundBox(ctx, sx + 3, sy + 6, 10, 9, PAL.white);
      roundBox(
        ctx,
        sx + 5,
        sy + 8,
        6,
        5,
        tileType === 'ROOF_RED' ? PAL.redMid : PAL.blueMid
      );
      r(ctx, sx + 5, sy + 10, 6, 1, PAL.ink);
      r(ctx, sx + 7, sy + 9, 2, 3, PAL.white);
      r(ctx, sx + 4, sy + 7, 2, 1, PAL.waterFoam);
    }
    return;
  }

  if (tileType === 'WALL') {
    const northTile = getAt(col, row - 1);
    const northIsRoof =
      northTile === 'ROOF_RED' ||
      northTile === 'ROOF_BLUE' ||
      northTile === 'ROOF_LAVENDER' ||
      northTile === 'CHIMNEY';

    let scanRoof = northTile;
    if (scanRoof === 'WALL') scanRoof = getAt(col, row - 2);
    const isClinicOrMart = scanRoof === 'ROOF_RED' || scanRoof === 'ROOF_BLUE';

    r(ctx, sx, sy, 16, 16, isClinicOrMart ? '#EFF4F8' : PAL.cream);
    r(ctx, sx, sy + 12, 16, 3, PAL.creamDark);

    if (northIsRoof) {
      r(ctx, sx, sy, 16, 2, PAL.slate);
    }

    if (!sameW) {
      r(ctx, sx, sy, 1, 16, PAL.ink);
      r(ctx, sx + 1, sy, 2, 16, isClinicOrMart ? PAL.slate : PAL.timberMid);
      r(ctx, sx + 1, sy + 2, 1, 11, isClinicOrMart ? PAL.cream : PAL.timberLight);
      r(ctx, sx + 3, sy, 1, 16, PAL.ink);
    }
    if (!sameE) {
      r(ctx, sx + 15, sy, 1, 16, PAL.ink);
      r(ctx, sx + 13, sy, 2, 16, isClinicOrMart ? PAL.inkMid : PAL.timberDark);
      r(ctx, sx + 12, sy, 1, 16, PAL.ink);
    }

    if (!sameS) {
      r(ctx, sx, sy + 13, 16, 2, PAL.slate);
      r(ctx, sx, sy + 15, 16, 1, PAL.ink);
    }

    // Rounded convex 3-pane GBA casement windows with glossy shine!
    const southIsDoor = getAt(col, row + 1) === 'DOOR';
    if (sameW && sameE && !southIsDoor && col % 2 === 1 && (northIsRoof || sameS)) {
      roundBox(ctx, sx + 2, sy + 3, 12, 8, PAL.ink);
      roundBox(ctx, sx + 3, sy + 4, 10, 6, PAL.waterBright);
      r(ctx, sx + 4, sy + 5, 8, 4, '#6EB4F0');
      r(ctx, sx + 4, sy + 4, 3, 3, PAL.waterFoam);
      r(ctx, sx + 4, sy + 4, 1, 1, PAL.white);
      r(ctx, sx + 6, sy + 4, 1, 6, PAL.inkMid);
      r(ctx, sx + 9, sy + 4, 1, 6, PAL.inkMid);
      roundBox(ctx, sx + 2, sy + 10, 12, 2, PAL.creamDark);
    }
    return;
  }

  if (tileType === 'MANOR_WALL') {
    const northIsRoof = getAt(col, row - 1) === 'MANOR_ROOF';
    r(ctx, sx, sy, 16, 16, PAL.slate);
    roundBox(ctx, sx + 1, sy + 1, 6, 5, PAL.creamDark);
    roundBox(ctx, sx + 8, sy + 1, 7, 5, PAL.creamDark);
    roundBox(ctx, sx + 4, sy + 8, 8, 5, PAL.creamDark);
    r(ctx, sx + 2, sy + 2, 2, 1, PAL.white);
    if (northIsRoof) {
      r(ctx, sx, sy, 16, 2, PAL.ink);
    }
    if (!sameW) {
      r(ctx, sx, sy, 1, 16, PAL.ink);
      r(ctx, sx + 1, sy, 2, 16, PAL.creamDark);
    }
    if (!sameE) {
      r(ctx, sx + 15, sy, 1, 16, PAL.ink);
      r(ctx, sx + 13, sy, 2, 16, PAL.inkMid);
    }
    if (!sameS) {
      r(ctx, sx, sy + 14, 16, 1, PAL.inkMid);
      r(ctx, sx, sy + 15, 16, 1, PAL.ink);
    }
  }
}

/**
 * Draw elementary (1x1) and multi-block (2x2, 3x2 / 2x3) usable props in all 4 directions,
 * reshaped with stepped circled silhouettes, plump rounded bodies, and glossy convex highlights!
 */
export function drawWorldProp(
  ctx: CanvasRenderingContext2D,
  prop: MapPropInstance,
  sx: number,
  sy: number,
  animTime: number,
  flags: Record<string, boolean>,
  dir: Direction = 'DOWN'
): void {
  switch (prop.kind) {
    case 'TV': {
      const isOn = Boolean(flags[`tv_on_${prop.id}`]);
      const tick = Math.floor(animTime * 4) % 4;
      // Grounding shadow & chamfered stepped console base
      roundBox(ctx, sx + 1, sy + 12, 14, 3, 'rgba(36, 34, 52, 0.26)');
      r(ctx, sx + 3, sy + 11, 10, 3, PAL.ink);
      r(ctx, sx + 2, sy + 12, 12, 2, PAL.ink);
      r(ctx, sx + 3, sy + 12, 10, 1, PAL.timberDark);

      if (dir === 'DOWN' || dir === 'UP') {
        // Rabbit-ear antennae with glossy round tips
        r(ctx, sx + 5, sy - 3, 1, 3, PAL.ink);
        r(ctx, sx + 10, sy - 3, 1, 3, PAL.ink);
        roundBox(ctx, sx + 4, sy - 5, 3, 3, PAL.ink);
        r(ctx, sx + 5, sy - 4, 1, 1, PAL.goldLight);
        roundBox(ctx, sx + 9, sy - 5, 3, 3, PAL.ink);
        r(ctx, sx + 10, sy - 4, 1, 1, PAL.goldLight);

        // Rounded plump retro bubble-CRT casing
        convexDome(ctx, sx + 1, sy, 14, 13, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);

        if (dir === 'DOWN') {
          roundBox(ctx, sx + 3, sy + 3, 8, 8, PAL.ink);
          if (isOn) {
            const bg = tick % 2 === 0 ? PAL.blueMid : PAL.magicGlow;
            roundBox(ctx, sx + 4, sy + 4, 6, 6, bg);
            roundBox(ctx, sx + 4 + (tick % 2), sy + 5, 3, 2, PAL.goldLight);
            r(ctx, sx + 5, sy + 4, 1, 1, PAL.white);
          } else {
            roundBox(ctx, sx + 4, sy + 4, 6, 6, PAL.inkMid);
            r(ctx, sx + 5, sy + 4, 2, 2, PAL.slate);
            r(ctx, sx + 5, sy + 4, 1, 1, PAL.white);
          }
          r(ctx, sx + 12, sy + 4, 2, 2, PAL.goldLight);
          r(ctx, sx + 12, sy + 8, 2, 2, PAL.redLight);
        } else {
          roundBox(ctx, sx + 4, sy + 4, 8, 6, PAL.timberDark);
          r(ctx, sx + 5, sy + 5, 6, 1, PAL.ink);
          r(ctx, sx + 5, sy + 7, 6, 1, PAL.ink);
          r(ctx, sx + 7, sy + 10, 2, 3, PAL.ink);
        }
      } else {
        const faceLeft = dir === 'LEFT';
        const antX = faceLeft ? sx + 8 : sx + 7;
        r(ctx, antX, sy - 4, 1, 4, PAL.ink);
        roundBox(ctx, antX - 1, sy - 5, 3, 3, PAL.ink);
        r(ctx, antX, sy - 4, 1, 1, PAL.goldLight);

        convexDome(ctx, sx + 2, sy, 12, 14, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);
        const backX = faceLeft ? sx + 7 : sx + 3;
        roundBox(ctx, backX, sy + 3, 6, 8, PAL.timberDark);
        const scrX = faceLeft ? sx + 2 : sx + 11;
        roundBox(ctx, scrX, sy + 3, 3, 8, PAL.ink);
        r(ctx, scrX + 1, sy + 4, 1, 6, isOn ? PAL.magicGlow : PAL.slate);
        r(ctx, scrX + 1, sy + 4, 1, 1, PAL.white);
      }
      break;
    }

    case 'TELEPHONE': {
      roundBox(ctx, sx + 3, sy + 12, 10, 3, PAL.inkMid);
      convexDome(ctx, sx + 3, sy + 6, 10, 8, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);

      if (dir === 'DOWN') {
        convexDome(ctx, sx + 4, sy + 1, 8, 7, PAL.redMid, PAL.redLight, PAL.redDeep, PAL.white);
        roundBox(ctx, sx + 2, sy - 1, 12, 4, PAL.ink);
        roundBox(ctx, sx + 3, sy, 10, 2, PAL.redLight);
        r(ctx, sx + 4, sy, 2, 1, PAL.white);
        roundBox(ctx, sx + 6, sy + 3, 4, 3, PAL.cream);
      } else if (dir === 'UP') {
        convexDome(ctx, sx + 4, sy + 1, 8, 7, PAL.redDeep, PAL.redMid, PAL.inkMid, PAL.redLight);
        roundBox(ctx, sx + 3, sy - 1, 10, 3, PAL.ink);
        roundBox(ctx, sx + 4, sy, 8, 1, PAL.redMid);
        r(ctx, sx + 7, sy + 6, 2, 4, PAL.ink);
      } else if (dir === 'LEFT') {
        convexDome(ctx, sx + 4, sy + 1, 8, 7, PAL.redMid, PAL.redLight, PAL.redDeep, PAL.white);
        roundBox(ctx, sx + 2, sy - 1, 7, 4, PAL.ink);
        r(ctx, sx + 3, sy, 5, 2, PAL.redLight);
        r(ctx, sx + 4, sy + 4, 2, 2, PAL.cream);
      } else {
        convexDome(ctx, sx + 4, sy + 1, 8, 7, PAL.redMid, PAL.redLight, PAL.redDeep, PAL.white);
        roundBox(ctx, sx + 7, sy - 1, 7, 4, PAL.ink);
        r(ctx, sx + 8, sy, 5, 2, PAL.redLight);
        r(ctx, sx + 10, sy + 4, 2, 2, PAL.cream);
      }
      break;
    }

    case 'SCISSORS': {
      const shine = Math.floor(animTime * 4) % 3 === 0;
      // Stepped octagonal display cushion plinth opening diagonal corners
      r(ctx, sx + 1, sy + 12, 14, 2, 'rgba(36, 34, 52, 0.25)');
      r(ctx, sx + 2, sy + 14, 12, 1, 'rgba(36, 34, 52, 0.26)');
      r(ctx, sx + 4, sy + 4, 8, 10, PAL.ink);
      r(ctx, sx + 2, sy + 5, 12, 8, PAL.ink);
      r(ctx, sx + 1, sy + 6, 14, 6, PAL.ink);
      r(ctx, sx + 4, sy + 5, 8, 7, PAL.cream);
      r(ctx, sx + 2, sy + 6, 12, 5, PAL.timberLight);
      r(ctx, sx + 3, sy + 11, 10, 2, PAL.timberMid);

      if (dir === 'DOWN') {
        roundBox(ctx, sx + 4, sy + 7, 3, 5, PAL.slate);
        roundBox(ctx, sx + 9, sy + 7, 3, 5, PAL.slate);
        roundBox(ctx, sx + 6, sy + 6, 4, 3, PAL.white);
        convexDome(ctx, sx + 3, sy + 2, 4, 4, PAL.redMid, PAL.redLight, PAL.redDeep);
        convexDome(ctx, sx + 9, sy + 2, 4, 4, PAL.redMid, PAL.redLight, PAL.redDeep);
      } else if (dir === 'UP') {
        roundBox(ctx, sx + 4, sy + 3, 3, 5, PAL.slate);
        roundBox(ctx, sx + 9, sy + 3, 3, 5, PAL.slate);
        roundBox(ctx, sx + 6, sy + 7, 4, 3, PAL.white);
        convexDome(ctx, sx + 3, sy + 9, 4, 4, PAL.redMid, PAL.redLight, PAL.redDeep);
        convexDome(ctx, sx + 9, sy + 9, 4, 4, PAL.redMid, PAL.redLight, PAL.redDeep);
      } else if (dir === 'LEFT') {
        roundBox(ctx, sx + 3, sy + 6, 5, 3, PAL.slate);
        roundBox(ctx, sx + 3, sy + 10, 5, 3, PAL.slate);
        roundBox(ctx, sx + 7, sy + 8, 3, 3, PAL.white);
        convexDome(ctx, sx + 9, sy + 5, 4, 4, PAL.redMid, PAL.redLight, PAL.redDeep);
        convexDome(ctx, sx + 9, sy + 9, 4, 4, PAL.redMid, PAL.redLight, PAL.redDeep);
      } else {
        roundBox(ctx, sx + 8, sy + 6, 5, 3, PAL.slate);
        roundBox(ctx, sx + 8, sy + 10, 5, 3, PAL.slate);
        roundBox(ctx, sx + 6, sy + 8, 3, 3, PAL.white);
        convexDome(ctx, sx + 3, sy + 5, 4, 4, PAL.redMid, PAL.redLight, PAL.redDeep);
        convexDome(ctx, sx + 3, sy + 9, 4, 4, PAL.redMid, PAL.redLight, PAL.redDeep);
      }
      if (shine) {
        r(ctx, sx + 7, sy + 7, 2, 2, PAL.goldLight);
      }
      break;
    }

    case 'PLANT': {
      const sway = Math.sin(animTime * 2.5 + prop.x) > 0.4 ? 1 : 0;
      roundBox(ctx, sx + 3, sy + 12, 10, 3, PAL.inkMid);
      // Plump terracotta pot + rim
      convexDome(ctx, sx + 4, sy + 7, 8, 7, PAL.timberMid, PAL.timberLight, PAL.timberDark, PAL.cream);
      roundBox(ctx, sx + 3, sy + 6, 10, 4, PAL.ink);
      roundBox(ctx, sx + 4, sy + 7, 8, 2, PAL.redLight);
      r(ctx, sx + 4, sy + 7, 2, 1, PAL.white);

      const leafOffsetX = dir === 'LEFT' ? -1 : dir === 'RIGHT' ? 1 : 0;
      const leafOffsetY = dir === 'UP' ? -1 : 0;
      // Plump glossy bush sphere on top
      convexDome(
        ctx,
        sx + 2 + sway + leafOffsetX,
        sy - 3 + leafOffsetY,
        12,
        11,
        PAL.greenMid,
        PAL.greenHighlight,
        PAL.greenDeep,
        PAL.white
      );
      // Cute rounded pink blossom bud with white highlight
      const budX = dir === 'LEFT' ? sx + 2 : dir === 'RIGHT' ? sx + 10 : sx + 6;
      const budY = dir === 'UP' ? sy - 3 : dir === 'DOWN' ? sy + 3 : sy;
      roundBox(ctx, budX, budY, 4, 4, PAL.ink);
      r(ctx, budX + 1, budY + 1, 2, 2, PAL.pinkMid);
      r(ctx, budX + 1, budY + 1, 1, 1, PAL.white);
      break;
    }

    case 'TABLE_SMALL': {
      // Stepped octagonal pedestal side table with chamfered foot, turned column & beveled top cap
      r(ctx, sx + 2, sy + 13, 12, 2, 'rgba(36, 34, 52, 0.25)');
      r(ctx, sx + 4, sy + 14, 8, 1, 'rgba(36, 34, 52, 0.26)');
      // Octagonal plinth foot & central turned walnut column
      r(ctx, sx + 4, sy + 10, 8, 4, PAL.ink);
      r(ctx, sx + 3, sy + 11, 10, 2, PAL.ink);
      r(ctx, sx + 4, sy + 11, 8, 2, PAL.timberMid);
      r(ctx, sx + 6, sy + 8, 4, 4, PAL.ink);
      r(ctx, sx + 7, sy + 8, 2, 3, PAL.timberDark);
      // Chamfered octagonal tabletop overhanging column with beveled rim
      r(ctx, sx + 4, sy + 1, 8, 8, PAL.ink);
      r(ctx, sx + 2, sy + 2, 12, 6, PAL.ink);
      r(ctx, sx + 1, sy + 3, 14, 4, PAL.ink);
      r(ctx, sx + 4, sy + 2, 8, 4, PAL.timberLight);
      r(ctx, sx + 2, sy + 3, 12, 3, PAL.timberLight);
      r(ctx, sx + 4, sy + 2, 6, 1, PAL.cream);
      r(ctx, sx + 2, sy + 6, 2, 1, PAL.timberMid);
      r(ctx, sx + 4, sy + 6, 8, 2, PAL.timberMid);
      r(ctx, sx + 12, sy + 6, 2, 1, PAL.timberDark);

      const cupX = dir === 'LEFT' ? sx + 3 : dir === 'RIGHT' ? sx + 9 : sx + 6;
      const cy = dir === 'UP' ? sy + 2 : dir === 'DOWN' ? sy + 4 : sy + 3;
      roundBox(ctx, cupX, cy, 4, 4, PAL.ink);
      r(ctx, cupX + 1, cy + 1, 2, 2, PAL.white);
      r(ctx, cupX + 1, cy + 2, 2, 1, PAL.timberMid);
      break;
    }

    case 'TABLE_LARGE': {
      // Chamfered octagonal-corner banquet table with stepped plinth legs & overhanging runner
      roundBox(ctx, sx + 2, sy + 25, 28, 6, 'rgba(36, 34, 52, 0.25)');
      roundBox(ctx, sx + 3, sy + 20, 6, 7, PAL.ink);
      r(ctx, sx + 4, sy + 21, 4, 5, PAL.timberDark);
      roundBox(ctx, sx + 23, sy + 20, 6, 7, PAL.ink);
      r(ctx, sx + 24, sy + 21, 4, 5, PAL.timberDark);
      // Chamfered octagonal banquet deck (wide bevels at all 4 corners)
      r(ctx, sx + 4, sy + 1, 24, 22, PAL.ink);
      r(ctx, sx + 2, sy + 2, 28, 20, PAL.ink);
      r(ctx, sx + 1, sy + 4, 30, 16, PAL.ink);
      r(ctx, sx + 4, sy + 2, 24, 17, PAL.timberLight);
      r(ctx, sx + 2, sy + 4, 28, 13, PAL.timberLight);
      r(ctx, sx + 4, sy + 2, 20, 1, PAL.cream);
      r(ctx, sx + 2, sy + 17, 28, 3, PAL.timberMid);
      r(ctx, sx + 4, sy + 20, 24, 2, PAL.timberDark);

      if (dir === 'DOWN' || dir === 'UP') {
        roundBox(ctx, sx + 11, sy + 2, 10, 20, PAL.goldMid);
        roundBox(ctx, sx + 12, sy + 3, 8, 18, PAL.redMid);
        roundBox(ctx, sx + 4, sy + 7, 5, 5, PAL.ink);
        roundBox(ctx, sx + 5, sy + 8, 3, 3, PAL.white);
        roundBox(ctx, sx + 23, sy + 7, 5, 5, PAL.ink);
        roundBox(ctx, sx + 24, sy + 8, 3, 3, PAL.white);
        const bookY = dir === 'DOWN' ? sy + 11 : sy + 5;
        const candleY = dir === 'DOWN' ? sy + 6 : sy + 14;
        roundBox(ctx, sx + 13, bookY, 6, 5, PAL.cream);
        roundBox(ctx, sx + 14, candleY, 4, 4, PAL.goldLight);
        r(ctx, sx + 15, candleY + 1, 1, 1, PAL.white);
      } else {
        roundBox(ctx, sx + 2, sy + 7, 28, 10, PAL.goldMid);
        roundBox(ctx, sx + 3, sy + 8, 26, 8, PAL.redMid);
        roundBox(ctx, sx + 13, sy + 4, 5, 4, PAL.white);
        roundBox(ctx, sx + 13, sy + 16, 5, 4, PAL.white);
        const bookX = dir === 'RIGHT' ? sx + 18 : sx + 8;
        const candleX = dir === 'RIGHT' ? sx + 8 : sx + 21;
        roundBox(ctx, bookX, sy + 9, 6, 5, PAL.cream);
        roundBox(ctx, candleX, sy + 10, 4, 4, PAL.goldLight);
        r(ctx, candleX + 1, sy + 11, 1, 1, PAL.white);
      }
      break;
    }

    case 'THORN_BUSH': {
      // Plump round convex bramble sphere with glistening berries
      roundBox(ctx, sx + 2, sy + 12, 12, 3, PAL.inkMid);
      convexDome(ctx, sx + 1, sy + 1, 14, 14, PAL.greenMid, PAL.greenHighlight, PAL.greenDeep, PAL.white);
      const b1x = dir === 'RIGHT' ? sx + 9 : sx + 4;
      const b2x = dir === 'LEFT' ? sx + 4 : sx + 9;
      roundBox(ctx, b1x, sy + 4, 4, 4, PAL.ink);
      r(ctx, b1x + 1, sy + 5, 2, 2, PAL.redMid);
      r(ctx, b1x + 1, sy + 5, 1, 1, PAL.white);
      roundBox(ctx, b2x, sy + 9, 4, 4, PAL.ink);
      r(ctx, b2x + 1, sy + 10, 2, 2, PAL.redLight);
      r(ctx, b2x + 1, sy + 10, 1, 1, PAL.white);
      break;
    }

    case 'CAR_RED':
    case 'CAR_MINT': {
      const isRed = prop.kind === 'CAR_RED';
      const bodyHi = isRed ? PAL.redLight : PAL.greenHighlight;
      const bodyMid = isRed ? PAL.redMid : PAL.greenBright;
      const bodyDeep = isRed ? PAL.redDeep : PAL.greenMid;

      if (dir === 'LEFT' || dir === 'RIGHT') {
        // Adorable plump rounded 3x2 (48x32) bubble buggy facing LEFT or RIGHT
        const faceRight = dir === 'RIGHT';
        roundBox(ctx, sx + 2, sy + 24, 44, 7, PAL.inkMid);

        // Rounded bubble roof dome + convex highlight
        convexDome(
          ctx,
          sx + (faceRight ? 9 : 8),
          sy - 2,
          31,
          14,
          bodyMid,
          bodyHi,
          bodyDeep,
          PAL.white
        );

        // Rounded panoramic windows with diagonal glass shines
        if (faceRight) {
          roundBox(ctx, sx + 27, sy + 2, 11, 7, PAL.ink);
          roundBox(ctx, sx + 28, sy + 3, 9, 5, PAL.waterBright);
          r(ctx, sx + 30, sy + 3, 3, 2, PAL.white);
          roundBox(ctx, sx + 12, sy + 2, 13, 7, PAL.ink);
          roundBox(ctx, sx + 13, sy + 3, 11, 5, PAL.waterBright);
          r(ctx, sx + 15, sy + 3, 3, 2, PAL.white);
        } else {
          roundBox(ctx, sx + 10, sy + 2, 11, 7, PAL.ink);
          roundBox(ctx, sx + 11, sy + 3, 9, 5, PAL.waterBright);
          r(ctx, sx + 12, sy + 3, 3, 2, PAL.white);
          roundBox(ctx, sx + 23, sy + 2, 13, 7, PAL.ink);
          roundBox(ctx, sx + 24, sy + 3, 11, 5, PAL.waterBright);
          r(ctx, sx + 26, sy + 3, 3, 2, PAL.white);
        }

        // Plump rounded main hull with glossy upper fender gleam
        convexDome(ctx, sx + 2, sy + 8, 44, 17, bodyMid, bodyHi, bodyDeep, PAL.white);
        r(ctx, sx + 24, sy + 10, 1, 12, PAL.ink);
        roundBox(ctx, sx + 19, sy + 13, 3, 2, PAL.cream);
        roundBox(ctx, sx + 26, sy + 13, 3, 2, PAL.cream);

        // Rounded chrome bumpers + glowing round headlamps/taillights
        roundBox(ctx, sx + 1, sy + 18, 6, 4, PAL.cream);
        roundBox(ctx, sx + 41, sy + 18, 6, 4, PAL.cream);
        roundBox(ctx, sx + 2, sy + 12, 4, 4, PAL.ink);
        r(ctx, sx + 3, sy + 13, 2, 2, faceRight ? PAL.redLight : PAL.goldLight);
        roundBox(ctx, sx + 42, sy + 12, 4, 4, PAL.ink);
        r(ctx, sx + 43, sy + 13, 2, 2, faceRight ? PAL.goldLight : PAL.redLight);
        r(ctx, sx + (faceRight ? 43 : 3), sy + 13, 1, 1, PAL.white);

        // Chubby circular wheels with convex hubcap shine
        for (const wx of [sx + 8, sx + 32]) {
          roundBox(ctx, wx, sy + 19, 9, 9, PAL.ink);
          roundBox(ctx, wx + 1, sy + 20, 7, 7, PAL.inkMid);
          roundBox(ctx, wx + 2, sy + 21, 5, 5, PAL.cream);
          r(ctx, wx + 3, sy + 22, 2, 2, PAL.white);
        }
      } else if (dir === 'DOWN') {
        // Plump vertical 2x3 (32x48) bubble buggy pointing South
        roundBox(ctx, sx + 2, sy + 40, 28, 7, PAL.inkMid);
        for (const wy of [sy + 11, sy + 31]) {
          roundBox(ctx, sx, wy, 5, 9, PAL.ink);
          r(ctx, sx + 1, wy + 2, 3, 5, PAL.inkMid);
          roundBox(ctx, sx + 27, wy, 5, 9, PAL.ink);
          r(ctx, sx + 28, wy + 2, 3, 5, PAL.inkMid);
        }
        convexDome(ctx, sx + 3, sy + 2, 26, 42, bodyMid, bodyHi, bodyDeep, PAL.white);
        // Rounded convex roof pod
        convexDome(ctx, sx + 6, sy + 5, 20, 13, bodyHi, PAL.cream, bodyMid, PAL.white);
        // Wide rounded windshield with shine
        roundBox(ctx, sx + 6, sy + 16, 20, 9, PAL.ink);
        roundBox(ctx, sx + 7, sy + 17, 18, 7, PAL.waterBright);
        r(ctx, sx + 9, sy + 18, 5, 3, PAL.white);
        // Plump hood dome + round headlamps
        convexDome(ctx, sx + 7, sy + 26, 18, 10, bodyMid, bodyHi, bodyDeep, PAL.white);
        roundBox(ctx, sx + 11, sy + 36, 10, 4, PAL.creamDark);
        r(ctx, sx + 12, sy + 37, 8, 2, PAL.inkMid);
        roundBox(ctx, sx + 4, sy + 34, 5, 5, PAL.ink);
        r(ctx, sx + 5, sy + 35, 3, 3, PAL.goldLight);
        r(ctx, sx + 5, sy + 35, 1, 1, PAL.white);
        roundBox(ctx, sx + 23, sy + 34, 5, 5, PAL.ink);
        r(ctx, sx + 24, sy + 35, 3, 3, PAL.goldLight);
        r(ctx, sx + 24, sy + 35, 1, 1, PAL.white);
        roundBox(ctx, sx + 3, sy + 40, 26, 4, PAL.ink);
        roundBox(ctx, sx + 4, sy + 41, 24, 2, PAL.cream);
      } else {
        // Plump vertical 2x3 (32x48) rear bubble buggy pointing North
        roundBox(ctx, sx + 2, sy + 40, 28, 7, PAL.inkMid);
        for (const wy of [sy + 11, sy + 31]) {
          roundBox(ctx, sx, wy, 5, 9, PAL.ink);
          r(ctx, sx + 1, wy + 2, 3, 5, PAL.inkMid);
          roundBox(ctx, sx + 27, wy, 5, 9, PAL.ink);
          r(ctx, sx + 28, wy + 2, 3, 5, PAL.inkMid);
        }
        convexDome(ctx, sx + 3, sy + 2, 26, 42, bodyMid, bodyHi, bodyDeep, PAL.white);
        convexDome(ctx, sx + 6, sy + 10, 20, 13, bodyHi, PAL.cream, bodyMid, PAL.white);
        roundBox(ctx, sx + 7, sy + 22, 18, 7, PAL.ink);
        roundBox(ctx, sx + 8, sy + 23, 16, 5, PAL.waterBright);
        r(ctx, sx + 10, sy + 23, 4, 2, PAL.white);
        roundBox(ctx, sx + 12, sy + 33, 8, 4, PAL.cream);
        roundBox(ctx, sx + 4, sy + 32, 5, 5, PAL.ink);
        r(ctx, sx + 5, sy + 33, 3, 3, PAL.redLight);
        r(ctx, sx + 5, sy + 33, 1, 1, PAL.white);
        roundBox(ctx, sx + 23, sy + 32, 5, 5, PAL.ink);
        r(ctx, sx + 24, sy + 33, 3, 3, PAL.redLight);
        r(ctx, sx + 24, sy + 33, 1, 1, PAL.white);
        roundBox(ctx, sx + 3, sy + 40, 26, 4, PAL.ink);
        roundBox(ctx, sx + 4, sy + 41, 24, 2, PAL.creamDark);
        roundBox(ctx, sx + 7, sy + 43, 3, 2, PAL.slate);
      }
      break;
    }
  }
}
