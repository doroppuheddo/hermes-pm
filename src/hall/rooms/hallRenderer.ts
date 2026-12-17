import { GBA_HEIGHT, GBA_WIDTH } from '../../game/graphics/renderer';
import { HallEngine } from '../core/HallEngine';
import { ActiveRingDial, ActiveTimingBar } from '../mechanics/minigames';
import { HallEntityDef, HallPalette, HallScenarioId } from '../types';
import {
  GAUNTLET_ORDER,
  HALL_HEIGHT_TILES,
  HALL_ITEMS,
  HALL_PALETTES,
  HALL_SCENARIOS,
  HALL_TILE_PX,
  HALL_WIDTH_TILES,
  isOuterHallWall,
} from './mansionHallGeometry';

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  pxRect(ctx, x + 1, y, w - 2, h, color);
  pxRect(ctx, x, y + 1, w, Math.max(1, h - 2), color);
}

function drawVolume3Q(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  topH: number,
  ink: string,
  topHi: string,
  topFill: string,
  frontFill: string,
  frontDark: string
): void {
  // Grounding outline silhouette
  pxRect(ctx, x + 1, y, w - 2, h, ink);
  pxRect(ctx, x, y + 1, w, h - 2, ink);

  // Horizontal top plane (lightest surface facing up)
  const clampedTopH = Math.max(2, Math.min(h - 4, topH));
  pxRect(ctx, x + 1, y + 1, w - 2, clampedTopH, topFill);
  pxRect(ctx, x + 1, y + 1, w - 3, 1, topHi); // top-left highlight bevel
  pxRect(ctx, x + 1, y + clampedTopH, w - 2, 1, topHi); // crisp 3/4 front lip edge

  // Vertical front elevation face (shaded below the lip)
  const frontY = y + clampedTopH + 1;
  const frontH = Math.max(1, y + h - 1 - frontY);
  pxRect(ctx, x + 1, frontY, w - 2, frontH, frontFill);
  if (frontH >= 3) {
    pxRect(ctx, x + 1, y + h - 2, w - 2, 1, frontDark);
  }
}

function drawSteppedOctagonPedestalHall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pal: HallPalette
): void {
  const ink = pal.room.ink_outline;
  const hi = '#FFFFFF';
  const topHi = pal.room.wall_trim;
  const mid = pal.room.wall_mid;
  const dark = pal.room.wall_dark;
  const deck = pal.room.floor_shadow;

  // Grounding shadow following chamfered octagonal footprint
  pxRect(ctx, x + 1, y + 12, 14, 2, pal.room.floor_shadow);
  pxRect(ctx, x + 2, y + 14, 12, 1, pal.room.floor_shadow);
  pxRect(ctx, x + 4, y + 15, 8, 1, pal.room.floor_shadow);

  // Lower tier: wide octagonal plinth (8 -> 12 -> 14 -> 12 -> 8)
  pxRect(ctx, x + 4, y + 7, 8, 8, ink);
  pxRect(ctx, x + 2, y + 8, 12, 6, ink);
  pxRect(ctx, x + 1, y + 9, 14, 4, ink);
  pxRect(ctx, x + 4, y + 8, 8, 3, topHi);
  pxRect(ctx, x + 2, y + 9, 12, 2, topHi);
  pxRect(ctx, x + 2, y + 10, 10, 1, hi);
  pxRect(ctx, x + 2, y + 11, 2, 2, topHi);
  pxRect(ctx, x + 4, y + 11, 8, 2, mid);
  pxRect(ctx, x + 12, y + 11, 2, 2, dark);
  pxRect(ctx, x + 3, y + 12, 1, 1, mid);
  pxRect(ctx, x + 4, y + 13, 8, 1, dark);
  pxRect(ctx, x + 12, y + 12, 1, 1, dark);

  // Upper tier: narrower octagonal step rising cleanly above base (6 -> 8 -> 10 -> 8 -> 6)
  pxRect(ctx, x + 5, y + 2, 6, 9, ink);
  pxRect(ctx, x + 4, y + 3, 8, 7, ink);
  pxRect(ctx, x + 3, y + 4, 10, 5, ink);
  pxRect(ctx, x + 5, y + 3, 6, 1, hi);
  pxRect(ctx, x + 4, y + 4, 8, 3, topHi);
  pxRect(ctx, x + 4, y + 4, 1, 2, hi);
  pxRect(ctx, x + 5, y + 4, 6, 2, deck);
  pxRect(ctx, x + 5, y + 4, 6, 1, dark);
  pxRect(ctx, x + 5, y + 6, 6, 1, hi);
  pxRect(ctx, x + 4, y + 6, 1, 1, hi);
  pxRect(ctx, x + 4, y + 7, 1, 2, topHi);
  pxRect(ctx, x + 5, y + 7, 6, 1, hi);
  pxRect(ctx, x + 5, y + 8, 6, 1, mid);
  pxRect(ctx, x + 11, y + 7, 1, 2, dark);
  pxRect(ctx, x + 5, y + 9, 6, 1, dark);
}

function drawConvexBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ink: string,
  shadow: string,
  mid: string,
  hi: string
): void {
  pxRect(ctx, x + 1, y, w - 2, h, ink);
  pxRect(ctx, x, y + 1, w, h - 2, ink);
  pxRect(ctx, x + 1, y + 1, w - 2, h - 2, shadow);
  if (w > 4 && h > 4) {
    pxRect(ctx, x + 1, y + 1, w - 3, h - 3, mid);
    pxRect(ctx, x + 2, y + 2, Math.max(2, Math.floor((w - 5) / 2)), 2, hi);
    pxRect(ctx, x + 2, y + 2, 2, Math.max(2, Math.floor((h - 5) / 2)), hi);
  }
}

function drawUiFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: HallPalette
): void {
  pxRect(ctx, x + 1, y, w - 2, h, pal.ui_box.border_outer);
  pxRect(ctx, x, y + 1, w, h - 2, pal.ui_box.border_outer);
  pxRect(ctx, x + 1, y + 1, w - 2, h - 2, pal.ui_box.border_inner);
  pxRect(ctx, x + 3, y + 3, w - 6, h - 6, pal.ui_box.bg);
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (test.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function renderHallFrame(ctx: CanvasRenderingContext2D, engine: HallEngine): void {
  ctx.imageSmoothingEnabled = false;
  const pal = engine.getActivePalette();

  if (engine.mode === 'HUB') {
    renderHubScreen(ctx, engine);
    renderDitherOverlay(ctx, engine, pal);
    return;
  }

  pxRect(ctx, 0, 0, GBA_WIDTH, GBA_HEIGHT, '#15121E');
  const offsetX = Math.floor((GBA_WIDTH - HALL_WIDTH_TILES * HALL_TILE_PX) / 2);
  const offsetY = Math.floor((GBA_HEIGHT - HALL_HEIGHT_TILES * HALL_TILE_PX) / 2);
  ctx.save();
  ctx.translate(offsetX, offsetY);

  // 1. Base Mansion Hall Geometry (15x10 tiles = 240x160 centered inside 320x240)
  renderHallFloorAndWalls(ctx, engine, pal);

  // 2. Scenario Floor Grid Mechanics
  renderFloorGridLayer(ctx, engine, pal);

  // 3. Slot Props (Y-sorted 3/4 silhouettes with grounding shadows)
  const scenario = engine.getScenario();
  const slotProps = scenario.entities
    .filter((ent) => ent.slot_id !== 'floor_grid')
    .sort((a, b) => {
      const ay =
        a.entity_id === 'zelda_heavy_statue'
          ? engine.state.roomEphemeral.statuePos[1]
          : a.y;
      const by =
        b.entity_id === 'zelda_heavy_statue'
          ? engine.state.roomEphemeral.statuePos[1]
          : b.y;
      return ay - by;
    });

  // Render actors interleaved cleanly by tile row (Y-depth sorting)
  const playerDrawY = Math.round(
    (engine.fromY + (engine.toY - engine.fromY) * engine.moveProgress) * HALL_TILE_PX
  );
  const playerDrawX = Math.round(
    (engine.fromX + (engine.toX - engine.fromX) * engine.moveProgress) * HALL_TILE_PX
  );
  const playerSortY = playerDrawY / HALL_TILE_PX;
  const guardSortY =
    scenario.scenario_id === 'hall_stealth'
      ? engine.state.roomEphemeral.guardPos[1]
      : 999;

  let playerDrawn = false;
  let guardDrawn = scenario.scenario_id !== 'hall_stealth';

  for (const ent of slotProps) {
    const ey =
      ent.entity_id === 'zelda_heavy_statue'
        ? engine.state.roomEphemeral.statuePos[1]
        : ent.y;

    if (!guardDrawn && guardSortY <= ey) {
      if (!playerDrawn && playerSortY <= guardSortY) {
        renderHeroSprite(ctx, playerDrawX, playerDrawY, engine, pal);
        playerDrawn = true;
      }
      renderStealthGuard(ctx, engine, pal);
      guardDrawn = true;
    }
    if (!playerDrawn && playerSortY <= ey) {
      renderHeroSprite(ctx, playerDrawX, playerDrawY, engine, pal);
      playerDrawn = true;
    }
    renderSlotEntity(ctx, engine, ent, pal);
  }

  if (!guardDrawn && !playerDrawn) {
    if (guardSortY <= playerSortY) {
      renderStealthGuard(ctx, engine, pal);
      renderHeroSprite(ctx, playerDrawX, playerDrawY, engine, pal);
    } else {
      renderHeroSprite(ctx, playerDrawX, playerDrawY, engine, pal);
      renderStealthGuard(ctx, engine, pal);
    }
  } else {
    if (!guardDrawn) renderStealthGuard(ctx, engine, pal);
    if (!playerDrawn) renderHeroSprite(ctx, playerDrawX, playerDrawY, engine, pal);
  }

  // 4. Ambient floating dust motes / light shaft at north door
  renderAmbientMotes(ctx, engine, pal);

  // 5. Diegetic Context Pip above facing interactive slot (Zero-HUD clutter)
  if (engine.mode === 'PLAY') {
    const facingEnt = engine.getFacingInteractiveEntity();
    if (facingEnt) {
      const pipX =
        facingEnt.entity_id === 'zelda_heavy_statue'
          ? engine.state.roomEphemeral.statuePos[0] * HALL_TILE_PX + 3
          : facingEnt.x * HALL_TILE_PX + 3;
      const pipY = Math.max(
        2,
        (facingEnt.entity_id === 'zelda_heavy_statue'
          ? engine.state.roomEphemeral.statuePos[1]
          : facingEnt.y) *
          HALL_TILE_PX -
          12
      );
      const bob = Math.floor(engine.animTime * 4) % 2;
      const phase = engine.resolveCluePhase(facingEnt);
      const pipColor =
        phase === 'resolved'
          ? pal.cue_states.solved
          : phase === 'after'
          ? pal.cue_states.alert
          : pal.cue_states.neutral;
      drawUiFrame(ctx, pipX, pipY + bob, 10, 10, pal);
      pxRect(ctx, pipX + 4, pipY + bob + 2, 2, 3, pipColor);
      pxRect(ctx, pipX + 4, pipY + bob + 6, 2, 2, pipColor);
    }
  }

  // 6. Subtle temporary toast banner
  ctx.restore();
  if (engine.toastTimer > 0 && engine.toastText) {
    const tw = Math.min(280, engine.toastText.length * 6 + 14);
    const tx = Math.floor((GBA_WIDTH - tw) / 2);
    drawUiFrame(ctx, tx, 8, tw, 16, pal);
    ctx.fillStyle = pal.ui_box.text_highlight;
    ctx.font = 'bold 8px monospace';
    ctx.fillText(engine.toastText, tx + 7, 18);
  }

  // 7. Active Modals (Two-Tier Inspect / Minigame / Pause / Bag / Victory)
  if (engine.mode === 'INSPECT' && engine.inspectModal) {
    renderInspectModal(ctx, engine, pal);
  } else if (engine.mode === 'MINIGAME' && engine.activeMinigame) {
    renderMinigameOverlay(ctx, engine, pal);
  } else if (engine.mode === 'PAUSE_MENU') {
    renderPauseOverlay(ctx, engine, pal);
  } else if (engine.mode === 'BAG_VIEW') {
    renderBagOverlay(ctx, engine, pal);
  } else if (engine.mode === 'VICTORY_CARD') {
    renderVictoryCard(ctx, engine, pal);
  }

  // 8. Bayer Dither Transition Wipe
  renderDitherOverlay(ctx, engine, pal);
}

function renderHallFloorAndWalls(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  pxRect(ctx, 0, 0, HALL_WIDTH_TILES * HALL_TILE_PX, HALL_HEIGHT_TILES * HALL_TILE_PX, pal.room.floor_base);

  for (let y = 0; y < HALL_HEIGHT_TILES; y++) {
    for (let x = 0; x < HALL_WIDTH_TILES; x++) {
      const px = x * HALL_TILE_PX;
      const py = y * HALL_TILE_PX;
      if (isOuterHallWall(x, y)) {
        if (y === 0) {
          // 3/4 North Wall vertical masonry face + top parapet cap + wainscot baseboard
          pxRect(ctx, px, py, 16, 2, pal.room.ink_outline);
          pxRect(ctx, px, py + 2, 16, 2, pal.room.wall_trim); // upper ledge bevel
          pxRect(ctx, px, py + 4, 16, 8, pal.room.wall_mid); // vertical plaster/stone facade
          pxRect(ctx, px + ((x % 2) * 8 + 4) % 14, py + 5, 1, 6, pal.room.wall_dark);
          pxRect(ctx, px, py + 12, 16, 3, pal.room.wall_dark); // recessed baseboard plinth
          pxRect(ctx, px, py + 15, 16, 1, pal.room.ink_outline);
        } else if (y === HALL_HEIGHT_TILES - 1) {
          // South parapet cap overlooking the bottom perimeter
          pxRect(ctx, px, py, 16, 1, pal.room.ink_outline);
          pxRect(ctx, px, py + 1, 16, 3, pal.room.wall_trim);
          pxRect(ctx, px, py + 4, 16, 9, pal.room.wall_mid);
          pxRect(ctx, px, py + 13, 16, 3, pal.room.wall_dark);
        } else {
          // East & West side wall top ledge + inward-facing shaded edge
          pxRect(ctx, px, py, 16, 16, pal.room.wall_mid);
          if (x === 0) {
            pxRect(ctx, px, py, 10, 16, pal.room.wall_dark);
            pxRect(ctx, px + 10, py, 4, 16, pal.room.wall_mid);
            pxRect(ctx, px + 14, py, 1, 16, pal.room.wall_trim);
            pxRect(ctx, px + 15, py, 1, 16, pal.room.ink_outline);
          } else {
            pxRect(ctx, px, py, 1, 16, pal.room.ink_outline);
            pxRect(ctx, px + 1, py, 1, 16, pal.room.wall_trim);
            pxRect(ctx, px + 2, py, 4, 16, pal.room.wall_mid);
            pxRect(ctx, px + 6, py, 10, 16, pal.room.wall_dark);
          }
        }
      } else {
        // Restrained, calm grid floor with crisp hairline tile seams
        pxRect(ctx, px, py, 16, 16, pal.room.floor_base);
        pxRect(ctx, px, py, 16, 1, pal.room.floor_shadow);
        pxRect(ctx, px, py, 1, 16, pal.room.floor_shadow);

        // Subtle central runner carpet down column 7 leading to North Door
        if (x === 7 && y >= 1 && y <= 7) {
          pxRect(ctx, px + 2, py, 12, 16, pal.room.floor_shadow);
          pxRect(ctx, px + 3, py, 10, 16, pal.room.floor_detail);
        } else if ((x + y) % 2 === 0) {
          pxRect(ctx, px + 4, py + 5, 2, 1, pal.room.floor_detail);
        }

        // Grounded wall drop-shadows along North wall & Side walls (elevation cue!)
        if (y === 1) {
          pxRect(ctx, px, py, 16, 2, pal.room.floor_shadow);
        }
        if (x === 1) {
          pxRect(ctx, px, py, 2, 16, pal.room.floor_shadow);
        }
        if (x === HALL_WIDTH_TILES - 2) {
          pxRect(ctx, px + 14, py, 2, 16, pal.room.floor_shadow);
        }
      }
    }
  }

  // Door North archway at [7, 0] with 3/4 pilaster jambs & lintel overhang
  const dx = 7 * HALL_TILE_PX;
  const open = engine.isNorthDoorOpen();
  // Stone arch lintel
  pxRect(ctx, dx - 1, 0, 18, 4, pal.room.ink_outline);
  pxRect(ctx, dx, 1, 16, 2, pal.room.wall_trim);
  // Pilaster side jambs
  pxRect(ctx, dx, 3, 2, 13, pal.room.ink_outline);
  pxRect(ctx, dx + 14, 3, 2, 13, pal.room.ink_outline);
  pxRect(ctx, dx + 1, 4, 1, 11, pal.room.wall_trim);
  pxRect(ctx, dx + 14, 4, 1, 11, pal.room.wall_trim);

  if (open) {
    // Open luminous doorway with 2 recessed 3/4 threshold stairs
    pxRect(ctx, dx + 2, 3, 12, 13, pal.cue_states.solved);
    pxRect(ctx, dx + 4, 4, 8, 7, pal.ui_box.bg);
    pxRect(ctx, dx + 2, 11, 12, 2, pal.room.wall_mid);
    pxRect(ctx, dx + 2, 13, 12, 3, pal.room.wall_trim);
  } else {
    // Locked heavy recessed oak/steel door slab with iron band & alert lock emblem
    pxRect(ctx, dx + 2, 3, 12, 13, pal.room.ink_outline);
    pxRect(ctx, dx + 3, 4, 10, 11, pal.room.prop_shadow);
    pxRect(ctx, dx + 4, 4, 8, 9, pal.room.prop_mid);
    pxRect(ctx, dx + 3, 7, 10, 2, pal.room.wall_dark); // iron crossbar
    pxRect(ctx, dx + 6, 6, 4, 4, pal.cue_states.alert); // vivid lock core
    pxRect(ctx, dx + 7, 7, 2, 2, '#FFFFFF');
    // Door threshold shadow onto tile [7,1]
    pxRect(ctx, dx + 2, 16, 12, 2, pal.room.ink_outline);
  }
}

function renderFloorGridLayer(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  const id = engine.state.global.activeScenario;

  if (id === 'hall_horror') {
    for (const [cx, cy] of [
      [4, 5],
      [5, 5],
      [6, 6],
    ]) {
      pxRect(ctx, cx * 16 + 2, cy * 16 + 2, 12, 12, pal.room.floor_shadow);
      pxRect(ctx, cx * 16 + 3, cy * 16 + 4, 10, 2, pal.room.prop_shadow);
      pxRect(ctx, cx * 16 + 3, cy * 16 + 9, 10, 2, pal.room.prop_shadow);
    }
    // Scratch mark stone tile [10,6]
    pxRect(ctx, 10 * 16 + 2, 6 * 16 + 3, 12, 10, pal.room.ink_outline);
    pxRect(ctx, 10 * 16 + 3, 6 * 16 + 4, 10, 8, pal.room.floor_shadow);
    pxRect(ctx, 10 * 16 + 5, 6 * 16 + 6, 6, 1, pal.room.accent_secondary);
    pxRect(ctx, 10 * 16 + 6, 6 * 16 + 9, 4, 1, pal.room.accent_secondary);
  }

  if (id === 'hall_escape') {
    const powered = Boolean(engine.getLayerFlag('escape_terminal_powered'));
    const verified = Boolean(engine.getLayerFlag('escape_code_verified'));
    const wireCol = powered
      ? pal.cue_states.solved
      : verified && Math.floor(engine.animTime * 6) % 2 === 0
      ? pal.cue_states.neutral
      : pal.room.wall_trim;
    for (let y = 1; y <= 3; y++) {
      pxRect(ctx, 7 * 16 + 5, y * 16, 6, 16, pal.room.ink_outline);
      pxRect(ctx, 7 * 16 + 6, y * 16, 4, 16, pal.room.wall_dark);
      pxRect(ctx, 7 * 16 + 7, y * 16 + 1, 2, 14, wireCol);
    }
  }

  if (id === 'hall_zelda') {
    // Ice Sheet [9..12, 3..5] with crisp recessed/gleaming trim
    const shimmer = Math.floor(engine.animTime * 3) % 3;
    pxRect(ctx, 9 * 16 - 1, 3 * 16 - 1, 66, 50, pal.room.ink_outline);
    for (let y = 3; y <= 5; y++) {
      for (let x = 9; x <= 12; x++) {
        pxRect(ctx, x * 16, y * 16, 16, 16, '#8AD8F5');
        pxRect(ctx, x * 16 + 1, y * 16 + 1, 14, 14, '#B5EEFF');
        if ((x + y) % 2 === shimmer % 2) {
          pxRect(ctx, x * 16 + 3, y * 16 + 3, 4, 2, '#FFFFFF');
        }
      }
    }
    // Ice south vertical lip
    pxRect(ctx, 9 * 16, 6 * 16 - 2, 64, 2, '#5BA4C7');

    // Stone Bumper at [13,3] with 3/4 vertical face & shadow
    drawGroundShadow(ctx, 13 * 16 + 1, 3 * 16 + 13, 14, 3, pal.room.ink_outline);
    drawVolume3Q(
      ctx,
      13 * 16 + 1,
      3 * 16 + 1,
      14,
      14,
      6,
      pal.room.ink_outline,
      pal.room.prop_highlight,
      pal.room.wall_trim,
      pal.room.wall_mid,
      pal.room.wall_dark
    );

    // Pressure plate at [12, 6] (raised 3/4 button vs depressed)
    const pressed = Boolean(engine.getLayerFlag('zelda_plate_pressed'));
    if (pressed) {
      pxRect(ctx, 12 * 16 + 1, 6 * 16 + 2, 14, 12, pal.room.ink_outline);
      pxRect(ctx, 12 * 16 + 2, 6 * 16 + 3, 12, 10, pal.cue_states.solved);
      pxRect(ctx, 12 * 16 + 4, 6 * 16 + 5, 8, 6, '#8CE99A');
    } else {
      drawGroundShadow(ctx, 12 * 16 + 1, 6 * 16 + 12, 14, 3, pal.room.ink_outline);
      drawVolume3Q(
        ctx,
        12 * 16 + 1,
        6 * 16 + 2,
        14,
        12,
        5,
        pal.room.ink_outline,
        '#FFFFFF',
        pal.room.prop_highlight,
        pal.room.prop_mid,
        pal.room.prop_shadow
      );
    }

    // Red / Blue alternating 3/4 barrier pillars vs sunken sockets
    const crystal = (engine.getLayerFlag('crystal_state') as string) ?? 'red';
    const drawBarriers = (
      coords: Array<[number, number]>,
      active: boolean,
      col: string,
      hiCol: string
    ) => {
      for (const [bx, by] of coords) {
        if (active) {
          drawGroundShadow(ctx, bx * 16 + 1, by * 16 + 13, 14, 3, pal.room.ink_outline);
          drawVolume3Q(
            ctx,
            bx * 16 + 1,
            by * 16 + 1,
            14,
            14,
            6,
            pal.room.ink_outline,
            hiCol,
            col,
            pal.room.prop_shadow,
            pal.room.wall_dark
          );
          pxRect(ctx, bx * 16 + 5, by * 16 + 9, 6, 3, col);
        } else {
          pxRect(ctx, bx * 16 + 2, by * 16 + 3, 12, 11, pal.room.ink_outline);
          pxRect(ctx, bx * 16 + 3, by * 16 + 4, 10, 9, pal.room.floor_shadow);
          pxRect(ctx, bx * 16 + 5, by * 16 + 6, 6, 5, col);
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
      pal.room.accent_primary,
      '#FFB3BA'
    );
    drawBarriers([[9, 3]], crystal === 'blue', pal.room.accent_secondary, '#B5E2FF');
  }

  if (id === 'hall_stealth') {
    // Pale creaky timber deck vs calm dark stone border
    for (let y = 3; y <= 6; y++) {
      for (let x = 5; x <= 9; x++) {
        if (x === 7 && y === 4) continue;
        pxRect(ctx, x * 16 + 1, y * 16 + 1, 14, 14, pal.room.floor_detail);
        pxRect(ctx, x * 16 + 2, y * 16 + 5, 12, 1, pal.room.floor_shadow);
        pxRect(ctx, x * 16 + 2, y * 16 + 11, 12, 1, pal.room.floor_shadow);
      }
    }

    // Lantern Vision Cone
    const cone = engine.getGuardVisionTiles();
    const alert = engine.state.roomEphemeral.guardAlertLevel;
    const coneCol =
      alert === 'WARN'
        ? 'rgba(247, 183, 49, 0.42)'
        : alert === 'BRISK_SOUTH'
        ? 'rgba(239, 68, 68, 0.35)'
        : 'rgba(247, 183, 49, 0.22)';
    ctx.fillStyle = coneCol;
    for (const [vx, vy] of cone) {
      ctx.fillRect(vx * 16, vy * 16, 16, 16);
    }

    // Service Bell ring wave
    if (engine.state.roomEphemeral.lureTimer > 0) {
      const pulse = (Math.floor(engine.animTime * 6) % 3) * 4 + 4;
      ctx.strokeStyle = pal.cue_states.neutral;
      ctx.lineWidth = 1;
      ctx.strokeRect(2 * 16 + 8 - pulse, 2 * 16 + 8 - pulse, pulse * 2, pulse * 2);
    }
  }

  if (id === 'hall_pattern') {
    const activeLight = engine.state.roomEphemeral.obeliskActiveLight;
    const plates: Array<{ key: string; pos: [number, number]; col: string }> = [
      { key: 'north', pos: [7, 2], col: '#F5C443' },
      { key: 'east', pos: [10, 4], col: '#4ADE80' },
      { key: 'south', pos: [7, 6], col: '#F43F5E' },
      { key: 'west', pos: [4, 4], col: '#38BDF8' },
    ];
    for (const p of plates) {
      const lit = activeLight === p.key || (engine.playerX === p.pos[0] && engine.playerY === p.pos[1]);
      drawGroundShadow(ctx, p.pos[0] * 16 + 1, p.pos[1] * 16 + 12, 14, 3, pal.room.ink_outline);
      drawVolume3Q(
        ctx,
        p.pos[0] * 16 + 1,
        p.pos[1] * 16 + 2,
        14,
        12,
        5,
        pal.room.ink_outline,
        '#FFFFFF',
        lit ? p.col : pal.room.prop_mid,
        pal.room.prop_shadow,
        pal.room.wall_dark
      );
    }
  }
}

function renderSlotEntity(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  ent: HallEntityDef,
  pal: HallPalette
): void {
  if (ent.slot_id === 'door_north') return;
  const x =
    ent.entity_id === 'zelda_heavy_statue'
      ? engine.state.roomEphemeral.statuePos[0] * 16
      : ent.x * 16;
  const y =
    ent.entity_id === 'zelda_heavy_statue'
      ? engine.state.roomEphemeral.statuePos[1] * 16
      : ent.y * 16;
  const tick3 = Math.floor(engine.animTime * 5) % 3;

  if (ent.entity_id === 'zelda_frost_sheet') {
    return;
  }

  // 1. Zelda Statue + Recall Pedestal [2,2]
  if (ent.entity_id === 'zelda_heavy_statue') {
    // Grounded Recall Pedestal at [2, 2]
    pxRect(ctx, 2 * 16 + 2, 2 * 16 + 3, 12, 11, pal.room.ink_outline);
    pxRect(ctx, 2 * 16 + 3, 2 * 16 + 4, 10, 8, pal.room.wall_trim);
    pxRect(ctx, 2 * 16 + 4, 2 * 16 + 5, 8, 5, pal.room.wall_dark);
    pxRect(ctx, 2 * 16 + 6, 2 * 16 + 6, 4, 3, pal.room.accent_secondary);

    // Pushable 3/4 Guardian Statue (head cap, shoulders, plinth, shadow)
    drawGroundShadow(ctx, x + 2, y + 13, 12, 3, pal.room.ink_outline);
    drawVolume3Q(
      ctx,
      x + 2,
      y + 5,
      12,
      10,
      4,
      pal.room.ink_outline,
      pal.room.prop_highlight,
      pal.room.prop_mid,
      pal.room.prop_shadow,
      pal.room.wall_dark
    );
    drawVolume3Q(
      ctx,
      x + 4,
      y,
      8,
      7,
      3,
      pal.room.ink_outline,
      '#FFFFFF',
      pal.room.prop_highlight,
      pal.room.prop_mid,
      pal.room.prop_shadow
    );
    pxRect(ctx, x + 5, y + 4, 2, 2, pal.room.ink_outline);
    pxRect(ctx, x + 9, y + 4, 2, 2, pal.room.ink_outline);
    return;
  }

  // 2. Crystal Switch & Mirror Resonator Bell (stepped octagonal pedestal + crystal/bell)
  if (ent.entity_id === 'zelda_crystal_switch' || ent.entity_id === 'echo_resonator_bell') {
    const isZelda = ent.entity_id === 'zelda_crystal_switch';
    drawSteppedOctagonPedestalHall(ctx, x, y, pal);
    if (isZelda) {
      const col =
        engine.getLayerFlag('crystal_state') === 'red'
          ? pal.room.accent_primary
          : pal.room.accent_secondary;
      pxRect(ctx, x + 5, y + 4, 6, 2, pal.room.ink_outline);
      pxRect(ctx, x + 7, y - 4, 2, 2, pal.room.ink_outline);
      pxRect(ctx, x + 6, y - 2, 4, 2, pal.room.ink_outline);
      pxRect(ctx, x + 5, y, 6, 5, pal.room.ink_outline);
      pxRect(ctx, x + 6, y - 1, 4, 5, col);
      pxRect(ctx, x + 7, y - 3, 2, 3, col);
      pxRect(ctx, x + 6, y, 1, 3, '#FFFFFF');
    } else {
      const col =
        engine.getLayerFlag('active_sub_layer') === 'horror_echo' ? '#A855F7' : '#F2C94C';
      pxRect(ctx, x + 4, y - 1, 8, 6, pal.room.ink_outline);
      pxRect(ctx, x + 5, y, 6, 5, pal.room.wall_dark);
      pxRect(ctx, x + 6, y - 2, 4, 2, pal.room.ink_outline);
      pxRect(ctx, x + 6, y - 1, 4, 5, col);
      pxRect(ctx, x + 5, y + 2, 6, 2, col);
      pxRect(ctx, x + 6, y, 2, 2, '#FFFFFF');
    }
    return;
  }

  // 3. Fireplace Hearth (3/4 stepped stone chimney + deep dark firebox)
  if (ent.entity_id === 'horror_hearth') {
    drawGroundShadow(ctx, x + 1, y + 13, 14, 3, pal.room.ink_outline);
    drawVolume3Q(
      ctx,
      x + 1,
      y,
      14,
      15,
      5,
      pal.room.ink_outline,
      pal.room.wall_trim,
      pal.room.wall_mid,
      pal.room.wall_dark,
      pal.room.ink_outline
    );
    pxRect(ctx, x + 3, y + 7, 10, 7, pal.room.ink_outline);
    if (!engine.hasItem('item_brass_key')) {
      pxRect(ctx, x + 4, y + 9, 8, 4, pal.room.accent_primary);
      pxRect(ctx, x + 5 + tick3, y + 8, 3, 3, pal.room.prop_highlight);
    } else {
      pxRect(ctx, x + 4, y + 9, 8, 4, '#19141E');
    }
    return;
  }

  // 4. Phosphor South Wall Slab (escape)
  if (ent.entity_id === 'escape_phosphor_wall') {
    drawGroundShadow(ctx, x + 1, y + 13, 14, 3, pal.room.ink_outline);
    drawVolume3Q(
      ctx,
      x + 1,
      y + 2,
      14,
      12,
      4,
      pal.room.ink_outline,
      pal.room.wall_trim,
      pal.room.wall_mid,
      pal.room.wall_dark,
      pal.room.ink_outline
    );
    if (engine.getLayerFlag('escape_uv_wall_read')) {
      pxRect(ctx, x + 3, y + 8, 10, 4, pal.room.accent_secondary);
      pxRect(ctx, x + 4, y + 9, 8, 2, pal.room.accent_primary);
    }
    return;
  }

  // 5. Stealth Curtain Alcove (3/4 cornice rail + twin drapes + shadow pocket)
  if (ent.entity_id === 'stealth_curtain_alcove') {
    pxRect(ctx, x + 1, y, 14, 3, pal.room.ink_outline);
    pxRect(ctx, x + 2, y + 1, 12, 1, pal.room.wall_trim);
    pxRect(ctx, x + 1, y + 3, 14, 12, pal.room.ink_outline);
    pxRect(ctx, x + 2, y + 3, 4, 11, '#8C2D5F');
    pxRect(ctx, x + 10, y + 3, 4, 11, '#8C2D5F');
    pxRect(ctx, x + 6, y + 3, 4, 11, '#080B14');
    return;
  }

  // 6. Pattern Singing Obelisk (stepped octagonal pedestal + segmented glowing spire)
  if (ent.entity_id === 'pattern_singing_obelisk') {
    const active = engine.state.roomEphemeral.obeliskActiveLight;
    const glow =
      active === 'north'
        ? '#F5C443'
        : active === 'east'
        ? '#4ADE80'
        : active === 'south'
        ? '#F43F5E'
        : active === 'west'
        ? '#38BDF8'
        : pal.room.accent_primary;
    drawSteppedOctagonPedestalHall(ctx, x, y, pal);
    pxRect(ctx, x + 7, y - 5, 2, 2, pal.room.ink_outline);
    pxRect(ctx, x + 6, y - 3, 4, 3, pal.room.ink_outline);
    pxRect(ctx, x + 5, y, 6, 6, pal.room.ink_outline);
    pxRect(ctx, x + 6, y + 3, 4, 2, pal.room.prop_shadow);
    pxRect(ctx, x + 6, y + 2, 4, 1, glow);
    pxRect(ctx, x + 6, y, 4, 2, pal.room.prop_mid);
    pxRect(ctx, x + 6, y - 1, 4, 1, glow);
    pxRect(ctx, x + 7, y - 4, 2, 3, glow);
    pxRect(ctx, x + 7, y - 4, 1, 2, '#FFFFFF');
    return;
  }

  // 7. Echo Shadow Rubble (crates in day vs scorched ash in night echo)
  if (ent.entity_id === 'echo_shadow_rubble') {
    const sub = (engine.getLayerFlag('active_sub_layer') as string) ?? 'day';
    if (sub === 'horror_echo') {
      pxRect(ctx, x + 3, y + 10, 10, 4, pal.room.floor_shadow);
      pxRect(ctx, x + 5, y + 11, 6, 2, pal.room.ink_outline);
      return;
    }
    drawGroundShadow(ctx, x + 1, y + 13, 14, 3, pal.room.ink_outline);
    drawVolume3Q(
      ctx,
      x + 1,
      y + 2,
      14,
      13,
      6,
      pal.room.ink_outline,
      pal.room.prop_highlight,
      pal.room.prop_mid,
      pal.room.prop_shadow,
      pal.room.wall_dark
    );
    pxRect(ctx, x + 3, y + 9, 10, 1, pal.room.ink_outline);
    return;
  }

  // 8. Centerpiece Stations on Stepped Octagonal Pedestal (horror_tape_desk, stealth_captain_desk)
  if (ent.entity_id === 'horror_tape_desk' || ent.entity_id === 'stealth_captain_desk') {
    drawSteppedOctagonPedestalHall(ctx, x, y, pal);
    if (ent.entity_id === 'horror_tape_desk') {
      pxRect(ctx, x + 4, y, 8, 6, pal.room.ink_outline);
      pxRect(ctx, x + 5, y + 1, 6, 4, pal.room.prop_shadow);
      pxRect(ctx, x + 5, y + 1, 2, 2, pal.room.wall_trim);
      pxRect(ctx, x + 9, y + 1, 2, 2, pal.room.wall_trim);
      pxRect(ctx, x + 7, y + 4, 2, 1, pal.room.accent_primary);
      pxRect(ctx, x + 9, y + 4, 3, 2, pal.ui_box.bg);
    } else {
      pxRect(ctx, x + 4, y + 2, 5, 4, pal.room.ink_outline);
      pxRect(ctx, x + 5, y + 2, 3, 3, pal.ui_box.bg);
      pxRect(ctx, x + 6, y + 5, 1, 1, pal.room.accent_primary);
      pxRect(ctx, x + 9, y, 3, 5, pal.room.ink_outline);
      pxRect(ctx, x + 10, y + 1, 1, 3, pal.room.accent_secondary);
    }
    return;
  }

  // 9. Escape Terminal (stepped octagonal pedestal + compact sloped console)
  if (ent.entity_id === 'escape_terminal') {
    drawSteppedOctagonPedestalHall(ctx, x, y, pal);
    pxRect(ctx, x + 4, y - 2, 8, 8, pal.room.ink_outline);
    pxRect(ctx, x + 5, y - 1, 6, 6, pal.room.prop_highlight);
    const powered = Boolean(engine.getLayerFlag('escape_terminal_powered'));
    pxRect(ctx, x + 5, y, 6, 3, pal.room.ink_outline);
    pxRect(
      ctx,
      x + 6,
      y + 1,
      4,
      1,
      powered ? pal.cue_states.solved : pal.room.floor_shadow
    );
    pxRect(
      ctx,
      x + 5,
      y + 4,
      2,
      1,
      powered ? pal.cue_states.solved : tick3 !== 0 ? pal.room.accent_primary : pal.room.wall_dark
    );
    pxRect(ctx, x + 9, y + 4, 2, 1, powered ? pal.room.accent_secondary : pal.room.wall_mid);
    return;
  }

  // 10. Grandfather Clocks (horror_grandfather_clock, echo_noon_clock)
  if (ent.entity_id === 'horror_grandfather_clock' || ent.entity_id === 'echo_noon_clock') {
    drawGroundShadow(ctx, x + 2, y + 13, 12, 3, pal.room.ink_outline);
    drawVolume3Q(
      ctx,
      x + 3,
      y - 2,
      10,
      16,
      4,
      pal.room.ink_outline,
      pal.room.prop_highlight,
      pal.room.prop_mid,
      pal.room.prop_shadow,
      pal.room.ink_outline
    );
    // Dial face & hands
    pxRect(ctx, x + 5, y + 2, 6, 5, pal.ui_box.bg);
    pxRect(ctx, x + 7, y + 3, 1, 2, pal.room.ink_outline);
    pxRect(ctx, x + 7, y + 4, 2, 1, pal.room.ink_outline);
    // Pendulum window
    pxRect(ctx, x + 6, y + 9, 4, 3, pal.room.ink_outline);
    pxRect(ctx, x + 7 + (tick3 % 2), y + 10, 1, 2, pal.room.accent_secondary);
    return;
  }

  // 11. Zelda Bonus Treasure Chest
  if (ent.entity_id === 'zelda_relic_chest') {
    drawGroundShadow(ctx, x + 1, y + 13, 14, 3, pal.room.ink_outline);
    drawVolume3Q(
      ctx,
      x + 2,
      y + 3,
      12,
      11,
      5,
      pal.room.ink_outline,
      pal.room.prop_highlight,
      pal.room.prop_mid,
      pal.room.prop_shadow,
      pal.room.ink_outline
    );
    if (!engine.getLayerFlag('zelda_bonus_opened')) {
      pxRect(ctx, x + 7, y + 7, 2, 3, pal.cue_states.neutral);
    } else {
      pxRect(ctx, x + 4, y + 4, 8, 3, pal.room.ink_outline);
    }
    return;
  }

  // 12. West/East Cabinets & Bell Stand & Paintings & Breakers (distinct 3/4 vertical silhouettes)
  drawGroundShadow(ctx, x + 2, y + 13, 12, 3, pal.room.ink_outline);
  drawVolume3Q(
    ctx,
    x + 2,
    y + 1,
    12,
    13,
    4,
    pal.room.ink_outline,
    pal.room.prop_highlight,
    pal.room.prop_mid,
    pal.room.prop_shadow,
    pal.room.wall_dark
  );

  if (ent.entity_id === 'escape_crest_painting' || ent.entity_id === 'echo_split_portrait') {
    pxRect(ctx, x + 4, y + 6, 8, 6, pal.ui_box.bg);
    if (ent.entity_id === 'escape_crest_painting') {
      pxRect(ctx, x + 5, y + 8, 2, 2, pal.room.accent_primary);
      pxRect(ctx, x + 9, y + 8, 2, 2, pal.room.accent_secondary);
    } else {
      pxRect(ctx, x + 4, y + 6, 4, 6, '#F2C94C');
      pxRect(ctx, x + 8, y + 6, 4, 6, '#7C3AED');
    }
  } else if (ent.entity_id === 'stealth_bell_stand' && !engine.hasItem('item_service_bell')) {
    pxRect(ctx, x + 6, y + 6, 4, 4, pal.room.accent_primary);
    pxRect(ctx, x + 7, y + 5, 2, 1, '#FFFFFF');
  } else if (ent.entity_id === 'escape_uv_cabinet' && !engine.hasItem('item_uv_flashlight')) {
    pxRect(ctx, x + 5, y + 8, 6, 2, pal.room.accent_secondary);
  } else if (ent.entity_id === 'horror_curio_cabinet' && !engine.hasItem('item_fireplace_tongs')) {
    pxRect(ctx, x + 6, y + 7, 4, 4, pal.room.accent_secondary);
  } else if (ent.entity_id === 'stealth_power_breaker') {
    const thrown = Boolean(engine.getLayerFlag('stealth_breaker_thrown'));
    pxRect(ctx, x + 5, y + 7, 6, 4, pal.room.ink_outline);
    pxRect(ctx, x + 7, thrown ? y + 9 : y + 7, 2, 2, thrown ? pal.cue_states.solved : pal.cue_states.alert);
  } else {
    pxRect(ctx, x + 7, y + 6, 2, 5, pal.room.ink_outline);
  }
}

function renderHeroSprite(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  engine: HallEngine,
  pal: HallPalette
): void {
  const bob = engine.isMoving ? (engine.walkToggle === 0 ? -1 : 0) : 0;
  // Crisp grounding shadow ellipse under boots
  drawGroundShadow(ctx, px + 3, py + 13, 10, 3, pal.room.ink_outline);

  // Boots + Tunic with crisp 3/4 separation
  pxRect(ctx, px + 4, py + 12, 3, 2, '#3B2820');
  pxRect(ctx, px + 9, py + 12, 3, 2, '#3B2820');
  drawVolume3Q(
    ctx,
    px + 3,
    py + 7 + bob,
    10,
    6,
    2,
    pal.room.ink_outline,
    '#7AE582',
    '#34A867',
    '#1D6B43',
    '#144A2E'
  );

  // Plump rounded head + cap silhouette
  drawConvexBox(
    ctx,
    px + 3,
    py + 1 + bob,
    10,
    8,
    pal.room.ink_outline,
    '#C4503A',
    '#E86A4D',
    '#FFD4B8'
  );
  // Crisp facing eyes
  if (engine.playerDir === 'DOWN') {
    pxRect(ctx, px + 5, py + 6 + bob, 2, 2, pal.room.ink_outline);
    pxRect(ctx, px + 9, py + 6 + bob, 2, 2, pal.room.ink_outline);
  } else if (engine.playerDir === 'LEFT') {
    pxRect(ctx, px + 4, py + 6 + bob, 2, 2, pal.room.ink_outline);
  } else if (engine.playerDir === 'RIGHT') {
    pxRect(ctx, px + 10, py + 6 + bob, 2, 2, pal.room.ink_outline);
  }
}

function renderStealthGuard(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  const [gx, gy] = engine.state.roomEphemeral.guardPos;
  const px = gx * HALL_TILE_PX;
  const py = gy * HALL_TILE_PX;

  drawGroundShadow(ctx, px + 3, py + 13, 10, 3, pal.room.ink_outline);
  drawVolume3Q(
    ctx,
    px + 3,
    py + 6,
    10,
    8,
    2,
    pal.room.ink_outline,
    '#948FD1',
    '#524E8A',
    '#312E59',
    '#1E1C38'
  );
  drawConvexBox(
    ctx,
    px + 3,
    py + 1,
    10,
    7,
    pal.room.ink_outline,
    '#4B2A2A',
    '#8A4B3E',
    '#F5CBA7'
  );

  // Brass lantern gleaming on the guard's facing side
  const lx = engine.state.roomEphemeral.guardDir === 'LEFT' ? px + 1 : px + 12;
  pxRect(ctx, lx, py + 8, 3, 4, pal.room.ink_outline);
  pxRect(ctx, lx + 1, py + 9, 1, 2, pal.cue_states.neutral);

  if (engine.state.roomEphemeral.guardAlertLevel === 'WARN') {
    pxRect(ctx, px + 6, py - 7, 4, 6, pal.cue_states.neutral);
  } else if (engine.state.roomEphemeral.lureTimer > 0) {
    pxRect(ctx, px + 6, py - 6, 4, 4, pal.cue_states.neutral);
  }
}

function renderAmbientMotes(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  const tick = Math.floor(engine.animTime * 4);
  for (let i = 0; i < 4; i++) {
    const mx = 104 + ((tick + i * 11) % 32);
    const my = 18 + ((tick * 2 + i * 17) % 34);
    pxRect(ctx, mx, my, 1, 1, pal.room.prop_highlight);
  }
}

function renderInspectModal(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  const modal = engine.inspectModal!;
  const text = modal.tier === 1 ? modal.tier1Text : modal.tier2Text;
  const my = GBA_HEIGHT - 62;
  drawUiFrame(ctx, 12, my, GBA_WIDTH - 24, 54, pal);

  ctx.fillStyle = pal.ui_box.text_highlight;
  ctx.font = 'bold 8px monospace';
  ctx.fillText(
    modal.tier === 1 ? 'TIER-1 GLANCE  [A] CLOSER  [B] BACK' : 'TIER-2 INSPECT  [A/B] CLOSE',
    20,
    my + 13
  );

  ctx.fillStyle = pal.ui_box.text;
  ctx.font = '8px monospace';
  const lines = wrapText(text, 44).slice(0, 3);
  lines.forEach((line, i) => {
    ctx.fillText(line, 20, my + 26 + i * 10);
  });
}

function renderMinigameOverlay(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  const mg = engine.activeMinigame!;
  const mx = Math.floor((GBA_WIDTH - 220) / 2);
  const my = Math.floor((GBA_HEIGHT - 104) / 2);
  drawUiFrame(ctx, mx, my, 220, 104, pal);

  ctx.fillStyle = pal.ui_box.text_highlight;
  ctx.font = 'bold 9px monospace';
  ctx.fillText(mg.config.title, mx + 12, my + 16);

  ctx.fillStyle = pal.ui_box.text;
  ctx.font = '8px monospace';
  ctx.fillText(mg.feedbackText, mx + 12, my + 29);

  if (mg.kind === 'timing_bar') {
    const bar = mg as ActiveTimingBar;
    const bx = mx + 16;
    const by = my + 46;
    const bw = 188;
    const bh = 18;
    pxRect(ctx, bx, by, bw, bh, pal.room.ink_outline);
    pxRect(ctx, bx + 2, by + 2, bw - 4, bh - 4, pal.room.floor_shadow);

    const zx = bx + 2 + (bar.targetCenter - bar.config.zone_width / 2) * (bw - 4);
    const zw = bar.config.zone_width * (bw - 4);
    pxRect(ctx, zx, by + 2, zw, bh - 4, pal.cue_states.solved);

    const cx = bx + 2 + bar.cursor * (bw - 8);
    pxRect(ctx, cx, by - 2, 4, bh + 4, pal.cue_states.neutral);

    ctx.fillStyle = pal.ui_box.text;
    ctx.fillText(`BEATS: ${bar.hits}/${bar.config.beats}   [A] LOCK   [B] EXIT`, mx + 16, my + 84);
  } else {
    const dial = mg as ActiveRingDial;
    const count = dial.config.dial_count;
    const spacing = 42;
    const startX = Math.floor(GBA_WIDTH / 2 - ((count - 1) * spacing) / 2 - 14);
    for (let i = 0; i < count; i++) {
      const dx = startX + i * spacing;
      const focused = i === dial.focusedDial;
      drawConvexBox(
        ctx,
        dx,
        my + 42,
        28,
        28,
        pal.room.ink_outline,
        focused ? pal.cue_states.neutral : pal.room.wall_dark,
        pal.ui_box.bg,
        '#FFFFFF'
      );
      const val = dial.config.dials[i][dial.dialIndices[i]];
      ctx.fillStyle = pal.ui_box.text;
      ctx.font = 'bold 11px monospace';
      ctx.fillText(val, dx + (val.length > 1 ? 7 : 10), my + 60);
    }
    ctx.fillStyle = pal.ui_box.text;
    ctx.font = '8px monospace';
    ctx.fillText('L/R DIAL  U/D TURN  [A] CHECK  [B] BACK', mx + 12, my + 86);
  }
}

function renderHubScreen(ctx: CanvasRenderingContext2D, engine: HallEngine): void {
  const pal = HALL_PALETTES.day;
  pxRect(ctx, 0, 0, GBA_WIDTH, GBA_HEIGHT, '#15121E');
  const hx = 16;
  const hy = 14;
  const hw = GBA_WIDTH - 32;
  const hh = GBA_HEIGHT - 28;
  drawUiFrame(ctx, hx, hy, hw, hh, pal);

  ctx.fillStyle = pal.ui_box.text_highlight;
  ctx.font = 'bold 10px monospace';
  ctx.fillText('MANSION HALL · 6 VERTICAL SLICES', hx + 12, hy + 18);

  ctx.fillStyle = pal.ui_box.text;
  ctx.font = '8px monospace';
  ctx.fillText(
    `CLEARED: ${engine.state.global.clearedSlices.length}/6   RELICS: ${engine.state.global.relics.length}/3`,
    hx + 12,
    hy + 32
  );

  const labels = [
    '▶ GAUNTLET RUN (ALL 6 IN ORDER)',
    ...GAUNTLET_ORDER.map((id: HallScenarioId, idx: number) => {
      const done = engine.state.global.clearedSlices.includes(id) ? '★' : '·';
      return `${idx + 1}. ${HALL_SCENARIOS[id].title.toUpperCase()} ${done}`;
    }),
  ];

  labels.forEach((label, idx) => {
    const ry = hy + 52 + idx * 18;
    const selected = idx === engine.hubCursor;
    if (selected) {
      pxRect(ctx, hx + 8, ry - 10, hw - 16, 14, pal.room.accent_primary);
    }
    ctx.fillStyle = selected ? '#15121E' : pal.ui_box.text;
    ctx.font = selected ? 'bold 8px monospace' : '8px monospace';
    ctx.fillText(label, hx + 14, ry);
  });

  ctx.fillStyle = pal.ui_box.text_highlight;
  ctx.font = '8px monospace';
  ctx.fillText('[A/START] ENTER   [WASD] MOVE   [C/R] SHIFT', hx + 12, hy + hh - 12);
}

function renderPauseOverlay(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  const px = Math.floor((GBA_WIDTH - 176) / 2);
  const py = Math.floor((GBA_HEIGHT - 108) / 2);
  drawUiFrame(ctx, px, py, 176, 108, pal);
  ctx.fillStyle = pal.ui_box.text_highlight;
  ctx.font = 'bold 9px monospace';
  ctx.fillText(engine.getScenario().title.toUpperCase(), px + 12, py + 18);

  const opts = ['BAG & CLUE ITEMS', 'SLICE SELECT HUB', 'RESET THIS LAYER', 'RESUME'];
  opts.forEach((opt, i) => {
    const y = py + 38 + i * 16;
    if (i === engine.pauseCursor) {
      pxRect(ctx, px + 10, y - 9, 156, 12, pal.cue_states.neutral);
    }
    ctx.fillStyle = i === engine.pauseCursor ? '#121218' : pal.ui_box.text;
    ctx.font = '8px monospace';
    ctx.fillText(opt, px + 16, y);
  });
}

function renderBagOverlay(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  const bx = Math.floor((GBA_WIDTH - 240) / 2);
  const by = Math.floor((GBA_HEIGHT - 136) / 2);
  drawUiFrame(ctx, bx, by, 240, 136, pal);
  ctx.fillStyle = pal.ui_box.text_highlight;
  ctx.font = 'bold 9px monospace';
  ctx.fillText('ITEMS & RELICS  ([A] INSPECT)', bx + 12, by + 16);

  const ids = engine.getHeldItemIds();
  if (ids.length === 0) {
    ctx.fillStyle = pal.ui_box.text;
    ctx.font = '8px monospace';
    ctx.fillText('No items found yet in this layer.', bx + 12, by + 44);
    return;
  }

  ids.slice(0, 5).forEach((id, idx) => {
    const item = HALL_ITEMS[id];
    const y = by + 34 + idx * 14;
    const sel = idx === engine.bagCursor;
    if (sel) pxRect(ctx, bx + 10, y - 9, 220, 12, pal.cue_states.neutral);
    ctx.fillStyle = sel ? '#121218' : pal.ui_box.text;
    ctx.font = '8px monospace';
    ctx.fillText(`${item?.name ?? id}`, bx + 14, y);
  });

  const activeItem = HALL_ITEMS[ids[engine.bagCursor]];
  if (activeItem) {
    const detail = engine.bagTier2Open ? activeItem.tier2_detail : activeItem.tier1_label;
    ctx.fillStyle = pal.ui_box.text_highlight;
    ctx.font = '8px monospace';
    wrapText(detail, 36)
      .slice(0, 2)
      .forEach((line, i) => {
        ctx.fillText(line, bx + 12, by + 108 + i * 11);
      });
  }
}

function renderVictoryCard(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  const vx = Math.floor((GBA_WIDTH - 224) / 2);
  const vy = Math.floor((GBA_HEIGHT - 120) / 2);
  drawUiFrame(ctx, vx, vy, 224, 120, pal);
  ctx.fillStyle = pal.cue_states.solved;
  ctx.font = 'bold 10px monospace';
  ctx.fillText('MANSION HALL ESCAPED!', vx + 20, vy + 22);

  ctx.fillStyle = pal.ui_box.text;
  ctx.font = '8px monospace';
  ctx.fillText(`MODE: ${engine.state.global.runMode.toUpperCase()}`, vx + 20, vy + 44);
  ctx.fillText(`SLICES CLEARED: ${engine.state.global.clearedSlices.length}/6`, vx + 20, vy + 60);
  ctx.fillText(`BONUS RELICS: ${engine.state.global.relics.length}/3`, vx + 20, vy + 76);

  ctx.fillStyle = pal.ui_box.text_highlight;
  ctx.fillText('PRESS [A] TO RETURN TO HUB', vx + 20, vy + 100);
}

function renderDitherOverlay(
  ctx: CanvasRenderingContext2D,
  engine: HallEngine,
  pal: HallPalette
): void {
  if (engine.ditherTimer <= 0) return;
  const half = engine.ditherDuration * 0.5;
  const progress =
    engine.ditherTimer > half
      ? 1 - (engine.ditherTimer - half) / half
      : engine.ditherTimer / half;
  const threshold = Math.floor(progress * 16);

  ctx.fillStyle = pal.room.ink_outline;
  for (let y = 0; y < GBA_HEIGHT; y += 2) {
    for (let x = 0; x < GBA_WIDTH; x += 2) {
      const b = BAYER_4X4[(y >> 1) & 3][(x >> 1) & 3];
      if (b < threshold) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
}
