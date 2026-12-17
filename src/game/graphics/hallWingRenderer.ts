import { ActiveRingDial, ActiveTimingBar } from '../../hall/mechanics/minigames';
import { HALL_SCENARIOS } from '../../hall/rooms/mansionHallGeometry';
import { HallEntityDef, HallScenarioId } from '../../hall/types';
import { GameEngine } from '../core/gameEngine';
import {
  ensureHallSave,
  getHallLayerFlag,
  HALL_NEXUS_DOORS,
  hasHallItem,
  isHallNorthDoorOpen,
  resolveHallCluePhase,
} from '../core/hallBridge';
import { drawPixelText, wrapPixelText } from './font';
import { PAL } from './palette';
import { drawCharacterSprite, drawEmoteBubble } from './sprites';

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

/** Chamfered/curved pixel box (never a raw 90-degree rectangle). */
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
  const c2 = w >= 10 && h >= 10 ? 2 : 1;
  r(ctx, x + c2, y, w - c2 * 2, h, color);
  r(ctx, x + 1, y + 1, w - 2, h - 2, color);
  if (h >= 5) {
    r(ctx, x, y + c2, w, h - c2 * 2, color);
  }
}

function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  roundBox(ctx, x, y, w, h, PAL.inkMid);
}

/**
 * Chamfered 3/4 solid volume with beveled top face, stepped rim & front shade.
 * Optionally insets/tapers the top cap or flares eaves cleanly past the footprint.
 */
function drawChamfer3Q(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  topH: number,
  topHi: string,
  topFill: string,
  frontFill: string,
  frontDark: string = PAL.inkMid
): void {
  roundBox(ctx, x, y, w, h, PAL.ink);
  const clampedTop = Math.max(2, Math.min(h - 4, topH));
  roundBox(ctx, x + 1, y + 1, w - 2, clampedTop + 1, topFill);
  r(ctx, x + 2, y + 1, Math.max(2, w - 5), 1, topHi);
  r(ctx, x + 1, y + clampedTop, w - 2, 1, topHi);

  const fy = y + clampedTop + 1;
  const fh = Math.max(2, y + h - 1 - fy);
  roundBox(ctx, x + 1, fy, w - 2, fh, frontFill);
  if (fh >= 3) {
    r(ctx, x + 2, y + h - 2, Math.max(2, w - 4), 1, frontDark);
  }
}

/** Wide stepped octagonal stone/wood plinth breaking 90-degree corners cleanly. */
function drawOctagonPlinth(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hi: string = PAL.creamDark,
  mid: string = PAL.slate,
  dark: string = PAL.inkMid
): void {
  roundBox(ctx, x + 1, y + 11, 14, 5, PAL.inkMid);
  r(ctx, x + 2, y + 7, 12, 8, PAL.ink);
  r(ctx, x + 1, y + 8, 14, 6, PAL.ink);
  r(ctx, x + 3, y + 8, 10, 4, hi);
  r(ctx, x + 2, y + 9, 12, 3, mid);
  r(ctx, x + 2, y + 12, 12, 2, dark);
  r(ctx, x + 3, y + 13, 10, 1, PAL.inkMid);
}

/**
 * Two-tier stepped octagonal pedestal with chamfered edges on every tier,
 * grounding shadow around its base, crisp step ledge lip, and beveled top deck.
 */
function drawSteppedOctagonPedestal(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  // Grounding shadow following the chamfered octagonal footprint (corners stay open)
  r(ctx, x + 1, y + 12, 14, 2, 'rgba(36, 34, 52, 0.26)');
  r(ctx, x + 2, y + 14, 12, 1, 'rgba(36, 34, 52, 0.28)');
  r(ctx, x + 4, y + 15, 8, 1, 'rgba(36, 34, 52, 0.24)');

  // Lower tier: wide octagonal plinth (8 -> 12 -> 14 -> 12 -> 8)
  r(ctx, x + 4, y + 7, 8, 8, PAL.ink);
  r(ctx, x + 2, y + 8, 12, 6, PAL.ink);
  r(ctx, x + 1, y + 9, 14, 4, PAL.ink);
  // Lower tier top deck & crisp step ledge lip
  r(ctx, x + 4, y + 8, 8, 3, PAL.creamDark);
  r(ctx, x + 2, y + 9, 12, 2, PAL.creamDark);
  r(ctx, x + 2, y + 10, 2, 1, PAL.cream);
  r(ctx, x + 4, y + 10, 8, 1, PAL.cream);
  // Lower tier vertical front & angled side faces (lit left chamfer, mid front, dark right chamfer)
  r(ctx, x + 2, y + 11, 2, 2, PAL.creamDark);
  r(ctx, x + 4, y + 11, 8, 2, PAL.slate);
  r(ctx, x + 12, y + 11, 2, 2, PAL.inkMid);
  r(ctx, x + 3, y + 12, 1, 1, PAL.slate);
  r(ctx, x + 4, y + 13, 8, 1, PAL.inkMid);
  r(ctx, x + 12, y + 12, 1, 1, PAL.inkMid);

  // Upper tier: narrower octagonal step rising cleanly above base (6 -> 8 -> 10 -> 8 -> 6)
  r(ctx, x + 5, y + 2, 6, 9, PAL.ink);
  r(ctx, x + 4, y + 3, 8, 7, PAL.ink);
  r(ctx, x + 3, y + 4, 10, 5, PAL.ink);
  // Top cap: clean octagonal top deck with beveled rim
  r(ctx, x + 5, y + 3, 6, 1, PAL.white);
  r(ctx, x + 4, y + 4, 8, 3, PAL.creamDark);
  r(ctx, x + 4, y + 4, 1, 2, PAL.white);
  r(ctx, x + 5, y + 4, 6, 2, PAL.slate);
  r(ctx, x + 5, y + 4, 6, 1, PAL.inkMid);
  r(ctx, x + 5, y + 6, 6, 1, PAL.cream);
  r(ctx, x + 4, y + 6, 1, 1, PAL.white);
  // Upper tier crisp ledge lip & vertical front/chamfer faces
  r(ctx, x + 4, y + 7, 1, 2, PAL.creamDark);
  r(ctx, x + 5, y + 7, 6, 1, PAL.cream);
  r(ctx, x + 5, y + 8, 6, 1, PAL.slate);
  r(ctx, x + 11, y + 7, 1, 2, PAL.inkMid);
  r(ctx, x + 5, y + 9, 6, 1, PAL.inkMid);
}

/**
 * Tall arched north portal extending above wall height with protruding keystone,
 * carved jamb capitals, visible recess depth, and locked/unlocked hardware state.
 */
function drawWingPortal(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  open: boolean,
  accent: string = PAL.goldMid
): void {
  // Protruding arch crown & keystone (breaks wall line cleanly)
  r(ctx, dx + 5, dy - 4, 6, 3, PAL.ink);
  r(ctx, dx + 6, dy - 3, 4, 2, PAL.cream);
  r(ctx, dx + 2, dy - 2, 12, 4, PAL.ink);
  r(ctx, dx + 3, dy - 1, 10, 2, PAL.creamDark);
  r(ctx, dx + 4, dy - 1, 8, 1, accent);

  // Chamfered flanking jamb columns + capitals
  r(ctx, dx + 1, dy + 1, 14, 15, PAL.ink);
  r(ctx, dx + 2, dy + 1, 2, 14, PAL.slate);
  r(ctx, dx + 12, dy + 1, 2, 14, PAL.inkMid);
  r(ctx, dx + 2, dy + 1, 2, 2, PAL.creamDark);
  r(ctx, dx + 12, dy + 1, 2, 2, PAL.slate);
  r(ctx, dx + 3, dy + 3, 1, 11, PAL.creamDark);

  if (open) {
    // Deep recessed corridor arch + gleaming emerald magic threshold
    r(ctx, dx + 4, dy + 1, 8, 13, PAL.ink);
    r(ctx, dx + 5, dy + 2, 6, 3, PAL.inkMid);
    r(ctx, dx + 4, dy + 9, 8, 5, PAL.greenDeep);
    roundBox(ctx, dx + 5, dy + 10, 6, 4, PAL.magicGlow);
    r(ctx, dx + 6, dy + 11, 4, 2, PAL.white);
  } else {
    // Deep lintel shadow + arched double doors + cross-bar & ruby keyhole lock
    r(ctx, dx + 4, dy + 1, 8, 2, PAL.ink);
    r(ctx, dx + 4, dy + 3, 8, 11, PAL.timberMid);
    r(ctx, dx + 5, dy + 3, 6, 1, PAL.timberLight);
    r(ctx, dx + 7, dy + 3, 2, 11, PAL.timberDark);
    r(ctx, dx + 4, dy + 7, 8, 2, PAL.inkMid);
    roundBox(ctx, dx + 5, dy + 5, 6, 6, PAL.ink);
    roundBox(ctx, dx + 6, dy + 6, 4, 4, PAL.goldMid);
    r(ctx, dx + 7, dy + 7, 2, 2, PAL.redLight);
  }
  r(ctx, dx + 2, dy + 15, 12, 2, 'rgba(36, 34, 52, 0.28)');
}

/** Soften 90-degree interior room corners with small chamfer stone corbels. */
function drawCornerBevels(ctx: CanvasRenderingContext2D, w: number, h: number, camX: number, camY: number): void {
  const tlx = 16 - camX;
  const tly = 16 - camY;
  const trx = (w - 1) * 16 - camX;
  const blx = 16 - camX;
  const bly = (h - 1) * 16 - camY;
  const brx = (w - 1) * 16 - camX;

  // Top-left & top-right chamfered arch corbels
  r(ctx, tlx, tly, 4, 2, PAL.ink);
  r(ctx, tlx, tly + 2, 2, 2, PAL.ink);
  r(ctx, tlx, tly, 3, 1, PAL.slate);
  r(ctx, trx - 4, tly, 4, 2, PAL.ink);
  r(ctx, trx - 2, tly + 2, 2, 2, PAL.ink);
  r(ctx, trx - 3, tly, 3, 1, PAL.slate);

  // Bottom-left & bottom-right stone plinth trim
  r(ctx, blx, bly - 2, 4, 2, PAL.inkMid);
  r(ctx, blx, bly - 4, 2, 2, PAL.inkMid);
  r(ctx, brx - 4, bly - 2, 4, 2, PAL.inkMid);
  r(ctx, brx - 2, bly - 4, 2, 2, PAL.inkMid);
}

export function renderHallNexusDecorations(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  camX: number,
  camY: number
): void {
  drawCornerBevels(ctx, 23, 14, camX, camY);
  const hall = ensureHallSave(engine.save);
  for (const [wingId, info] of Object.entries(HALL_NEXUS_DOORS) as Array<
    [HallScenarioId, (typeof HALL_NEXUS_DOORS)[HallScenarioId]]
  >) {
    const sx = info.doorX * 16 - camX;
    const sy = info.doorY * 16 - camY;
    const cleared = hall.cleared.includes(wingId);

    // Tall arched portal frame with keystone above Nexus corridor
    r(ctx, sx + 5, sy - 3, 6, 3, PAL.ink);
    r(ctx, sx + 6, sy - 2, 4, 1, cleared ? PAL.goldLight : PAL.creamDark);
    roundBox(ctx, sx + 1, sy - 1, 14, 17, PAL.ink);
    r(ctx, sx + 2, sy, 12, 14, PAL.slate);
    r(ctx, sx + 4, sy + 2, 8, 12, cleared ? PAL.greenDeep : PAL.inkMid);
    roundBox(ctx, sx + 5, sy + 4, 6, 9, cleared ? PAL.magicGlow : PAL.timberDark);
    r(ctx, sx + 2, sy + 14, 12, 2, 'rgba(36, 34, 52, 0.25)');

    // Chamfered Roman banner plaque cleanly seated above portal
    roundBox(ctx, sx + 1, sy - 13, 14, 10, PAL.ink);
    roundBox(ctx, sx + 2, sy - 12, 12, 8, cleared ? PAL.greenMid : PAL.timberMid);
    r(ctx, sx + 3, sy - 12, 10, 1, cleared ? PAL.greenHighlight : PAL.timberLight);
    drawPixelText(ctx, info.roman, sx + (info.roman.length > 1 ? 3 : 6), sy - 11, PAL.cream, PAL.ink);

    if (cleared) {
      roundBox(ctx, sx + 12, sy - 14, 4, 4, PAL.ink);
      r(ctx, sx + 13, sy - 13, 2, 2, PAL.goldLight);
    }
  }
}

export function renderHallWingFloorLayer(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  wingId: HallScenarioId,
  camX: number,
  camY: number
): void {
  drawCornerBevels(ctx, 15, 10, camX, camY);
  const open = isHallNorthDoorOpen(engine.save, wingId);
  drawWingPortal(ctx, 7 * 16 - camX, 0 - camY, open);

  // Chamfered South Return Archway mat on (7, 9)
  const ex = 7 * 16 - camX;
  const ey = 9 * 16 - camY;
  roundBox(ctx, ex + 2, ey + 1, 12, 13, PAL.ink);
  roundBox(ctx, ex + 3, ey + 2, 10, 11, PAL.redDeep);
  roundBox(ctx, ex + 4, ey + 3, 8, 9, PAL.redMid);
  r(ctx, ex + 5, ey + 10, 6, 1, PAL.goldMid);
  r(ctx, ex + 6, ey + 7, 4, 1, PAL.goldLight);
  r(ctx, ex + 7, ey + 8, 2, 1, PAL.goldLight);

  if (wingId === 'hall_horror') {
    // Cracked irregular creak planks (chamfered corners & jagged split seams)
    for (const [cx, cy] of [
      [4, 5],
      [5, 5],
      [6, 6],
    ]) {
      const px = cx * 16 - camX;
      const py = cy * 16 - camY;
      roundBox(ctx, px + 1, py + 2, 14, 12, PAL.inkMid);
      roundBox(ctx, px + 2, py + 3, 12, 10, PAL.timberMid);
      r(ctx, px + 3, py + 4, 9, 3, PAL.timberLight);
      r(ctx, px + 3, py + 7, 7, 1, PAL.ink);
      r(ctx, px + 9, py + 8, 4, 1, PAL.ink);
      r(ctx, px + 4, py + 9, 9, 3, PAL.timberLight);
      r(ctx, px + 4, py + 5, 1, 1, PAL.inkMid);
      r(ctx, px + 11, py + 10, 1, 1, PAL.inkMid);
    }
    // Beveled circular Tape Splice Marker [10, 6]
    const sx = 10 * 16 - camX;
    const sy = 6 * 16 - camY;
    roundBox(ctx, sx + 2, sy + 3, 12, 10, PAL.ink);
    roundBox(ctx, sx + 3, sy + 4, 10, 8, PAL.pathShadow);
    roundBox(ctx, sx + 4, sy + 5, 3, 3, PAL.goldLight);
    roundBox(ctx, sx + 9, sy + 5, 3, 3, PAL.goldLight);
    r(ctx, sx + 5, sy + 9, 6, 1, PAL.cream);
  }

  if (wingId === 'hall_escape') {
    const powered = Boolean(getHallLayerFlag(engine.save, wingId, 'escape_terminal_powered'));
    const verified = Boolean(getHallLayerFlag(engine.save, wingId, 'escape_code_verified'));
    const wireCol = powered
      ? PAL.magicGlow
      : verified && Math.floor(engine.animTime * 6) % 2 === 0
        ? PAL.goldLight
        : PAL.slate;
    for (let y = 1; y <= 3; y++) {
      const wx = 7 * 16 - camX;
      const wy = y * 16 - camY;
      r(ctx, wx + 4, wy, 8, 16, PAL.inkMid);
      r(ctx, wx + 5, wy, 6, 16, PAL.ink);
      r(ctx, wx + 7, wy + 1, 2, 14, wireCol);
      if (y === 2) {
        roundBox(ctx, wx + 4, wy + 6, 8, 4, PAL.slate);
        r(ctx, wx + 6, wy + 7, 4, 2, wireCol);
      }
    }
  }

  if (wingId === 'hall_zelda') {
    // Irregularly chipped beveled Frost Ice Sheet [9..12, 3..5]
    const shimmer = Math.floor(engine.animTime * 3) % 3;
    const ix = 9 * 16 - camX;
    const iy = 3 * 16 - camY;
    roundBox(ctx, ix - 1, iy - 1, 66, 51, PAL.ink);
    for (let y = 3; y <= 5; y++) {
      for (let x = 9; x <= 12; x++) {
        const tx = x * 16 - camX;
        const ty = y * 16 - camY;
        r(ctx, tx, ty, 16, 16, PAL.waterBright);
        r(ctx, tx + 1, ty + 1, 14, 14, PAL.waterFoam);
        // Chipped outer ice corners so perimeter never looks like a rigid grid box
        if (x === 9 && y === 3) r(ctx, tx - 1, ty - 1, 4, 4, '#C9CEDB');
        if (x === 12 && y === 3) r(ctx, tx + 13, ty - 1, 4, 4, '#C9CEDB');
        if (x === 9 && y === 5) r(ctx, tx - 1, ty + 13, 4, 4, '#C9CEDB');
        if (x === 12 && y === 5) r(ctx, tx + 13, ty + 13, 4, 4, '#C9CEDB');
        if ((x + y) % 2 === shimmer % 2) {
          r(ctx, tx + 3, ty + 4, 4, 1, PAL.white);
          r(ctx, tx + 5, ty + 5, 3, 1, PAL.white);
        }
      }
    }
    // 3/4 icy lip along southern frost drop edge
    r(ctx, ix + 3, 6 * 16 - camY - 2, 58, 2, PAL.waterMid);

    // Chamfered Stone Bumper Pillar [13, 3]
    const bx = 13 * 16 - camX;
    const by = 3 * 16 - camY;
    drawShadow(ctx, bx + 1, by + 13, 14, 3);
    drawChamfer3Q(ctx, bx + 1, by, 14, 15, 6, PAL.white, PAL.creamDark, PAL.slate, PAL.inkMid);

    // Beveled Octagonal Pressure Plate [12, 6]
    const px = 12 * 16 - camX;
    const py = 6 * 16 - camY;
    const pressed = Boolean(getHallLayerFlag(engine.save, wingId, 'zelda_plate_pressed'));
    if (pressed) {
      roundBox(ctx, px + 1, py + 2, 14, 12, PAL.ink);
      roundBox(ctx, px + 2, py + 3, 12, 10, PAL.greenMid);
      roundBox(ctx, px + 4, py + 5, 8, 6, PAL.greenHighlight);
    } else {
      drawShadow(ctx, px + 1, py + 12, 14, 3);
      drawChamfer3Q(ctx, px + 1, py + 2, 14, 12, 5, PAL.white, PAL.goldLight, PAL.goldMid, PAL.goldDeep);
      roundBox(ctx, px + 5, py + 4, 6, 3, PAL.goldDeep);
    }

    // Amber (red) & Azure (blue) Crystal Barriers — chamfered 3/4 faceted prisms vs floor sockets
    const crystal = (getHallLayerFlag(engine.save, wingId, 'crystal_state') as string) ?? 'red';
    const drawBarriers = (
      coords: Array<[number, number]>,
      active: boolean,
      col: string,
      hiCol: string,
      deepCol: string
    ) => {
      for (const [cx, cy] of coords) {
        const cxPx = cx * 16 - camX;
        const cyPx = cy * 16 - camY;
        if (active) {
          drawShadow(ctx, cxPx + 1, cyPx + 13, 14, 3);
          drawChamfer3Q(ctx, cxPx + 1, cyPx, 14, 15, 6, hiCol, col, deepCol, PAL.inkMid);
          roundBox(ctx, cxPx + 4, cyPx + 2, 8, 3, PAL.white);
          r(ctx, cxPx + 5, cyPx + 9, 6, 3, col);
        } else {
          roundBox(ctx, cxPx + 2, cyPx + 3, 12, 11, PAL.ink);
          roundBox(ctx, cxPx + 3, cyPx + 4, 10, 9, PAL.inkMid);
          roundBox(ctx, cxPx + 5, cyPx + 6, 6, 5, col);
        }
      }
    };
    drawBarriers(
      [
        [4, 3],
        [12, 5],
        [11, 6],
      ],
      crystal === 'red',
      PAL.redMid,
      PAL.redLight,
      PAL.redDeep
    );
    drawBarriers([[9, 3]], crystal === 'blue', PAL.blueMid, PAL.blueLight, PAL.blueDeep);
  }

  if (wingId === 'hall_stealth') {
    // Chamfered noisy oak deck [5..9, 3..6] with irregular corner trim
    const dx = 5 * 16 - camX;
    const dy = 3 * 16 - camY;
    roundBox(ctx, dx, dy, 80, 64, PAL.inkMid);
    for (let y = 3; y <= 6; y++) {
      for (let x = 5; x <= 9; x++) {
        if (x === 7 && y === 4) continue;
        const tx = x * 16 - camX;
        const ty = y * 16 - camY;
        r(ctx, tx + 1, ty + 1, 14, 14, PAL.timberLight);
        r(ctx, tx + 2, ty + 5, 12, 1, PAL.timberMid);
        r(ctx, tx + 2, ty + 11, 12, 1, PAL.timberMid);
        r(ctx, tx + 3, ty + 3, 1, 1, PAL.timberDark);
        if (x === 5 && y === 3) r(ctx, tx, ty, 3, 3, '#C9CEDB');
        if (x === 9 && y === 3) r(ctx, tx + 13, ty, 3, 3, '#C9CEDB');
        if (x === 5 && y === 6) r(ctx, tx, ty + 13, 3, 3, '#C9CEDB');
        if (x === 9 && y === 6) r(ctx, tx + 13, ty + 13, 3, 3, '#C9CEDB');
      }
    }

    const cone = engine.getHallGuardVisionTiles();
    const alert = engine.hallRuntime.guardAlertLevel;
    ctx.fillStyle =
      alert === 'WARN'
        ? 'rgba(240, 164, 68, 0.48)'
        : alert === 'BRISK_SOUTH'
          ? 'rgba(218, 88, 78, 0.36)'
          : 'rgba(255, 240, 136, 0.28)';
    for (const [vx, vy] of cone) {
      ctx.fillRect(vx * 16 - camX, vy * 16 - camY, 16, 16);
    }

    if (engine.hallRuntime.lureTimer > 0) {
      const pulse = (Math.floor(engine.animTime * 6) % 3) * 4 + 4;
      ctx.strokeStyle = PAL.goldLight;
      ctx.lineWidth = 1;
      ctx.strokeRect(2 * 16 - camX + 8 - pulse, 2 * 16 - camY + 8 - pulse, pulse * 2, pulse * 2);
    }
  }

  if (wingId === 'hall_pattern') {
    const activeLight = engine.hallRuntime.obeliskActiveLight;
    const plates: Array<{ key: string; pos: [number, number]; col: string; deep: string }> = [
      { key: 'north', pos: [7, 2], col: PAL.goldLight, deep: PAL.goldMid },
      { key: 'east', pos: [10, 4], col: PAL.greenHighlight, deep: PAL.greenMid },
      { key: 'south', pos: [7, 6], col: PAL.redLight, deep: PAL.redMid },
      { key: 'west', pos: [4, 4], col: PAL.waterBright, deep: PAL.blueMid },
    ];
    for (const p of plates) {
      const lit =
        activeLight === p.key || (engine.save.x === p.pos[0] && engine.save.y === p.pos[1]);
      const tx = p.pos[0] * 16 - camX;
      const ty = p.pos[1] * 16 - camY;
      drawShadow(ctx, tx + 1, ty + 12, 14, 3);
      drawChamfer3Q(
        ctx,
        tx + 1,
        ty + 2,
        14,
        12,
        5,
        PAL.white,
        lit ? p.col : PAL.creamDark,
        lit ? p.deep : PAL.slate,
        PAL.inkMid
      );
      // Diamond bevel seal pip in center
      r(ctx, tx + 6, ty + 4, 4, 2, lit ? PAL.white : p.deep);
      r(ctx, tx + 7, ty + 3, 2, 4, lit ? PAL.white : p.deep);
    }
  }
}

export function pushHallWingDrawables(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  wingId: HallScenarioId,
  camX: number,
  camY: number,
  drawables: Array<{ ySort: number; draw: () => void }>
): void {
  const scenario = HALL_SCENARIOS[wingId];
  const tick3 = Math.floor(engine.animTime * 5) % 3;

  for (const ent of scenario.entities) {
    if (ent.slot_id === 'floor_grid' || ent.slot_id === 'door_north') continue;
    if (ent.entity_id === 'zelda_frost_sheet') continue;

    const tileX =
      ent.entity_id === 'zelda_heavy_statue' ? engine.hallRuntime.statuePos[0] : ent.x;
    const tileY =
      ent.entity_id === 'zelda_heavy_statue' ? engine.hallRuntime.statuePos[1] : ent.y;

    drawables.push({
      ySort: tileY * 16,
      draw: () => {
        const x = tileX * 16 - camX;
        const y = tileY * 16 - camY;
        renderAdventureHallProp(ctx, engine, wingId, ent, x, y, camX, camY, tick3);
      },
    });
  }

  if (wingId === 'hall_stealth') {
    const [gx, gy] = engine.hallRuntime.guardPos;
    drawables.push({
      ySort: gy * 16,
      draw: () => {
        const sx = gx * 16 - camX;
        const sy = gy * 16 - camY;
        drawCharacterSprite(ctx, 'GYM_LEADER', engine.hallRuntime.guardDir, 0, sx, sy, engine.animTime);
        const lx = engine.hallRuntime.guardDir === 'LEFT' ? sx + 1 : sx + 12;
        roundBox(ctx, lx, sy + 8, 3, 4, PAL.ink);
        r(ctx, lx + 1, sy + 9, 1, 2, PAL.goldLight);
        if (engine.hallRuntime.guardAlertLevel === 'WARN') {
          drawEmoteBubble(ctx, '!', sx, sy, engine.animTime);
        } else if (engine.hallRuntime.lureTimer > 0) {
          drawEmoteBubble(ctx, '?', sx, sy, engine.animTime);
        }
      },
    });
  }
}

function renderAdventureHallProp(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  wingId: HallScenarioId,
  ent: HallEntityDef,
  x: number,
  y: number,
  camX: number,
  camY: number,
  tick3: number
): void {
  if (ent.entity_id === 'zelda_heavy_statue') {
    // Octagonal Recall Plinth at [2,2]
    const rx = 2 * 16 - camX;
    const ry = 2 * 16 - camY;
    roundBox(ctx, rx + 2, ry + 3, 12, 11, PAL.ink);
    roundBox(ctx, rx + 3, ry + 4, 10, 8, PAL.creamDark);
    roundBox(ctx, rx + 4, ry + 5, 8, 5, PAL.slate);
    roundBox(ctx, rx + 6, ry + 6, 4, 3, PAL.waterBright);

    // Sculptural Guardian Statue: wide chamfered plinth, notched broad shoulders, domed horned head rising to y-2
    drawShadow(ctx, x + 1, y + 13, 14, 3);
    drawChamfer3Q(ctx, x + 1, y + 10, 14, 5, 2, PAL.white, PAL.creamDark, PAL.slate, PAL.inkMid);
    drawChamfer3Q(ctx, x + 2, y + 4, 12, 7, 3, PAL.white, PAL.creamDark, PAL.slate, PAL.inkMid);
    drawChamfer3Q(ctx, x + 4, y - 2, 8, 7, 3, PAL.white, PAL.cream, PAL.creamDark, PAL.slate);
    r(ctx, x + 5, y + 2, 2, 2, PAL.ink);
    r(ctx, x + 9, y + 2, 2, 2, PAL.ink);
    return;
  }

  if (ent.entity_id === 'zelda_crystal_switch' || ent.entity_id === 'echo_resonator_bell') {
    const isZelda = ent.entity_id === 'zelda_crystal_switch';
    drawSteppedOctagonPedestal(ctx, x, y);

    if (isZelda) {
      const isRed = getHallLayerFlag(engine.save, wingId, 'crystal_state') === 'red';
      const col = isRed ? PAL.redMid : PAL.blueMid;
      const hi = isRed ? PAL.redLight : PAL.blueLight;
      // Red/blue faceted crystal mounted cleanly onto the octagonal top cap
      r(ctx, x + 5, y + 4, 6, 2, PAL.ink);
      r(ctx, x + 7, y - 4, 2, 2, PAL.ink);
      r(ctx, x + 6, y - 2, 4, 2, PAL.ink);
      r(ctx, x + 5, y, 6, 5, PAL.ink);
      r(ctx, x + 6, y - 1, 4, 5, col);
      r(ctx, x + 7, y - 3, 2, 3, hi);
      r(ctx, x + 6, y, 1, 3, PAL.white);
      if (tick3 === 0) r(ctx, x + 7, y - 3, 1, 1, PAL.white);
    } else {
      const isEcho = getHallLayerFlag(engine.save, wingId, 'active_sub_layer') === 'horror_echo';
      const col = isEcho ? PAL.lavenderMid : PAL.goldMid;
      const hi = isEcho ? PAL.magicGlow : PAL.goldLight;
      // Curved resonator yoke & domed bell perched on octagonal top cap
      r(ctx, x + 4, y - 1, 8, 6, PAL.ink);
      r(ctx, x + 5, y, 6, 5, PAL.inkMid);
      r(ctx, x + 6, y - 2, 4, 2, PAL.ink);
      r(ctx, x + 6, y - 1, 4, 5, col);
      r(ctx, x + 5, y + 2, 6, 2, col);
      r(ctx, x + 6, y, 2, 2, hi);
      r(ctx, x + 7, y + 4, 2, 1, PAL.white);
    }
    return;
  }

  if (ent.entity_id === 'pattern_reset_crystal') {
    drawOctagonPlinth(ctx, x, y);
    // Faceted tapered sky-cyan tuning crystal rising above plinth
    r(ctx, x + 7, y - 3, 2, 2, PAL.ink);
    r(ctx, x + 5, y - 1, 6, 3, PAL.ink);
    roundBox(ctx, x + 4, y + 1, 8, 8, PAL.ink);
    r(ctx, x + 6, y, 4, 8, PAL.waterBright);
    r(ctx, x + 5, y + 2, 6, 5, PAL.waterBright);
    r(ctx, x + 6, y + 1, 2, 3, PAL.white);
    return;
  }

  if (ent.entity_id === 'horror_hearth') {
    // Stepped brick chimney breast + protruding overhanging stone mantel + curved hearth arch
    drawShadow(ctx, x, y + 13, 16, 3);
    drawChamfer3Q(ctx, x + 3, y - 3, 10, 6, 2, PAL.creamDark, PAL.slate, PAL.inkMid, PAL.ink);
    drawChamfer3Q(ctx, x + 1, y + 2, 14, 13, 4, PAL.slate, PAL.inkMid, PAL.inkMid, PAL.ink);
    // Protruding mantel shelf overhanging left/right
    roundBox(ctx, x, y + 1, 16, 4, PAL.ink);
    r(ctx, x + 1, y + 2, 14, 2, PAL.creamDark);
    r(ctx, x + 2, y + 2, 10, 1, PAL.white);
    // Rounded arch firebox
    roundBox(ctx, x + 3, y + 7, 10, 8, PAL.ink);
    if (!hasHallItem(engine.save, wingId, 'item_brass_key')) {
      r(ctx, x + 4, y + 10, 8, 4, PAL.redMid);
      r(ctx, x + 5 + tick3, y + 8, 3, 3, PAL.goldLight);
      r(ctx, x + 6, y + 9, 2, 1, PAL.white);
    } else {
      r(ctx, x + 4, y + 10, 8, 4, PAL.inkMid);
    }
    return;
  }

  if (ent.entity_id === 'escape_phosphor_wall') {
    drawShadow(ctx, x + 1, y + 13, 14, 3);
    drawChamfer3Q(ctx, x + 1, y + 1, 14, 13, 4, PAL.creamDark, PAL.slate, PAL.inkMid, PAL.ink);
    if (getHallLayerFlag(engine.save, wingId, 'escape_uv_wall_read')) {
      roundBox(ctx, x + 3, y + 8, 10, 4, PAL.magicGlow);
      r(ctx, x + 4, y + 9, 8, 2, PAL.white);
    }
    return;
  }

  if (ent.entity_id === 'stealth_curtain_alcove') {
    // Stepped hiding floor border + arched cornice overhang + scalloped asymmetric velvet curtains
    roundBox(ctx, x, y + 11, 16, 5, PAL.goldMid);
    r(ctx, x + 2, y + 12, 12, 3, PAL.ink);
    r(ctx, x, y - 3, 16, 4, PAL.ink);
    r(ctx, x + 1, y - 2, 14, 2, PAL.timberMid);
    r(ctx, x + 2, y - 2, 10, 1, PAL.timberLight);
    roundBox(ctx, x + 1, y + 1, 14, 13, PAL.ink);
    r(ctx, x + 2, y + 2, 12, 2, PAL.inkMid);
    r(ctx, x + 2, y + 3, 4, 10, PAL.magentaDeep);
    r(ctx, x + 3, y + 4, 1, 8, PAL.magentaMid);
    r(ctx, x + 10, y + 3, 4, 10, PAL.magentaDeep);
    r(ctx, x + 12, y + 4, 1, 8, PAL.magentaMid);
    r(ctx, x + 6, y + 3, 4, 10, PAL.ink);
    return;
  }

  if (ent.entity_id === 'pattern_harmony_alcove') {
    const claimed = Boolean(getHallLayerFlag(engine.save, wingId, 'pattern_clean_bonus'));
    drawOctagonPlinth(ctx, x, y);
    drawChamfer3Q(ctx, x + 2, y - 2, 12, 12, 3, PAL.white, PAL.creamDark, PAL.slate, PAL.inkMid);
    roundBox(ctx, x + 4, y + 4, 8, 7, PAL.ink);
    if (!claimed) {
      r(ctx, x + 6, y + 5, 4, 5, PAL.goldLight);
      r(ctx, x + 7, y + 6, 2, 2, PAL.white);
    } else {
      r(ctx, x + 5, y + 5, 6, 5, PAL.inkMid);
    }
    return;
  }

  if (ent.entity_id === 'pattern_singing_obelisk') {
    const active = engine.hallRuntime.obeliskActiveLight;
    const glow =
      active === 'north'
        ? PAL.goldLight
        : active === 'east'
          ? PAL.greenHighlight
          : active === 'south'
            ? PAL.redLight
            : active === 'west'
              ? PAL.waterBright
              : PAL.magentaLight;
    drawSteppedOctagonPedestal(ctx, x, y);
    // Segmented tapering obelisk mounted onto the octagonal top cap
    r(ctx, x + 7, y - 5, 2, 2, PAL.ink);
    r(ctx, x + 6, y - 3, 4, 3, PAL.ink);
    r(ctx, x + 5, y, 6, 6, PAL.ink);
    // Segmented stone bands & resonant glowing seams
    r(ctx, x + 6, y + 3, 4, 2, PAL.lavenderDeep);
    r(ctx, x + 6, y + 2, 4, 1, glow);
    r(ctx, x + 6, y, 4, 2, PAL.lavenderMid);
    r(ctx, x + 6, y - 1, 4, 1, glow);
    r(ctx, x + 7, y - 4, 2, 3, glow);
    r(ctx, x + 7, y - 4, 1, 2, PAL.white);
    return;
  }

  if (ent.entity_id === 'echo_shadow_rubble') {
    const sub = (getHallLayerFlag(engine.save, wingId, 'active_sub_layer') as string) ?? 'day';
    if (sub === 'horror_echo') {
      // Irregular chipped walkable ash shards inside broken perimeter
      roundBox(ctx, x + 2, y + 9, 11, 5, PAL.inkMid);
      r(ctx, x + 3, y + 10, 5, 3, PAL.slate);
      r(ctx, x + 9, y + 11, 4, 2, PAL.creamDark);
      r(ctx, x + 4, y + 11, 2, 1, PAL.creamDark);
      return;
    }
    // Asymmetric stacked timber crates (left taller, right angled lower)
    drawShadow(ctx, x, y + 13, 15, 3);
    drawChamfer3Q(ctx, x + 1, y - 1, 9, 14, 4, PAL.cream, PAL.timberLight, PAL.timberMid, PAL.timberDark);
    drawChamfer3Q(ctx, x + 7, y + 5, 8, 9, 3, PAL.cream, PAL.timberLight, PAL.timberMid, PAL.timberDark);
    return;
  }

  if (ent.entity_id === 'horror_tape_desk' || ent.entity_id === 'stealth_captain_desk') {
    drawSteppedOctagonPedestal(ctx, x, y);
    if (ent.entity_id === 'horror_tape_desk') {
      // Compact reel-to-reel tape recorder + tucked cream note on the octagonal top cap
      roundBox(ctx, x + 4, y, 8, 6, PAL.ink);
      r(ctx, x + 5, y + 1, 6, 4, PAL.timberDark);
      r(ctx, x + 5, y + 1, 2, 2, PAL.creamDark);
      r(ctx, x + 9, y + 1, 2, 2, PAL.creamDark);
      r(ctx, x + 5 + (tick3 % 2), y + 1, 1, 1, PAL.ink);
      r(ctx, x + 9 + (tick3 % 2), y + 1, 1, 1, PAL.ink);
      r(ctx, x + 7, y + 4, 2, 1, tick3 === 0 ? PAL.redLight : PAL.redMid);
      // Tucked investigation note corner
      r(ctx, x + 9, y + 4, 3, 2, PAL.cream);
    } else {
      // Open captain logbook + warm lantern perched on the octagonal top cap
      r(ctx, x + 4, y + 2, 5, 4, PAL.ink);
      r(ctx, x + 5, y + 2, 3, 3, PAL.cream);
      r(ctx, x + 6, y + 3, 2, 1, PAL.inkMid);
      r(ctx, x + 6, y + 5, 1, 1, PAL.redMid);
      // Brass mini-lantern beside logbook
      r(ctx, x + 9, y, 3, 5, PAL.ink);
      r(ctx, x + 10, y + 1, 1, 3, PAL.goldLight);
    }
    return;
  }

  if (ent.entity_id === 'escape_terminal') {
    drawSteppedOctagonPedestal(ctx, x, y);
    // Compact sloped console seated cleanly on the octagonal top cap
    roundBox(ctx, x + 4, y - 2, 8, 8, PAL.ink);
    r(ctx, x + 5, y - 1, 6, 6, PAL.creamDark);
    r(ctx, x + 5, y - 1, 6, 1, PAL.white);
    const powered = Boolean(getHallLayerFlag(engine.save, wingId, 'escape_terminal_powered'));
    const verified = Boolean(getHallLayerFlag(engine.save, wingId, 'escape_code_verified'));
    r(ctx, x + 5, y, 6, 3, PAL.ink);
    r(ctx, x + 6, y + 1, 4, 1, powered ? PAL.magicGlow : verified ? PAL.goldLight : PAL.inkMid);
    // Crisp console status indicators along lip
    r(ctx, x + 5, y + 4, 1, 1, powered ? PAL.magicGlow : tick3 !== 0 ? PAL.redLight : PAL.redDeep);
    r(ctx, x + 7, y + 4, 1, 1, verified ? PAL.goldLight : PAL.slate);
    r(ctx, x + 9, y + 4, 1, 1, powered ? PAL.greenHighlight : PAL.slate);
    return;
  }

  if (ent.entity_id === 'horror_grandfather_clock' || ent.entity_id === 'echo_noon_clock') {
    // Narrow waisted cabinet + stepped base feet + wide protruding round clock dial head rising to y-3!
    drawShadow(ctx, x + 2, y + 13, 12, 3);
    r(ctx, x + 4, y + 12, 2, 3, PAL.ink);
    r(ctx, x + 10, y + 12, 2, 3, PAL.ink);
    drawChamfer3Q(ctx, x + 4, y + 5, 8, 9, 2, PAL.timberLight, PAL.timberMid, PAL.timberDark, PAL.ink);
    // Wider protruding circular clock dial crown
    roundBox(ctx, x + 2, y - 3, 12, 10, PAL.ink);
    roundBox(ctx, x + 3, y - 2, 10, 8, PAL.timberMid);
    roundBox(ctx, x + 5, y, 6, 5, PAL.cream);
    r(ctx, x + 7, y + 1, 1, 2, PAL.ink);
    r(ctx, x + 7, y + 2, 2, 1, PAL.ink);
    r(ctx, x + 6, y + 8, 4, 3, PAL.ink);
    r(ctx, x + 7 + (tick3 % 2), y + 9, 1, 2, PAL.goldMid);
    return;
  }

  if (ent.entity_id === 'zelda_relic_chest') {
    // Curved domed arched chest lid over beveled mahogany base
    drawShadow(ctx, x + 1, y + 13, 14, 3);
    roundBox(ctx, x + 2, y + 2, 12, 12, PAL.ink);
    roundBox(ctx, x + 3, y + 2, 10, 5, PAL.goldMid);
    r(ctx, x + 4, y + 2, 8, 1, PAL.goldLight);
    r(ctx, x + 3, y + 7, 10, 6, PAL.timberDark);
    if (!getHallLayerFlag(engine.save, wingId, 'zelda_bonus_opened')) {
      r(ctx, x + 7, y + 6, 2, 3, PAL.white);
    } else {
      r(ctx, x + 4, y + 4, 8, 3, PAL.ink);
    }
    return;
  }

  if (ent.entity_id === 'horror_curio_cabinet' || ent.entity_id === 'escape_uv_cabinet') {
    const isHorror = ent.entity_id === 'horror_curio_cabinet';
    const hasInside = isHorror
      ? !hasHallItem(engine.save, wingId, 'item_fireplace_tongs')
      : !hasHallItem(engine.save, wingId, 'item_uv_flashlight');
    drawShadow(ctx, x + 1, y + 13, 14, 3);
    // Carved corner cabinet feet with shadow gap
    r(ctx, x + 3, y + 12, 2, 3, PAL.ink);
    r(ctx, x + 11, y + 12, 2, 3, PAL.ink);
    drawChamfer3Q(
      ctx,
      x + 2,
      y,
      12,
      13,
      3,
      isHorror ? PAL.timberLight : PAL.creamDark,
      isHorror ? PAL.timberMid : PAL.slate,
      isHorror ? PAL.timberDark : PAL.inkMid,
      PAL.ink
    );
    // Overhanging overhanging cornice crown at top
    roundBox(ctx, x + 1, y - 2, 14, 3, PAL.ink);
    r(ctx, x + 2, y - 1, 12, 2, isHorror ? PAL.timberLight : PAL.white);
    roundBox(ctx, x + 4, y + 4, 8, 7, PAL.ink);
    if (hasInside) {
      r(ctx, x + 5, y + 7, 6, 2, isHorror ? PAL.goldLight : PAL.magicGlow);
      r(ctx, x + 6, y + 6, 2, 1, PAL.white);
    } else {
      r(ctx, x + 5, y + 6, 6, 4, PAL.inkMid);
    }
    return;
  }

  if (ent.entity_id === 'stealth_bell_stand') {
    // Round bevel-top stand with draped red felt runner & bright domed bell
    drawShadow(ctx, x + 2, y + 13, 12, 3);
    r(ctx, x + 4, y + 11, 2, 3, PAL.ink);
    r(ctx, x + 10, y + 11, 2, 3, PAL.ink);
    drawChamfer3Q(ctx, x + 2, y + 3, 12, 10, 5, PAL.timberLight, PAL.timberMid, PAL.timberDark, PAL.ink);
    roundBox(ctx, x + 4, y + 4, 8, 4, PAL.redDeep);
    if (!hasHallItem(engine.save, wingId, 'item_service_bell')) {
      roundBox(ctx, x + 6, y + 1, 4, 4, PAL.ink);
      r(ctx, x + 7, y + 2, 2, 2, PAL.goldLight);
      r(ctx, x + 7, y + 1, 1, 1, PAL.white);
    }
    return;
  }

  if (ent.entity_id === 'stealth_power_breaker') {
    drawShadow(ctx, x + 2, y + 13, 12, 3);
    drawChamfer3Q(ctx, x + 2, y + 1, 12, 13, 4, PAL.white, PAL.creamDark, PAL.slate, PAL.inkMid);
    const thrown = Boolean(getHallLayerFlag(engine.save, wingId, 'stealth_breaker_thrown'));
    roundBox(ctx, x + 5, y + 7, 6, 4, PAL.ink);
    r(ctx, x + 7, thrown ? y + 9 : y + 7, 2, 2, thrown ? PAL.magicGlow : PAL.redMid);
    return;
  }

  if (ent.entity_id === 'escape_crest_painting' || ent.entity_id === 'echo_split_portrait') {
    // Tilted wooden A-frame easel legs + top crown finial breaking wall edge
    drawShadow(ctx, x + 2, y + 13, 12, 3);
    r(ctx, x + 3, y + 11, 2, 4, PAL.ink);
    r(ctx, x + 11, y + 11, 2, 4, PAL.ink);
    r(ctx, x + 7, y - 2, 2, 3, PAL.ink);
    drawChamfer3Q(ctx, x + 2, y + 1, 12, 11, 3, PAL.timberLight, PAL.timberMid, PAL.timberDark, PAL.ink);
    roundBox(ctx, x + 3, y + 4, 10, 7, PAL.goldMid);
    r(ctx, x + 4, y + 5, 8, 5, PAL.cream);
    if (ent.entity_id === 'escape_crest_painting') {
      r(ctx, x + 5, y + 6, 2, 2, PAL.redMid);
      r(ctx, x + 7, y + 8, 2, 2, PAL.blueMid);
      r(ctx, x + 9, y + 6, 2, 2, PAL.goldMid);
    } else {
      r(ctx, x + 4, y + 5, 4, 5, PAL.goldLight);
      r(ctx, x + 8, y + 5, 4, 5, PAL.lavenderMid);
    }
    return;
  }

  drawShadow(ctx, x + 2, y + 13, 12, 3);
  drawChamfer3Q(ctx, x + 2, y + 1, 12, 13, 4, PAL.timberLight, PAL.timberMid, PAL.timberDark, PAL.ink);
  r(ctx, x + 7, y + 6, 2, 5, PAL.ink);
}

export function renderHallWingAtmosphere(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  wingId: HallScenarioId,
  camX: number,
  camY: number
): void {
  if (wingId === 'hall_echo_shift') {
    const sw = ctx.canvas?.width || 320;
    const sh = ctx.canvas?.height || 240;
    const sub = (getHallLayerFlag(engine.save, wingId, 'active_sub_layer') as string) ?? 'day';
    if (sub === 'horror_echo') {
      ctx.fillStyle = 'rgba(28, 26, 48, 0.34)';
      ctx.fillRect(0, 0, sw, sh);
      ctx.fillStyle = 'rgba(124, 196, 248, 0.08)';
      ctx.fillRect(Math.round(3 * 16 - camX), Math.round(16 - camY), 32, 128);
      ctx.fillRect(Math.round(10 * 16 - camX), Math.round(16 - camY), 32, 128);
      for (let i = 0; i < 10; i++) {
        const mx = Math.round((i * 31 + engine.animTime * 8) % sw);
        const my = Math.round((i * 23 + Math.sin(engine.animTime * 1.8 + i) * 7) % sh);
        r(ctx, mx, my, 2, 2, PAL.magicGlow);
      }
    }
  }

  if (engine.mode === 'OVERWORLD') {
    const facingEnt = engine.getFacingHallEntity(wingId);
    if (facingEnt) {
      const fx =
        facingEnt.entity_id === 'zelda_heavy_statue'
          ? engine.hallRuntime.statuePos[0] * 16 - camX
          : facingEnt.x * 16 - camX;
      const fy =
        facingEnt.entity_id === 'zelda_heavy_statue'
          ? engine.hallRuntime.statuePos[1] * 16 - camY
          : facingEnt.y * 16 - camY;
      const phase = resolveHallCluePhase(engine.save, wingId, facingEnt);
      const bob = Math.floor(engine.animTime * 4) % 2;
      const bx = fx + 3;
      const by = Math.max(2, fy - 12) + bob;
      roundBox(ctx, bx, by, 10, 9, PAL.ink);
      roundBox(ctx, bx + 1, by + 1, 8, 7, PAL.cream);
      if (phase === 'resolved') {
        r(ctx, bx + 3, by + 4, 1, 2, PAL.greenMid);
        r(ctx, bx + 4, by + 5, 1, 1, PAL.greenMid);
        r(ctx, bx + 5, by + 4, 1, 1, PAL.greenMid);
        r(ctx, bx + 6, by + 3, 1, 1, PAL.greenMid);
      } else if (phase === 'after') {
        r(ctx, bx + 4, by + 2, 2, 3, PAL.redMid);
        r(ctx, bx + 4, by + 6, 2, 1, PAL.ink);
      } else {
        r(ctx, bx + 3, by + 2, 4, 1, PAL.goldMid);
        r(ctx, bx + 5, by + 3, 2, 1, PAL.goldMid);
        r(ctx, bx + 4, by + 4, 2, 1, PAL.goldMid);
        r(ctx, bx + 4, by + 6, 2, 1, PAL.ink);
      }
    }
  }
}

export function renderHallMinigameModal(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  drawGbaPanel: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    bg?: string,
    outerBorder?: string,
    innerAccent?: string
  ) => void
): void {
  const mg = engine.hallRuntime.activeMinigame;
  if (!mg) return;

  const sw = ctx.canvas?.width || 320;
  const sh = ctx.canvas?.height || 240;
  const mw = 216;
  const mh = 112;
  const mx = Math.floor((sw - mw) / 2);
  const my = Math.floor((sh - mh) / 2);

  drawGbaPanel(ctx, mx, my, mw, mh, PAL.cream, PAL.ink, PAL.goldMid);
  drawPixelText(ctx, mg.config.title.toUpperCase(), mx + 12, my + 10, PAL.ink, PAL.goldLight);

  const lines = wrapPixelText(mg.feedbackText, mw - 24).slice(0, 2);
  lines.forEach((l, i) => drawPixelText(ctx, l, mx + 12, my + 23 + i * 10, PAL.inkMid));

  if (mg.kind === 'timing_bar') {
    const bar = mg as ActiveTimingBar;
    const bx = mx + 14;
    const by = my + 50;
    const bw = mw - 28;
    const bh = 18;
    roundBox(ctx, bx, by, bw, bh, PAL.ink);
    roundBox(ctx, bx + 2, by + 2, bw - 4, bh - 4, PAL.inkMid);

    const zx = bx + 2 + (bar.targetCenter - bar.config.zone_width / 2) * (bw - 4);
    const zw = bar.config.zone_width * (bw - 4);
    r(ctx, zx, by + 2, zw, bh - 4, PAL.greenMid);
    r(ctx, zx, by + 2, zw, 2, PAL.greenHighlight);

    const cx = bx + 2 + bar.cursor * (bw - 8);
    roundBox(ctx, cx, by - 2, 4, bh + 4, PAL.goldLight);
    r(ctx, cx + 1, by - 1, 2, bh + 2, PAL.redMid);

    drawPixelText(
      ctx,
      `BEATS:${bar.hits}/${bar.config.beats}   A:LOCK  B:BACK`,
      mx + 14,
      my + 88,
      PAL.ink
    );
  } else {
    const dial = mg as ActiveRingDial;
    const count = dial.config.dial_count;
    const spacing = 42;
    const startX = Math.floor(sw / 2 - ((count - 1) * spacing) / 2 - 14);
    for (let i = 0; i < count; i++) {
      const dx = startX + i * spacing;
      const focused = i === dial.focusedDial;
      drawGbaPanel(
        ctx,
        dx,
        my + 46,
        28,
        28,
        focused ? PAL.goldLight : PAL.white,
        PAL.ink,
        focused ? PAL.redMid : PAL.slate
      );
      const val = dial.config.dials[i][dial.dialIndices[i]];
      drawPixelText(ctx, val, dx + (val.length > 1 ? 8 : 11), my + 56, PAL.ink);
    }
    drawPixelText(ctx, 'L/R:DIAL U/D:TURN A:OK B:EXIT', mx + 12, my + 90, PAL.ink);
  }
}
