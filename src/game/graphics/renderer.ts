import { ITEMS } from '../data/items';
import { CHAR_TO_TILE, MAPS, SOLID_TILES } from '../data/maps';
import { MOVES } from '../data/moves';
import { getMapCompositeLayout, getPropDir, getPropFootprint } from '../data/props';
import { expForLevel, SPECIES } from '../data/species';
import { HALL_ITEMS } from '../../hall/rooms/mansionHallGeometry';
import { GameEngine } from '../core/gameEngine';
import {
  ensureHallSave,
  getHallLayerFlag,
  getHeldHallItemIds,
  isHallWingMapId,
} from '../core/hallBridge';
import { MonsterInstance, TileType } from '../types';
import { drawPixelText, measurePixelText, wrapPixelText } from './font';
import {
  pushHallWingDrawables,
  renderHallMinigameModal,
  renderHallNexusDecorations,
  renderHallWingAtmosphere,
  renderHallWingFloorLayer,
} from './hallWingRenderer';
import { PAL } from './palette';
import {
  drawBoldGiantGrass32,
  drawBoldTree32,
  drawUnifiedBuildingTile,
  drawWorldProp,
} from './propSprites';
import {
  drawCharacterSprite,
  drawEmoteBubble,
  drawMonsterSprite,
  drawOverworldCritter,
  drawWaterReflection,
  getTileSprite,
  TYPE_COLORS,
} from './sprites';

export const GBA_WIDTH = 320;
export const GBA_HEIGHT = 240;
const UI_WIDTH = 320;
const UI_HEIGHT = 240;

export type CartridgeTheme = 'FIRERED' | 'LEAFGREEN';

function drawGbaPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: string = PAL.cream,
  outerBorder: string = PAL.ink,
  innerAccent: string = PAL.greenMid
): void {
  ctx.fillStyle = outerBorder;
  ctx.fillRect(x + 2, y, w - 4, h);
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillRect(x, y + 2, w, h - 4);
  ctx.fillStyle = innerAccent;
  ctx.fillRect(x + 2, y + 1, w - 4, h - 2);
  ctx.fillRect(x + 1, y + 2, w - 2, h - 4);
  ctx.fillStyle = bg;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  // Subtle upper-left specular bevel gleam
  ctx.fillStyle = PAL.white;
  ctx.fillRect(x + 3, y + 1, Math.min(12, Math.max(2, w - 8)), 1);
}

function drawFrlgHudBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.fillStyle = PAL.inkMid;
  ctx.fillRect(x + 3, y + 2, w - 2, h - 1);
  ctx.fillRect(x + 2, y + 3, w, h - 3);
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(x + 2, y, w - 4, h);
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillRect(x, y + 2, w, h - 4);
  ctx.fillStyle = PAL.goldMid;
  ctx.fillRect(x + 2, y + 1, w - 4, h - 2);
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(x + 2, y + 2, w - 5, h - 4);
  ctx.fillStyle = PAL.white;
  ctx.fillRect(x + 3, y + 1, Math.min(14, w - 8), 1);
}

function drawHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  current: number,
  max: number
): void {
  const ratio = max > 0 ? Math.max(0, Math.min(1, current / max)) : 0;
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(x - 12, y - 1, w + 13, 6);
  ctx.fillStyle = PAL.redMid;
  ctx.fillRect(x - 11, y, 10, 4);
  drawPixelText(ctx, 'HP', x - 10, y - 1, PAL.white);

  ctx.fillStyle = PAL.inkMid;
  ctx.fillRect(x, y, w, 4);
  const fillW = Math.round(w * ratio);
  if (fillW > 0) {
    const main = ratio > 0.5 ? PAL.greenBright : ratio > 0.22 ? PAL.goldMid : PAL.redMid;
    const hi = ratio > 0.5 ? PAL.greenHighlight : ratio > 0.22 ? PAL.goldLight : PAL.redLight;
    ctx.fillStyle = main;
    ctx.fillRect(x, y, fillW, 4);
    ctx.fillStyle = hi;
    ctx.fillRect(x, y, fillW, 1);
  }
}

export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  theme: CartridgeTheme = 'LEAFGREEN'
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, GBA_WIDTH, GBA_HEIGHT);

  switch (engine.mode) {
    case 'TITLE':
      renderTitleScreen(ctx, engine, theme);
      break;
    case 'OVERWORLD':
    case 'DIALOGUE':
    case 'START_MENU':
      renderOverworld(ctx, engine);
      renderOverworldOverlays(ctx, engine);
      if (engine.mode === 'DIALOGUE') {
        renderDialogueBox(ctx, engine);
      } else if (engine.mode === 'START_MENU') {
        renderStartMenu(ctx, engine);
      }
      break;
    case 'STARTER_PICK':
      renderOverworld(ctx, engine);
      renderStarterModal(ctx, engine);
      break;
    case 'PARTY_VIEW':
      renderPartyScreen(ctx, engine);
      break;
    case 'BAG_VIEW':
      renderBagScreen(ctx, engine);
      break;
    case 'DEX_VIEW':
      renderDexScreen(ctx, engine);
      break;
    case 'MART_VIEW':
      renderOverworld(ctx, engine);
      renderMartModal(ctx, engine);
      break;
    case 'BATTLE':
      renderBattleScreen(ctx, engine);
      break;
    case 'EVOLUTION':
      renderEvolutionScreen(ctx, engine);
      break;
    case 'MINIGAME':
      renderOverworld(ctx, engine);
      renderHallMinigameModal(ctx, engine, drawGbaPanel);
      break;
  }

  // Encounter flash wipe
  if (engine.encounterFlashTimer > 0) {
    const flashOn = Math.floor(engine.encounterFlashTimer * 18) % 2 === 0;
    ctx.fillStyle = flashOn ? PAL.cream : 'rgba(30, 26, 43, 0.55)';
    ctx.fillRect(0, 0, GBA_WIDTH, GBA_HEIGHT);
  }

  // Map warp fade
  if (engine.transitionAlpha > 0) {
    ctx.fillStyle = `rgba(30, 26, 43, ${engine.transitionAlpha.toFixed(2)})`;
    ctx.fillRect(0, 0, GBA_WIDTH, GBA_HEIGHT);
  }

  if (engine.debugMode) {
    renderDebugOverlay(ctx, engine);
  }
}

function renderTitleScreen(
  ctx: CanvasRenderingContext2D,
  engine: GameEngine,
  theme: CartridgeTheme
): void {
  const isEmerald = theme === 'LEAFGREEN';
  // Bright storybook sky & lush rolling hills (320x240)
  ctx.fillStyle = isEmerald ? PAL.blueMid : PAL.redMid;
  ctx.fillRect(0, 0, UI_WIDTH, 62);
  ctx.fillStyle = isEmerald ? PAL.waterBright : PAL.goldMid;
  ctx.fillRect(0, 62, UI_WIDTH, 66);
  ctx.fillStyle = isEmerald ? PAL.waterFoam : PAL.pathLight;
  ctx.fillRect(0, 128, UI_WIDTH, 48);

  // Rolling stepped circled green hills
  ctx.fillStyle = PAL.greenMid;
  ctx.fillRect(0, 174, UI_WIDTH, 66);
  ctx.fillStyle = PAL.greenBright;
  ctx.fillRect(0, 180, UI_WIDTH, 60);
  ctx.fillRect(14, 166, 94, 16);
  ctx.fillRect(20, 163, 82, 5);
  ctx.fillRect(184, 162, 126, 20);
  ctx.fillRect(192, 158, 110, 6);
  ctx.fillStyle = PAL.greenHighlight;
  ctx.fillRect(24, 164, 36, 2);
  ctx.fillRect(202, 160, 44, 2);

  // Decorative chunky tree & giant mushroom silhouette on title horizon
  ctx.drawImage(getTileSprite('TREE', 0), 206, 152);
  ctx.drawImage(getTileSprite('MUSHROOM_ROOF', 0), 262, 156);

  // Floating sunlit round motes
  for (let i = 0; i < 18; i++) {
    const px = (i * 31 + Math.floor(engine.animTime * (12 + (i % 3) * 4))) % UI_WIDTH;
    const py = (i * 19 + Math.floor(engine.animTime * (10 + (i % 4) * 3))) % UI_HEIGHT;
    ctx.fillStyle = i % 2 === 0 ? PAL.white : PAL.goldLight;
    ctx.fillRect(px + 1, py, 1, 3);
    ctx.fillRect(px, py + 1, 3, 1);
  }

  drawMonsterSprite(
    ctx,
    isEmerald ? 'mosslet' : 'pyrokit',
    244,
    134,
    2,
    false,
    engine.animTime
  );

  // Title Logo
  drawPixelText(
    ctx,
    isEmerald ? 'TIMBER & THUMB' : 'TOADSTOOL TALE',
    22,
    28,
    PAL.goldLight,
    PAL.ink,
    2
  );
  drawPixelText(
    ctx,
    'STORYBOOK GBA ADVENTURE',
    24,
    50,
    PAL.white,
    PAL.ink,
    1
  );

  drawGbaPanel(
    ctx,
    24,
    112,
    128,
    engine.hasSave ? 50 : 36,
    PAL.cream,
    PAL.ink,
    isEmerald ? PAL.greenMid : PAL.redMid
  );
  if (engine.hasSave) {
    drawPixelText(ctx, engine.titleCursor === 0 ? '>' : ' ', 34, 123, PAL.redMid);
    drawPixelText(ctx, 'CONTINUE', 44, 123, PAL.ink);
    drawPixelText(ctx, engine.titleCursor === 1 ? '>' : ' ', 34, 140, PAL.redMid);
    drawPixelText(ctx, 'NEW GAME', 44, 140, PAL.ink);
  } else {
    drawPixelText(ctx, '>', 34, 127, PAL.redMid);
    drawPixelText(ctx, 'START GAME', 44, 127, PAL.ink);
  }

  if (Math.floor(engine.animTime * 2) % 2 === 0) {
    drawPixelText(ctx, 'PRESS A OR ENTER', 24, UI_HEIGHT - 28, PAL.cream, PAL.ink);
  }
}

function drawAutoTileEdges(
  ctx: CanvasRenderingContext2D,
  tiles: string[],
  width: number,
  height: number,
  col: number,
  row: number,
  sx: number,
  sy: number,
  tileType: TileType,
  animFrame: number
): void {
  const neighbor = (dc: number, dr: number): TileType | null => {
    const nc = col + dc;
    const nr = row + dr;
    if (nc < 0 || nr < 0 || nc >= width || nr >= height) return null;
    return CHAR_TO_TILE[tiles[nr][nc]] ?? null;
  };

  if (tileType === 'PATH' || tileType === 'SAND') {
    const isGrass = (t: TileType | null) =>
      t === 'GRASS' || t === 'FLOWER' || t === 'TALL_GRASS' || t === 'GIANT_GRASS_FLOOR';
    const edgeColor = PAL.pathMid;
    if (isGrass(neighbor(0, -1))) {
      ctx.fillStyle = PAL.greenDeep;
      ctx.fillRect(sx, sy, 16, 1);
      ctx.fillStyle = edgeColor;
      ctx.fillRect(sx, sy + 1, 16, 1);
    }
    if (isGrass(neighbor(0, 1))) {
      ctx.fillStyle = edgeColor;
      ctx.fillRect(sx, sy + 14, 16, 1);
      ctx.fillStyle = PAL.greenDeep;
      ctx.fillRect(sx, sy + 15, 16, 1);
    }
    if (isGrass(neighbor(-1, 0))) {
      ctx.fillStyle = PAL.greenDeep;
      ctx.fillRect(sx, sy, 1, 16);
      ctx.fillStyle = edgeColor;
      ctx.fillRect(sx + 1, sy, 1, 16);
    }
    if (isGrass(neighbor(1, 0))) {
      ctx.fillStyle = edgeColor;
      ctx.fillRect(sx + 14, sy, 1, 16);
      ctx.fillStyle = PAL.greenDeep;
      ctx.fillRect(sx + 15, sy, 1, 16);
    }
  }

  if (tileType === 'WATER' || tileType === 'PUDDLE_WATER') {
    const isWater = (t: TileType | null) => t === 'WATER' || t === 'PUDDLE_WATER' || t === 'LILYPAD';
    const foam = animFrame % 2 === 0 ? PAL.white : PAL.waterFoam;
    const bank = PAL.pathMid;
    const nN = neighbor(0, -1);
    const nS = neighbor(0, 1);
    const nW = neighbor(-1, 0);
    const nE = neighbor(1, 0);
    const edgeN = !isWater(nN) && nN !== null;
    const edgeS = !isWater(nS) && nS !== null;
    const edgeW = !isWater(nW) && nW !== null;
    const edgeE = !isWater(nE) && nE !== null;

    if (edgeN) {
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(sx, sy, 16, 1);
      ctx.fillStyle = bank;
      ctx.fillRect(sx, sy + 1, 16, 2);
      ctx.fillStyle = PAL.waterDeep;
      ctx.fillRect(sx, sy + 3, 16, 1);
      ctx.fillStyle = foam;
      ctx.fillRect(sx + 1, sy + 4, 14, 1);
    }
    if (edgeS) {
      ctx.fillStyle = foam;
      ctx.fillRect(sx + 1, sy + 13, 14, 1);
      ctx.fillStyle = bank;
      ctx.fillRect(sx, sy + 14, 16, 1);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(sx, sy + 15, 16, 1);
    }
    if (edgeW) {
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(sx, sy, 1, 16);
      ctx.fillStyle = bank;
      ctx.fillRect(sx + 1, sy, 1, 16);
      ctx.fillStyle = foam;
      ctx.fillRect(sx + 2, sy + 1, 1, 14);
    }
    if (edgeE) {
      ctx.fillStyle = foam;
      ctx.fillRect(sx + 13, sy + 1, 1, 14);
      ctx.fillStyle = bank;
      ctx.fillRect(sx + 14, sy, 1, 16);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(sx + 15, sy, 1, 16);
    }
    // Stepped rounded outer pond corners onto surrounding grass/sand
    if (edgeN && edgeW) {
      ctx.fillStyle = PAL.greenBright;
      ctx.fillRect(sx, sy, 2, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(sx + 1, sy + 1, 2, 2);
    }
    if (edgeN && edgeE) {
      ctx.fillStyle = PAL.greenBright;
      ctx.fillRect(sx + 14, sy, 2, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(sx + 13, sy + 1, 2, 2);
    }
    if (edgeS && edgeW) {
      ctx.fillStyle = PAL.greenBright;
      ctx.fillRect(sx, sy + 14, 2, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(sx + 1, sy + 13, 2, 2);
    }
    if (edgeS && edgeE) {
      ctx.fillStyle = PAL.greenBright;
      ctx.fillRect(sx + 14, sy + 14, 2, 2);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(sx + 13, sy + 13, 2, 2);
    }
  } else {
    const north = neighbor(0, -1);
    const castsWallShadow =
      north === 'CLIFF_WALL' ||
      north === 'MANOR_WALL' ||
      north === 'WALL' ||
      north === 'BOOKSHELF' ||
      north === 'TORCH_WALL' ||
      north === 'MUSHROOM_STEM' ||
      north === 'HEDGE_WALL' ||
      north === 'CAVE_WALL';
    const isSolidSelf =
      tileType === 'CLIFF_WALL' ||
      tileType === 'MANOR_WALL' ||
      tileType === 'WALL' ||
      tileType === 'BOOKSHELF' ||
      tileType === 'TORCH_WALL' ||
      tileType === 'MUSHROOM_STEM' ||
      tileType === 'HEDGE_WALL' ||
      tileType === 'CAVE_WALL' ||
      tileType === 'ROOF_RED' ||
      tileType === 'ROOF_BLUE' ||
      tileType === 'ROOF_LAVENDER' ||
      tileType === 'MANOR_ROOF';
    if (castsWallShadow && !isSolidSelf) {
      ctx.fillStyle = 'rgba(36, 34, 52, 0.24)';
      ctx.fillRect(sx, sy, 16, 3);
    }

    // Soften concave 90-degree interior room corners with chamfer stone/wood corbels
    const isInteriorFloor =
      tileType === 'MANOR_FLOOR' ||
      tileType === 'FLOOR_WOOD' ||
      tileType === 'FLOOR_LAB' ||
      tileType === 'FLOOR_CENTER' ||
      tileType === 'FLOOR_GYM' ||
      tileType === 'FLOOR_MUSHROOM' ||
      tileType === 'CAVE_FLOOR' ||
      tileType === 'MANOR_CARPET';
    if (isInteriorFloor) {
      const isWallBlock = (t: TileType | null) =>
        t === 'MANOR_WALL' ||
        t === 'WALL' ||
        t === 'CAVE_WALL' ||
        t === 'BOOKSHELF' ||
        t === 'TORCH_WALL' ||
        t === 'MUSHROOM_STEM';
      const wN = isWallBlock(north);
      const wS = isWallBlock(neighbor(0, 1));
      const wW = isWallBlock(neighbor(-1, 0));
      const wE = isWallBlock(neighbor(1, 0));
      if (wN && wW) {
        ctx.fillStyle = PAL.ink;
        ctx.fillRect(sx, sy, 4, 2);
        ctx.fillRect(sx, sy + 2, 2, 2);
        ctx.fillStyle = PAL.slate;
        ctx.fillRect(sx, sy, 3, 1);
      }
      if (wN && wE) {
        ctx.fillStyle = PAL.ink;
        ctx.fillRect(sx + 12, sy, 4, 2);
        ctx.fillRect(sx + 14, sy + 2, 2, 2);
        ctx.fillStyle = PAL.slate;
        ctx.fillRect(sx + 13, sy, 3, 1);
      }
      if (wS && wW) {
        ctx.fillStyle = PAL.inkMid;
        ctx.fillRect(sx, sy + 14, 4, 2);
        ctx.fillRect(sx, sy + 12, 2, 2);
      }
      if (wS && wE) {
        ctx.fillStyle = PAL.inkMid;
        ctx.fillRect(sx + 12, sy + 14, 4, 2);
        ctx.fillRect(sx + 14, sy + 12, 2, 2);
      }
    }
  }
}

// 320x240 3/4 Top-Down Storybook Overworld (Normal Scale & Thumb-Size Giant World)
function renderOverworld(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const map = MAPS[engine.save.mapId];
  const tileAnim = Math.floor(engine.animTime * 2.6);

  const t = engine.isMoving ? engine.moveProgress : 0;
  const pxWorld = (engine.fromX + (engine.toX - engine.fromX) * t) * 16;
  const pyWorld = (engine.fromY + (engine.toY - engine.fromY) * t) * 16;
  const jumpOffset = engine.isJumping ? Math.round(Math.sin(t * Math.PI) * 9) : 0;

  const mapPxW = map.width * 16;
  const mapPxH = map.height * 16;
  let camX = Math.round(pxWorld + 8 - GBA_WIDTH / 2);
  let camY = Math.round(pyWorld + 8 - GBA_HEIGHT / 2);

  if (mapPxW <= GBA_WIDTH) {
    camX = Math.round((mapPxW - GBA_WIDTH) / 2);
  } else {
    camX = Math.max(0, Math.min(mapPxW - GBA_WIDTH, camX));
  }
  if (mapPxH <= GBA_HEIGHT) {
    camY = Math.round((mapPxH - GBA_HEIGHT) / 2);
  } else {
    camY = Math.max(0, Math.min(mapPxH - GBA_HEIGHT, camY));
  }

  ctx.fillStyle = map.isIndoor ? PAL.ink : PAL.greenDeep;
  ctx.fillRect(0, 0, GBA_WIDTH, GBA_HEIGHT);

  const startCol = Math.floor(camX / 16);
  const endCol = Math.ceil((camX + GBA_WIDTH) / 16);
  const startRow = Math.floor(camY / 16);
  const endRow = Math.ceil((camY + GBA_HEIGHT) / 16);

  const composite = getMapCompositeLayout(map);
  const groundFillerSprite = getTileSprite(
    map.isGiantWorld ? 'GIANT_GRASS_FLOOR' : 'GRASS',
    tileAnim
  );
  const chimneyPositions: Array<{ sx: number; sy: number }> = [];

  interface Drawable {
    ySort: number;
    draw: () => void;
  }
  const drawables: Drawable[] = [];

  for (let row = startRow; row <= endRow; row++) {
    for (let col = startCol; col <= endCol; col++) {
      const sx = col * 16 - camX;
      const sy = row * 16 - camY;
      if (row < 0 || row >= map.height || col < 0 || col >= map.width) {
        if (!map.isIndoor) {
          ctx.drawImage(groundFillerSprite, sx, sy);
          if (((col % 2) + 2) % 2 === 0 && ((row % 2) + 2) % 2 === 0) {
            drawables.push({
              ySort: (row + 1) * 16,
              draw: () => {
                if (map.isGiantWorld) {
                  drawBoldGiantGrass32(ctx, sx, sy, engine.animTime);
                } else {
                  drawBoldTree32(ctx, sx, sy, engine.animTime);
                }
              },
            });
          }
        }
        continue;
      }

      const ch = map.tiles[row][col] ?? 'T';
      const tileType = CHAR_TO_TILE[ch] ?? 'GRASS';

      if (composite.mergedCells.has(`${col},${row}`)) {
        ctx.drawImage(groundFillerSprite, sx, sy);
        continue;
      }

      if (
        tileType === 'ROOF_RED' ||
        tileType === 'ROOF_BLUE' ||
        tileType === 'ROOF_LAVENDER' ||
        tileType === 'MANOR_ROOF' ||
        tileType === 'WALL' ||
        tileType === 'MANOR_WALL'
      ) {
        drawUnifiedBuildingTile(ctx, map, col, row, sx, sy, tileType);
      } else {
        const sprite = getTileSprite(tileType, tileAnim);
        ctx.drawImage(sprite, sx, sy);
      }

      if (tileType === 'FLOOR_SWITCH' && engine.save.flags[`switch_${map.id}_${col}_${row}`]) {
        ctx.fillStyle = PAL.ink;
        ctx.fillRect(sx + 5, sy + 4, 6, 8);
        ctx.fillRect(sx + 4, sy + 5, 8, 6);
        ctx.fillStyle = PAL.greenMid;
        ctx.fillRect(sx + 5, sy + 5, 6, 6);
        ctx.fillStyle = PAL.magicGlow;
        ctx.fillRect(sx + 6, sy + 5, 4, 4);
        ctx.fillStyle = PAL.white;
        ctx.fillRect(sx + 7, sy + 6, 2, 2);
      }
      drawAutoTileEdges(ctx, map.tiles, map.width, map.height, col, row, sx, sy, tileType, tileAnim);

      if (tileType === 'CHIMNEY') {
        chimneyPositions.push({ sx: sx + 7, sy: sy - 2 });
      }
    }
  }

  // Mansion Hall Archive floor layers & Nexus wing plaques
  if (map.id === 'hall_nexus') {
    renderHallNexusDecorations(ctx, engine, camX, camY);
  }
  const hallWingId = isHallWingMapId(map.id) ? map.id : null;
  if (hallWingId) {
    renderHallWingFloorLayer(ctx, engine, hallWingId, camX, camY);
  }

  // Minish-style plump circular magenta star rug in Toadstool Inn
  if (map.id === 'mushroom_inside') {
    const cx = Math.round(6 * 16 - camX);
    const cy = Math.round(5.3 * 16 - camY);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(cx - 28, cy - 16, 56, 32);
    ctx.fillRect(cx - 24, cy - 20, 48, 40);
    ctx.fillRect(cx - 18, cy - 23, 36, 46);
    ctx.fillStyle = PAL.magentaDeep;
    ctx.fillRect(cx - 27, cy - 15, 54, 30);
    ctx.fillRect(cx - 23, cy - 19, 46, 38);
    ctx.fillRect(cx - 17, cy - 22, 34, 44);
    ctx.fillStyle = PAL.magentaMid;
    ctx.fillRect(cx - 24, cy - 13, 48, 26);
    ctx.fillRect(cx - 20, cy - 17, 40, 34);
    ctx.fillRect(cx - 15, cy - 20, 30, 40);
    // Decorative glossy circular Minish crest ring
    ctx.fillStyle = PAL.magentaLight;
    ctx.fillRect(cx - 11, cy - 11, 22, 2);
    ctx.fillRect(cx - 11, cy + 9, 22, 2);
    ctx.fillRect(cx - 14, cy - 8, 2, 16);
    ctx.fillRect(cx + 12, cy - 8, 2, 16);
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(cx - 16, cy - 16, 8, 1);
    ctx.fillStyle = PAL.magentaMid;
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  }

  for (const anchor of composite.boldAnchors) {
    if (
      anchor.col + 1 < startCol ||
      anchor.col > endCol ||
      anchor.row + 1 < startRow ||
      anchor.row > endRow
    ) {
      continue;
    }
    const ax = anchor.col * 16 - camX;
    const ay = anchor.row * 16 - camY;
    drawables.push({
      ySort: (anchor.row + 1) * 16,
      draw: () => {
        if (anchor.kind === 'BOLD_GIANT_GRASS') {
          drawBoldGiantGrass32(ctx, ax, ay, engine.animTime);
        } else {
          drawBoldTree32(ctx, ax, ay, engine.animTime);
        }
      },
    });
  }

  for (const prop of map.props ?? []) {
    if (prop.requiredFlagAbsent && engine.save.flags[prop.requiredFlagAbsent]) continue;
    if (prop.requiredFlagPresent && !engine.save.flags[prop.requiredFlagPresent]) continue;
    if (prop.pickupTool && engine.save.flags[prop.pickupTool.flag]) continue;
    if (prop.kind === 'THORN_BUSH' && engine.save.flags[`cut_${prop.id}`]) continue;

    const dir = getPropDir(prop, engine.save.propDirs);
    const footprint = getPropFootprint(prop.kind, dir);
    const px = prop.x * 16 - camX;
    const py = prop.y * 16 - camY;
    drawables.push({
      ySort: (prop.y + footprint.heightTiles - 1) * 16,
      draw: () => {
        drawWorldProp(ctx, prop, px, py, engine.animTime, engine.save.flags, dir);
      },
    });
  }

  const isWaterTileAt = (tx: number, ty: number) => {
    const ch = map.tiles[ty]?.[tx];
    const tt = ch ? CHAR_TO_TILE[ch] : undefined;
    return tt === 'WATER' || tt === 'PUDDLE_WATER';
  };

  for (const npc of map.npcs) {
    if (npc.requiredFlagAbsent && engine.save.flags[npc.requiredFlagAbsent]) continue;
    if (npc.requiredFlagPresent && !engine.save.flags[npc.requiredFlagPresent]) continue;
    if (npc.itemPickup && engine.save.flags[`looted_${npc.id}`]) continue;

    const npcDir = engine.save.npcDirs?.[npc.id] ?? npc.dir;
    drawables.push({
      ySort: npc.y * 16,
      draw: () => {
        const sx = npc.x * 16 - camX;
        const sy = npc.y * 16 - camY;
        const inOrAboveWater =
          isWaterTileAt(npc.x, npc.y) || isWaterTileAt(npc.x, npc.y + 1);

        if (npc.sprite === 'CRITTER' && npc.critter) {
          const sp = SPECIES[npc.critter.speciesId];
          if (inOrAboveWater && sp) {
            drawWaterReflection(ctx, sx, sy, sp.palette.primary, engine.animTime);
          }
          drawOverworldCritter(
            ctx,
            npc.critter.speciesId,
            npcDir,
            sx,
            sy,
            engine.animTime,
            npc.critter.behavior ?? 'IDLE'
          );
        } else if (npc.sprite !== 'CRITTER') {
          if (inOrAboveWater && npc.sprite !== 'LOCKED_DOOR' && npc.sprite !== 'SIGN') {
            drawWaterReflection(ctx, sx, sy, PAL.blueLight, engine.animTime);
          }
          drawCharacterSprite(ctx, npc.sprite, npcDir, 0, sx, sy, engine.animTime);
        }

        if (engine.alertNpcId === npc.id) {
          drawEmoteBubble(ctx, '!', sx, sy, engine.animTime);
        } else if (npc.emote) {
          drawEmoteBubble(ctx, npc.emote, sx, sy, engine.animTime);
        }
      },
    });
  }

  // Trailing Lead Companion Monster (walks behind player once player steps out!)
  const leadMon = engine.save.party[0];
  if (
    leadMon &&
    (engine.followerX !== engine.save.x || engine.followerY !== engine.save.y || engine.isMoving)
  ) {
    const fxWorld = (engine.followerFromX + (engine.followerX - engine.followerFromX) * t) * 16;
    const fyWorld = (engine.followerFromY + (engine.followerY - engine.followerFromY) * t) * 16;
    const isStepping = engine.isMoving && (engine.followerFromX !== engine.followerX || engine.followerFromY !== engine.followerY);
    const fWalk = isStepping && t >= 0.14 && t < 0.78 ? (engine.walkStepToggle === 0 ? 2 : 1) : 0;
    drawables.push({
      ySort: fyWorld,
      draw: () => {
        const fsx = Math.round(fxWorld - camX);
        const fsy = Math.round(fyWorld - camY);
        const sp = SPECIES[leadMon.speciesId];
        if (sp && isWaterTileAt(Math.round(fxWorld / 16), Math.round(fyWorld / 16) + 1)) {
          drawWaterReflection(ctx, fsx, fsy, sp.palette.primary, engine.animTime);
        }
        drawOverworldCritter(
          ctx,
          leadMon.speciesId,
          engine.followerDir,
          fsx,
          fsy,
          engine.animTime,
          'IDLE',
          fWalk
        );
      },
    });
  }

  drawables.push({
    ySort: pyWorld,
    draw: () => {
      const isWalking = engine.isMoving && !engine.isJumping;
      const walkPhase = isWalking ? t : 0;
      const walkFrame =
        isWalking && t >= 0.14 && t < 0.78 ? (engine.walkStepToggle === 0 ? 1 : 2) : 0;
      const sx = Math.round(pxWorld - camX);
      const sy = Math.round(pyWorld - camY - jumpOffset);

      // Squash & stretch morph for jumping or Shrink/Grow transformation!
      let extraScaleX = 1;
      let extraScaleY = 1;
      if (engine.isJumping) {
        const air = Math.sin(t * Math.PI);
        extraScaleX = 1 - air * 0.14;
        extraScaleY = 1 + air * 0.18;
      } else if (engine.shrinkAnimTimer > 0) {
        const p = 1 - engine.shrinkAnimTimer / 0.45;
        const factor = engine.shrinkAnimMode === 'SHRINK' ? 1 - p * 0.72 : 0.28 + p * 0.72;
        const squash = Math.sin(p * Math.PI * 3) * 0.22;
        extraScaleX = factor + squash;
        extraScaleY = factor - squash;
      }

      drawCharacterSprite(
        ctx,
        'PLAYER',
        engine.save.dir,
        walkFrame,
        sx,
        sy,
        engine.animTime,
        extraScaleX,
        extraScaleY,
        walkPhase
      );

      // Magic sparkle ring during shrink/grow morph
      if (engine.shrinkAnimTimer > 0) {
        const p = 1 - engine.shrinkAnimTimer / 0.45;
        for (let i = 0; i < 6; i++) {
          const ang = p * 8 + (i * Math.PI) / 3;
          const rad = 10 + Math.sin(p * Math.PI) * 8;
          const rx = Math.round(sx + 8 + Math.cos(ang) * rad);
          const ry = Math.round(sy + 8 + Math.sin(ang) * rad);
          ctx.fillStyle = i % 2 === 0 ? PAL.magicGlow : PAL.goldLight;
          ctx.fillRect(rx, ry, 3, 3);
        }
      }

      if (engine.grassRustleTimer > 0) {
        ctx.fillStyle = PAL.greenHighlight;
        ctx.fillRect(sx + 2, sy + 12, 3, 2);
        ctx.fillRect(sx + 11, sy + 13, 3, 2);
      }
    },
  });

  if (hallWingId) {
    pushHallWingDrawables(ctx, engine, hallWingId, camX, camY, drawables);
  }

  drawables.sort((a, b) => a.ySort - b.ySort);
  for (const d of drawables) d.draw();

  if (hallWingId) {
    renderHallWingAtmosphere(ctx, engine, hallWingId, camX, camY);
  }

  // Plump circular rising chimney smoke puffs with specular gleam
  for (const ch of chimneyPositions) {
    for (let pIdx = 0; pIdx < 4; pIdx++) {
      const cycle = (engine.animTime * 0.55 + pIdx * 0.25) % 1;
      const puffY = Math.round(ch.sy - cycle * 26);
      const puffX = Math.round(ch.sx + Math.sin(cycle * 6 + pIdx) * 3 + cycle * 6);
      const w = cycle < 0.35 ? 5 : cycle < 0.72 ? 6 : 4;
      ctx.fillStyle = PAL.inkMid;
      ctx.fillRect(puffX + 1, puffY, w - 2, w);
      ctx.fillRect(puffX, puffY + 1, w, w - 2);
      ctx.fillStyle = cycle < 0.6 ? PAL.cream : PAL.creamDark;
      ctx.fillRect(puffX + 1, puffY + 1, w - 2, w - 2);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(puffX + 1, puffY + 1, Math.max(1, w - 3), 1);
    }
  }

  // Sunlit round glowing spore motes in giant world
  if (map.isGiantWorld) {
    for (let i = 0; i < 16; i++) {
      const mx = Math.round((i * 47 + Math.sin(engine.animTime * 1.4 + i) * 24 + GBA_WIDTH) % GBA_WIDTH);
      const my = Math.round((i * 31 + Math.cos(engine.animTime * 1.1 + i * 2) * 18 + GBA_HEIGHT) % GBA_HEIGHT);
      const pulse = Math.sin(engine.animTime * 4 + i);
      if (pulse > -0.1) {
        ctx.fillStyle = i % 2 === 0 ? PAL.goldLight : PAL.magicGlow;
        ctx.fillRect(mx + 1, my, 1, 3);
        ctx.fillRect(mx, my + 1, 3, 1);
        ctx.fillStyle = PAL.white;
        ctx.fillRect(mx + 1, my + 1, 1, 1);
      }
    }
  }
}

function drawPixelHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  state: 'FULL' | 'HALF' | 'EMPTY'
): void {
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(x + 1, y, 2, 1);
  ctx.fillRect(x + 4, y, 2, 1);
  ctx.fillRect(x, y + 1, 7, 3);
  ctx.fillRect(x + 1, y + 4, 5, 1);
  ctx.fillRect(x + 2, y + 5, 3, 1);
  ctx.fillRect(x + 3, y + 6, 1, 1);

  const fillRow = (col: string, halfOnly = false) => {
    ctx.fillStyle = col;
    ctx.fillRect(x + 1, y + 1, 2, 2);
    if (!halfOnly) ctx.fillRect(x + 4, y + 1, 2, 2);
    ctx.fillRect(x + 1, y + 3, halfOnly ? 2 : 5, 1);
    ctx.fillRect(x + 2, y + 4, halfOnly ? 1 : 3, 1);
    if (!halfOnly) ctx.fillRect(x + 3, y + 5, 1, 1);
  };

  fillRow(PAL.slate);
  if (state === 'FULL') {
    fillRow(PAL.redMid);
    ctx.fillStyle = PAL.redLight;
    ctx.fillRect(x + 1, y + 1, 1, 1);
  } else if (state === 'HALF') {
    fillRow(PAL.redMid, true);
    ctx.fillStyle = PAL.redLight;
    ctx.fillRect(x + 1, y + 1, 1, 1);
  }
}

function renderOverworldOverlays(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  if (engine.mode === 'OVERWORLD') {
    // Minish-style top-left Pixel Heart Gauge reflecting active party lead vitality
    const lead = engine.save.party[0];
    if (lead) {
      const hpRatio = lead.maxHp > 0 ? lead.currentHp / lead.maxHp : 0;
      const units = Math.round(hpRatio * 10); // 5 hearts * 2 halves
      for (let h = 0; h < 5; h++) {
        const rem = units - h * 2;
        const st = rem >= 2 ? 'FULL' : rem === 1 ? 'HALF' : 'EMPTY';
        drawPixelHeart(ctx, 5 + h * 8, 5, st);
      }
    }

    const map = MAPS[engine.save.mapId];
    const isTiny = Boolean(engine.save.isTiny || map.isGiantWorld);
    const isManor = map.id.startsWith('manor_') && map.id !== 'manor_grounds';
    const isHall = map.id.startsWith('hall_');
    const hall = ensureHallSave(engine.save);
    const scaleTag = isTiny
      ? 'TINY '
      : map.id === 'hall_echo_shift'
        ? getHallLayerFlag(engine.save, 'hall_echo_shift', 'active_sub_layer') === 'horror_echo'
          ? 'ECHO '
          : 'SUN '
        : '';
    const keyTag = isManor
      ? `KEYS:${(engine.save.manorKeys ?? []).length}/4 `
      : isHall
        ? `HALL:${hall.cleared.length}/6 `
        : '';
    const mapBadgeText = engine.save.badges.length > 0 ? `B:${engine.save.badges.length} ` : '';
    const hudStr = `${scaleTag}${keyTag}${mapBadgeText}${engine.save.gold}G`;
    const hudW = measurePixelText(hudStr) + 18;
    const hx = UI_WIDTH - hudW - 4;
    drawGbaPanel(
      ctx,
      hx,
      4,
      hudW,
      13,
      PAL.cream,
      PAL.ink,
      isTiny ? PAL.magicGlow : isManor || isHall ? PAL.goldMid : PAL.greenMid
    );
    // Rounded glossy crimson ruby gem icon
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(hx + 5, 7, 3, 7);
    ctx.fillRect(hx + 4, 8, 5, 5);
    ctx.fillStyle = PAL.redDeep;
    ctx.fillRect(hx + 5, 8, 3, 5);
    ctx.fillStyle = PAL.redMid;
    ctx.fillRect(hx + 5, 8, 2, 4);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(hx + 5, 8, 1, 2);
    drawPixelText(ctx, hudStr, hx + 11, 8, PAL.ink);
  }

  if (engine.bannerTimer > 0) {
    const slide =
      engine.bannerTimer > 2.1
        ? (2.4 - engine.bannerTimer) / 0.3
        : engine.bannerTimer < 0.3
          ? engine.bannerTimer / 0.3
          : 1;
    const bx = 4;
    const by = Math.round(-22 + slide * 26);
    const bw = Math.max(96, measurePixelText(engine.bannerText) + 16);
    drawGbaPanel(ctx, bx, by, bw, 18, PAL.cream, PAL.ink, PAL.greenMid);
    drawPixelText(ctx, engine.bannerText, bx + 8, by + 6, PAL.ink, PAL.goldLight);
  }
}

function renderDialogueBox(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  if (engine.choicePrompt) {
    const cp = engine.choicePrompt;
    const panelY = UI_HEIGHT - 82;
    drawGbaPanel(ctx, 8, panelY, UI_WIDTH - 16, 74, PAL.cream, PAL.ink, PAL.goldMid);
    const qLines = wrapPixelText(cp.prompt, UI_WIDTH - 128).slice(0, 6);
    qLines.forEach((line, idx) => {
      drawPixelText(ctx, line, 16, panelY + 9 + idx * 10, PAL.ink);
    });

    drawGbaPanel(ctx, UI_WIDTH - 104, panelY + 2, 94, 70, PAL.white, PAL.ink, PAL.greenMid);
    cp.options.forEach((opt, i) => {
      const oy = panelY + 14 + i * 18;
      if (cp.cursor === i) {
        drawPixelText(ctx, '>', UI_WIDTH - 97, oy, PAL.redMid);
      }
      drawPixelText(ctx, opt, UI_WIDTH - 88, oy, PAL.ink);
    });
    return;
  }

  const msg = engine.dialogueQueue[0] ?? '';
  const boxY = UI_HEIGHT - 54;
  drawGbaPanel(ctx, 8, boxY, UI_WIDTH - 16, 46, PAL.cream, PAL.ink, PAL.greenMid);
  const lines = wrapPixelText(msg, UI_WIDTH - 36).slice(0, 3);
  lines.forEach((line, idx) => {
    drawPixelText(ctx, line, 16, boxY + 9 + idx * 11, PAL.ink, PAL.creamDark);
  });
  if (Math.floor(engine.animTime * 3) % 2 === 0) {
    ctx.fillStyle = PAL.redMid;
    ctx.fillRect(UI_WIDTH - 22, boxY + 34, 5, 2);
    ctx.fillRect(UI_WIDTH - 21, boxY + 36, 3, 1);
    ctx.fillRect(UI_WIDTH - 20, boxY + 37, 1, 1);
  }
}

function renderStarterModal(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const ids: Array<'pyrokit' | 'tideling' | 'mosslet'> = ['pyrokit', 'tideling', 'mosslet'];
  const selectedId = ids[engine.starterCursor];
  const sp = SPECIES[selectedId];
  const typeColor = TYPE_COLORS[sp.types[0]];

  const mx = Math.floor((UI_WIDTH - 248) / 2);
  const my = Math.floor((UI_HEIGHT - 164) / 2);
  drawGbaPanel(ctx, mx, my, 248, 164, PAL.cream, PAL.ink, PAL.greenMid);
  drawPixelText(ctx, 'CHOOSE YOUR PARTNER', mx + 16, my + 12, PAL.ink);

  ids.forEach((id, i) => {
    const active = i === engine.starterCursor;
    const tx = mx + 14 + i * 74;
    drawGbaPanel(
      ctx,
      tx,
      my + 28,
      70,
      18,
      active ? TYPE_COLORS[SPECIES[id].types[0]].bg : PAL.creamDark,
      PAL.ink,
      active ? PAL.white : PAL.timberMid
    );
    drawPixelText(ctx, SPECIES[id].name, tx + 8, my + 34, active ? PAL.white : PAL.ink);
  });

  drawMonsterSprite(ctx, selectedId, mx + 58, my + 94, 2, false, engine.animTime);

  drawGbaPanel(ctx, mx + 108, my + 58, 124, 66, PAL.white, PAL.inkMid, PAL.creamDark);
  drawPixelText(ctx, sp.name, mx + 116, my + 66, PAL.ink);
  ctx.fillStyle = typeColor.bg;
  ctx.fillRect(mx + 116, my + 77, 46, 10);
  drawPixelText(ctx, sp.types[0], mx + 120, my + 79, typeColor.text);
  drawPixelText(ctx, `HP:${sp.baseStats.hp} ATK:${sp.baseStats.atk}`, mx + 116, my + 94, PAL.inkMid);
  drawPixelText(ctx, `DEF:${sp.baseStats.def} SPD:${sp.baseStats.spd}`, mx + 116, my + 106, PAL.inkMid);

  drawPixelText(ctx, 'A:PICK   L/R:VIEW   B:EXIT', mx + 36, my + 140, PAL.inkMid);
}

function renderStartMenu(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const items = ['PARTY', 'BAG', 'DEX', 'SAVE', 'CLOSE'];
  drawGbaPanel(ctx, UI_WIDTH - 92, 10, 84, 96, PAL.cream, PAL.ink, PAL.greenMid);
  items.forEach((label, idx) => {
    const y = 20 + idx * 15;
    if (engine.startMenuCursor === idx) {
      drawPixelText(ctx, '>', UI_WIDTH - 84, y, PAL.redMid);
    }
    drawPixelText(ctx, label, UI_WIDTH - 74, y, PAL.ink, PAL.creamDark);
  });

  const hall = ensureHallSave(engine.save);
  drawGbaPanel(ctx, 8, UI_HEIGHT - 36, 174, 28, PAL.ink, PAL.inkMid, PAL.goldMid);
  drawPixelText(ctx, `${engine.save.playerName}  GOLD:${engine.save.gold}G`, 15, UI_HEIGHT - 30, PAL.cream);
  drawPixelText(
    ctx,
    `DEX:${engine.save.caughtSpecies.length}/12  HALL:${hall.cleared.length}/6`,
    15,
    UI_HEIGHT - 20,
    PAL.goldLight
  );
}

function renderPartyScreen(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  ctx.fillStyle = PAL.greenDeep;
  ctx.fillRect(0, 0, UI_WIDTH, UI_HEIGHT);
  drawPixelText(ctx, 'PARTY CREATURES', 12, 8, PAL.cream, PAL.ink);
  drawPixelText(ctx, 'A:SWAP LEAD  B:BACK', UI_WIDTH - 134, 8, PAL.greenHighlight);

  if (engine.save.party.length === 0) {
    drawGbaPanel(ctx, 40, 86, UI_WIDTH - 80, 56);
    drawPixelText(ctx, 'NO PARTNERS YET! VISIT STUDIO.', 64, 110, PAL.inkMid);
    return;
  }

  engine.save.party.forEach((mon, idx) => {
    const sp = SPECIES[mon.speciesId];
    const y = 24 + idx * 34;
    const selected = engine.partyCursor === idx;
    const swapping = engine.partySwapIndex === idx;
    drawGbaPanel(
      ctx,
      10,
      y,
      UI_WIDTH - 20,
      30,
      swapping ? PAL.goldLight : selected ? PAL.pathLight : PAL.cream,
      selected ? PAL.redMid : PAL.ink,
      selected ? PAL.greenBright : PAL.timberMid
    );
    drawMonsterSprite(ctx, mon.speciesId, 26, y + 15, 0.85, false, engine.animTime);
    drawPixelText(ctx, `${sp.name}`, 44, y + 7, PAL.ink);
    drawPixelText(ctx, `Lv${mon.level}`, 118, y + 7, PAL.inkMid);
    if (mon.status !== 'NONE') {
      drawPixelText(ctx, mon.status.slice(0, 3), 152, y + 7, PAL.redMid);
    }
    drawHpBar(ctx, 198, y + 8, 56, mon.currentHp, mon.maxHp);
    drawPixelText(ctx, `${mon.currentHp}/${mon.maxHp}`, 260, y + 7, PAL.ink);
    const expPct = Math.max(
      0,
      Math.min(
        1,
        (mon.exp - expForLevel(mon.level)) / Math.max(1, mon.nextLevelExp - expForLevel(mon.level))
      )
    );
    ctx.fillStyle = PAL.creamDark;
    ctx.fillRect(44, y + 20, 134, 3);
    ctx.fillStyle = PAL.blueMid;
    ctx.fillRect(44, y + 20, Math.round(134 * expPct), 3);
  });
}

function renderBagScreen(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  ctx.fillStyle = PAL.timberDark;
  ctx.fillRect(0, 0, UI_WIDTH, UI_HEIGHT);
  drawPixelText(
    ctx,
    engine.bagTab === 'ITEMS' ? 'BAG: ITEMS  [L/R]' : 'BAG: RELICS [L/R]',
    12,
    9,
    PAL.goldLight,
    PAL.ink
  );
  drawPixelText(ctx, 'B:BACK', UI_WIDTH - 48, 9, PAL.cream);

  const panelH = UI_HEIGHT - 64;
  if (engine.bagTab === 'RELICS') {
    const wing = isHallWingMapId(engine.save.mapId) ? engine.save.mapId : undefined;
    const relics = getHeldHallItemIds(engine.save, wing);
    drawGbaPanel(ctx, 10, 24, 178, panelH, PAL.cream, PAL.ink, PAL.goldMid);
    if (relics.length === 0) {
      drawPixelText(ctx, 'NO ARCHIVE RELICS', 22, 46, PAL.inkMid);
    } else {
      relics.slice(0, 8).forEach((id, idx) => {
        const item = HALL_ITEMS[id];
        const y = 34 + idx * 18;
        if (engine.bagCursor === idx) {
          drawPixelText(ctx, '>', 17, y, PAL.redMid);
        }
        drawPixelText(ctx, (item?.name ?? id).toUpperCase().slice(0, 20), 26, y, PAL.ink);
      });
    }

    drawGbaPanel(ctx, 194, 24, UI_WIDTH - 204, panelH, PAL.pathLight, PAL.ink, PAL.goldMid);
    const activeId = relics[engine.bagCursor];
    const activeItem = activeId ? HALL_ITEMS[activeId] : undefined;
    if (activeItem) {
      drawPixelText(
        ctx,
        activeItem.scope === 'global_relic' ? 'RELIC' : 'CLUE',
        202,
        34,
        PAL.timberDark
      );
      const lines = wrapPixelText(activeItem.tier1_label, 100).slice(0, 10);
      lines.forEach((l, i) => drawPixelText(ctx, l, 202, 50 + i * 11, PAL.ink));
    }

    drawGbaPanel(ctx, 10, UI_HEIGHT - 34, UI_WIDTH - 20, 26, PAL.cream, PAL.ink, PAL.timberMid);
    drawPixelText(ctx, 'A:INSPECT  L/R:ITEMS  B:BACK', 18, UI_HEIGHT - 24, PAL.inkMid);
    return;
  }

  drawGbaPanel(ctx, 10, 24, 178, panelH, PAL.cream, PAL.ink, PAL.timberMid);
  if (engine.save.bag.length === 0) {
    drawPixelText(ctx, 'BAG IS EMPTY', 22, 46, PAL.inkMid);
  } else {
    engine.save.bag.slice(0, 8).forEach((slot, idx) => {
      const item = ITEMS[slot.itemId];
      const y = 34 + idx * 18;
      if (engine.bagCursor === idx && !engine.bagTargetPartyMode) {
        drawPixelText(ctx, '>', 17, y, PAL.redMid);
      }
      drawPixelText(ctx, item.name, 26, y, PAL.ink);
      drawPixelText(ctx, `x${slot.quantity}`, 156, y, PAL.redMid);
    });
  }

  if (engine.bagTargetPartyMode) {
    drawGbaPanel(ctx, 194, 24, UI_WIDTH - 204, panelH, PAL.cream, PAL.ink, PAL.greenMid);
    drawPixelText(ctx, 'USE ON:', 202, 32, PAL.redMid);
    engine.save.party.forEach((mon, idx) => {
      const y = 48 + idx * 18;
      if (engine.partyCursor === idx) drawPixelText(ctx, '>', 200, y, PAL.redMid);
      drawPixelText(
        ctx,
        `${SPECIES[mon.speciesId].name.slice(0, 7)} ${mon.currentHp}/${mon.maxHp}`,
        208,
        y,
        PAL.ink
      );
    });
  } else {
    drawGbaPanel(ctx, 194, 24, UI_WIDTH - 204, panelH, PAL.pathLight, PAL.ink, PAL.goldMid);
    const slot = engine.save.bag[engine.bagCursor];
    if (slot) {
      const item = ITEMS[slot.itemId];
      drawPixelText(ctx, item.category, 202, 34, PAL.timberDark);
      const lines = wrapPixelText(item.description, 100);
      lines.forEach((l, i) => drawPixelText(ctx, l, 202, 50 + i * 11, PAL.ink));
    }
  }

  drawGbaPanel(ctx, 10, UI_HEIGHT - 34, UI_WIDTH - 20, 26, PAL.cream, PAL.ink, PAL.timberMid);
  drawPixelText(ctx, 'A:USE  L/R:RELICS  B:RETURN', 18, UI_HEIGHT - 24, PAL.inkMid);
}

function renderDexScreen(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  ctx.fillStyle = PAL.redDeep;
  ctx.fillRect(0, 0, UI_WIDTH, UI_HEIGHT);
  drawPixelText(
    ctx,
    `CREATURE DEX (${engine.save.caughtSpecies.length}/12)`,
    12,
    8,
    PAL.cream,
    PAL.ink
  );
  drawPixelText(ctx, 'B:BACK', UI_WIDTH - 48, 8, PAL.goldLight, PAL.ink);

  const allSpecies = Object.values(SPECIES);
  const current = allSpecies[engine.dexCursor];
  const seen = engine.save.seenSpecies.includes(current.id);
  const caught = engine.save.caughtSpecies.includes(current.id);

  const boxH = UI_HEIGHT - 32;
  drawGbaPanel(ctx, 10, 22, 134, boxH, PAL.cream, PAL.ink, PAL.redMid);
  const visibleCount = 12;
  const startIdx = Math.max(0, Math.min(allSpecies.length - visibleCount, engine.dexCursor - 5));
  for (let i = 0; i < visibleCount; i++) {
    const idx = startIdx + i;
    const sp = allSpecies[idx];
    if (!sp) continue;
    const y = 30 + i * 16;
    const isSel = idx === engine.dexCursor;
    const isSeen = engine.save.seenSpecies.includes(sp.id);
    const isCaught = engine.save.caughtSpecies.includes(sp.id);
    if (isSel) drawPixelText(ctx, '>', 16, y, PAL.redMid);
    const num = String(sp.dexNumber).padStart(2, '0');
    drawPixelText(
      ctx,
      `${num} ${isSeen ? sp.name : '??????'}`,
      24,
      y,
      isSel ? PAL.redMid : PAL.ink
    );
    if (isCaught) {
      ctx.fillStyle = PAL.redMid;
      ctx.fillRect(132, y + 1, 4, 4);
    }
  }

  drawGbaPanel(ctx, 150, 22, UI_WIDTH - 160, boxH, PAL.cream, PAL.ink, PAL.redMid);
  if (seen) {
    drawMonsterSprite(ctx, current.id, 230, 68, 2, false, engine.animTime);
    drawPixelText(ctx, current.name, 162, 108, PAL.ink);
    drawPixelText(ctx, caught ? 'CAUGHT' : 'SEEN', 256, 108, caught ? PAL.greenMid : PAL.inkMid);
    current.types.forEach((t, ti) => {
      ctx.fillStyle = TYPE_COLORS[t].bg;
      ctx.fillRect(162 + ti * 52, 122, 46, 10);
      drawPixelText(ctx, t, 166 + ti * 52, 124, TYPE_COLORS[t].text);
    });
    const descLines = wrapPixelText(current.dexEntry, 136).slice(0, 6);
    descLines.forEach((l, li) => drawPixelText(ctx, l, 162, 142 + li * 11, PAL.inkMid));
  } else {
    drawPixelText(ctx, 'NO DATA YET', 194, 106, PAL.inkMid);
    drawPixelText(ctx, 'EXPLORE FORESTS', 182, 122, PAL.slate);
  }
}

function renderMartModal(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const stock = ['ember_orb', 'great_orb', 'potion', 'super_potion', 'cure_herb'];
  const mx = 28;
  const my = 28;
  const mw = UI_WIDTH - 56;
  const mh = UI_HEIGHT - 56;
  drawGbaPanel(ctx, mx, my, mw, mh, PAL.cream, PAL.ink, PAL.blueMid);
  drawPixelText(ctx, 'STORYBOOK MART', mx + 12, my + 12, PAL.ink);
  drawPixelText(ctx, `GOLD:${engine.save.gold}G`, mx + mw - 78, my + 12, PAL.redMid);

  stock.forEach((id, idx) => {
    const item = ITEMS[id];
    const y = my + 34 + idx * 18;
    if (engine.martCursor === idx) drawPixelText(ctx, '>', mx + 12, y, PAL.redMid);
    drawPixelText(ctx, item.name, mx + 22, y, PAL.ink);
    drawPixelText(ctx, `${item.price}G`, mx + mw - 48, y, PAL.blueDeep);
  });

  const exitY = my + 34 + stock.length * 18;
  if (engine.martCursor === stock.length) drawPixelText(ctx, '>', mx + 12, exitY, PAL.redMid);
  drawPixelText(ctx, 'EXIT SHOP', mx + 22, exitY, PAL.inkMid);

  const selectedId = stock[engine.martCursor];
  if (selectedId) {
    drawGbaPanel(ctx, mx + 10, my + mh - 32, mw - 20, 22, PAL.white, PAL.inkMid, PAL.blueLight);
    drawPixelText(ctx, ITEMS[selectedId].description, mx + 18, my + mh - 24, PAL.ink);
  }
}

function drawArenaPad(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  isCave: boolean
): void {
  ctx.fillStyle = isCave ? PAL.cliffDeep : PAL.greenDeep;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isCave ? PAL.cliffTop : PAL.greenHighlight;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 3, ry - 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isCave ? PAL.cliffMid : PAL.greenBright;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 8, ry - 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function renderBattleScreen(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const b = engine.battle;
  const anim = engine.battleAnim;
  if (!b || !anim) return;

  const player = engine.save.party[b.playerPartyIndex];
  const enemy = b.enemyParty[b.enemyIndex];
  const playerSp = SPECIES[player.speciesId];
  const enemySp = SPECIES[enemy.speciesId];
  const isCave = b.isGymLeader || engine.save.mapId === 'blaze_gym';

  if (isCave) {
    ctx.fillStyle = PAL.cliffDeep;
    ctx.fillRect(0, 0, UI_WIDTH, 60);
    ctx.fillStyle = PAL.cliffMid;
    ctx.fillRect(0, 60, UI_WIDTH, 58);
    ctx.fillStyle = PAL.cliffTop;
    ctx.fillRect(0, 118, UI_WIDTH, 58);
  } else {
    ctx.fillStyle = PAL.blueMid;
    ctx.fillRect(0, 0, UI_WIDTH, 44);
    ctx.fillStyle = PAL.waterBright;
    ctx.fillRect(0, 44, UI_WIDTH, 50);
    ctx.fillStyle = PAL.greenBright;
    ctx.fillRect(0, 94, UI_WIDTH, 82);
  }

  // Rounded puffy horizon hills
  ctx.fillStyle = isCave ? PAL.cliffDeep : PAL.greenMid;
  ctx.fillRect(0, 90, UI_WIDTH, 10);
  for (let hx = 0; hx < UI_WIDTH; hx += 16) {
    ctx.fillStyle = isCave ? PAL.cliffMid : PAL.greenBright;
    ctx.fillRect(hx + 2, 82 + (hx % 4), 10, 8);
    ctx.fillRect(hx, 85 + (hx % 4), 14, 6);
    ctx.fillStyle = isCave ? PAL.cliffTop : PAL.greenHighlight;
    ctx.fillRect(hx + 3, 83 + (hx % 4), 5, 2);
  }

  drawArenaPad(ctx, 236, 102, 54, 14, isCave);
  drawArenaPad(ctx, 84, 154, 64, 16, isCave);

  const enemyShakeX = anim.enemyShake > 0 ? Math.round(Math.sin(engine.animTime * 60) * 3) : 0;
  const enemyLungeX = anim.enemyLunge > 0 ? -10 : 0;
  const enemyFlashSkip = anim.enemyFlash > 0 && Math.floor(engine.animTime * 28) % 2 === 0;

  if (anim.orbState) {
    const orb = anim.orbState;
    const ox = Math.round(88 + (234 - 88) * orb.progress);
    const arcY = Math.sin(orb.progress * Math.PI) * 52;
    const oy = Math.round(138 + (86 - 138) * orb.progress - arcY);
    const wobble = orb.progress >= 1 ? Math.round(Math.sin(orb.timer * 24) * 2) : 0;
    const cx = ox + wobble;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(cx - 3, oy - 5, 6, 10);
    ctx.fillRect(cx - 4, oy - 4, 8, 8);
    ctx.fillRect(cx - 5, oy - 3, 10, 6);
    ctx.fillStyle = PAL.redMid;
    ctx.fillRect(cx - 4, oy - 3, 8, 3);
    ctx.fillRect(cx - 3, oy - 4, 6, 1);
    ctx.fillStyle = PAL.redLight;
    ctx.fillRect(cx - 3, oy - 4, 4, 2);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(cx - 2, oy - 4, 1, 1);
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(cx - 4, oy + 1, 8, 2);
    ctx.fillRect(cx - 3, oy + 3, 6, 1);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(cx - 4, oy, 8, 1);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(cx - 1, oy - 1, 2, 2);
  } else if (enemy.currentHp > 0 && !enemyFlashSkip) {
    drawMonsterSprite(
      ctx,
      enemy.speciesId,
      236 + enemyShakeX + enemyLungeX,
      78,
      2,
      false,
      engine.animTime
    );
  }

  const playerShakeX = anim.playerShake > 0 ? Math.round(Math.sin(engine.animTime * 60) * 3) : 0;
  const playerLungeX = anim.playerLunge > 0 ? 10 : 0;
  const playerFlashSkip = anim.playerFlash > 0 && Math.floor(engine.animTime * 28) % 2 === 0;
  if (player.currentHp > 0 && !playerFlashSkip) {
    drawMonsterSprite(
      ctx,
      player.speciesId,
      84 + playerShakeX + playerLungeX,
      130,
      2,
      true,
      engine.animTime
    );
  }

  drawFrlgHudBox(ctx, 10, 12, 138, 32);
  drawPixelText(ctx, enemySp.name, 17, 18, PAL.ink, PAL.creamDark);
  drawPixelText(ctx, `Lv${enemy.level}`, 114, 18, PAL.inkMid);
  drawHpBar(ctx, 40, 30, 96, enemy.currentHp, enemy.maxHp);
  if (enemy.status !== 'NONE') {
    drawPixelText(ctx, enemy.status.slice(0, 3), 17, 36, PAL.redMid);
  }

  drawFrlgHudBox(ctx, 164, 118, 146, 46);
  drawPixelText(ctx, playerSp.name, 172, 124, PAL.ink, PAL.creamDark);
  drawPixelText(ctx, `Lv${player.level}`, 276, 124, PAL.inkMid);
  drawHpBar(ctx, 196, 136, 102, player.currentHp, player.maxHp);
  drawPixelText(ctx, `${player.currentHp}/${player.maxHp}`, 234, 145, PAL.ink);
  if (player.status !== 'NONE') {
    drawPixelText(ctx, player.status.slice(0, 3), 172, 145, PAL.redMid);
  }

  const minExp = expForLevel(player.level);
  const expRatio = Math.max(
    0,
    Math.min(1, (player.exp - minExp) / Math.max(1, player.nextLevelExp - minExp))
  );
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(188, 156, 110, 4);
  ctx.fillStyle = PAL.waterBright;
  ctx.fillRect(189, 157, Math.round(108 * expRatio), 2);

  ctx.fillStyle = PAL.ink;
  ctx.fillRect(0, 176, UI_WIDTH, 64);

  if (anim.phase === 'COMMAND') {
    drawGbaPanel(ctx, 6, 180, 184, 54, PAL.greenDeep, PAL.ink, PAL.greenMid);
    const lines = wrapPixelText(anim.message, 164).slice(0, 3);
    lines.forEach((l, i) => drawPixelText(ctx, l, 15, 190 + i * 12, PAL.cream, PAL.ink));

    drawGbaPanel(ctx, 194, 180, 120, 54, PAL.cream, PAL.ink, PAL.goldMid);
    const cmds = ['FIGHT', 'BAG', 'PARTY', 'RUN'];
    cmds.forEach((label, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 205 + col * 54;
      const cy = 191 + row * 20;
      if (engine.battleCursor === idx) drawPixelText(ctx, '>', cx - 6, cy, PAL.redMid);
      drawPixelText(ctx, label, cx + 2, cy, PAL.ink, PAL.creamDark);
    });
  } else if (anim.phase === 'FIGHT_MENU') {
    drawGbaPanel(ctx, 6, 180, 210, 54, PAL.cream, PAL.ink, PAL.goldMid);
    player.moves.forEach((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const mx = 17 + col * 98;
      const my = 191 + row * 20;
      if (engine.moveCursor === idx) drawPixelText(ctx, '>', mx - 6, my, PAL.redMid);
      drawPixelText(ctx, MOVES[m.moveId]?.name ?? m.moveId, mx + 2, my, PAL.ink);
    });

    const activeMove = player.moves[engine.moveCursor];
    const moveDef = activeMove ? MOVES[activeMove.moveId] : undefined;
    drawGbaPanel(ctx, 220, 180, 94, 54, PAL.cream, PAL.ink, PAL.goldMid);
    if (moveDef && activeMove) {
      drawPixelText(ctx, `PP ${activeMove.pp}/${activeMove.maxPp}`, 229, 191, PAL.ink);
      ctx.fillStyle = TYPE_COLORS[moveDef.type].bg;
      ctx.fillRect(229, 208, 66, 12);
      drawPixelText(ctx, moveDef.type, 236, 211, TYPE_COLORS[moveDef.type].text);
    }
  } else if (anim.phase === 'BAG_MENU') {
    drawGbaPanel(ctx, 6, 180, UI_WIDTH - 12, 54, PAL.cream, PAL.ink, PAL.goldMid);
    if (engine.save.bag.length === 0) {
      drawPixelText(ctx, 'NO ITEMS IN BAG! PRESS B', 18, 202, PAL.inkMid);
    } else {
      const start = Math.max(0, engine.battleBagCursor - 1);
      for (let i = 0; i < 2; i++) {
        const idx = start + i;
        const slot = engine.save.bag[idx];
        if (!slot) continue;
        const y = 191 + i * 18;
        if (idx === engine.battleBagCursor) drawPixelText(ctx, '>', 16, y, PAL.redMid);
        drawPixelText(ctx, `${ITEMS[slot.itemId].name} x${slot.quantity}`, 25, y, PAL.ink);
      }
      drawPixelText(ctx, 'A:USE  B:BACK', UI_WIDTH - 92, 218, PAL.inkMid);
    }
  } else if (anim.phase === 'PARTY_MENU') {
    drawGbaPanel(ctx, 6, 180, UI_WIDTH - 12, 54, PAL.cream, PAL.ink, PAL.greenMid);
    const start = Math.max(
      0,
      Math.min(Math.max(0, engine.save.party.length - 2), engine.battlePartyCursor)
    );
    for (let i = 0; i < 2; i++) {
      const idx = start + i;
      const mon: MonsterInstance | undefined = engine.save.party[idx];
      if (!mon) continue;
      const y = 191 + i * 18;
      if (idx === engine.battlePartyCursor) drawPixelText(ctx, '>', 16, y, PAL.redMid);
      drawPixelText(
        ctx,
        `${SPECIES[mon.speciesId].name} Lv${mon.level} HP:${mon.currentHp}/${mon.maxHp}`,
        25,
        y,
        mon.currentHp === 0 ? PAL.redMid : PAL.ink
      );
    }
    drawPixelText(
      ctx,
      engine.forcedSwitch ? 'PICK NEXT!' : 'A:SWAP B:BACK',
      UI_WIDTH - 96,
      218,
      PAL.inkMid
    );
  } else {
    drawGbaPanel(ctx, 6, 180, UI_WIDTH - 12, 54, PAL.greenDeep, PAL.ink, PAL.greenMid);
    const lines = wrapPixelText(anim.message, UI_WIDTH - 34).slice(0, 3);
    lines.forEach((l, i) => drawPixelText(ctx, l, 15, 190 + i * 12, PAL.cream, PAL.ink));
  }
}

function renderEvolutionScreen(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const evo = engine.activeEvolution;
  if (!evo) return;
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(0, 0, UI_WIDTH, UI_HEIGHT);

  const pulse = Math.floor(engine.animTime * 12) % 2 === 0;
  ctx.fillStyle = evo.completed ? PAL.greenDeep : pulse ? PAL.magicGlow : PAL.goldLight;
  ctx.fillRect(Math.floor(UI_WIDTH / 2) - 32, 52, 64, 64);

  const showNew = evo.completed || (Math.floor(evo.timer * 10) % 2 === 0 && evo.timer > 1.0);
  drawMonsterSprite(
    ctx,
    showNew ? evo.toSpeciesId : evo.fromSpeciesId,
    Math.floor(UI_WIDTH / 2),
    84,
    2,
    false,
    engine.animTime
  );

  drawGbaPanel(ctx, 20, UI_HEIGHT - 68, UI_WIDTH - 40, 50, PAL.cream, PAL.ink, PAL.greenMid);
  if (evo.completed) {
    drawPixelText(
      ctx,
      `${SPECIES[evo.fromSpeciesId].name} EVOLVED INTO ${SPECIES[evo.toSpeciesId].name}!`,
      30,
      UI_HEIGHT - 54,
      PAL.ink
    );
    drawPixelText(ctx, 'PRESS A TO CONTINUE', 30, UI_HEIGHT - 36, PAL.greenMid);
  } else {
    drawPixelText(
      ctx,
      `WHAT? ${SPECIES[evo.fromSpeciesId].name} IS EVOLVING!`,
      30,
      UI_HEIGHT - 46,
      PAL.ink
    );
  }
}

function renderDebugOverlay(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
  const map = MAPS[engine.save.mapId];
  if (engine.mode === 'OVERWORLD' && engine.debugShowGrid && map) {
    const t = engine.isMoving ? engine.moveProgress : 0;
    const pxWorld = (engine.fromX + (engine.toX - engine.fromX) * t) * 16;
    const pyWorld = (engine.fromY + (engine.toY - engine.fromY) * t) * 16;
    const mapPxW = map.width * 16;
    const mapPxH = map.height * 16;
    let camX = Math.round(pxWorld + 8 - GBA_WIDTH / 2);
    let camY = Math.round(pyWorld + 8 - GBA_HEIGHT / 2);
    camX = mapPxW <= GBA_WIDTH ? Math.round((mapPxW - GBA_WIDTH) / 2) : Math.max(0, Math.min(mapPxW - GBA_WIDTH, camX));
    camY = mapPxH <= GBA_HEIGHT ? Math.round((mapPxH - GBA_HEIGHT) / 2) : Math.max(0, Math.min(mapPxH - GBA_HEIGHT, camY));

    const startCol = Math.max(0, Math.floor(camX / 16));
    const endCol = Math.min(map.width - 1, Math.ceil((camX + GBA_WIDTH) / 16));
    const startRow = Math.max(0, Math.floor(camY / 16));
    const endRow = Math.min(map.height - 1, Math.ceil((camY + GBA_HEIGHT) / 16));

    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const sx = col * 16 - camX;
        const sy = row * 16 - camY;
        const ch = map.tiles[row]?.[col] ?? 'T';
        const tileType = CHAR_TO_TILE[ch] ?? 'GRASS';
        if (SOLID_TILES.has(tileType)) {
          ctx.fillStyle = 'rgba(240, 164, 68, 0.22)';
          ctx.fillRect(sx, sy, 16, 16);
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(sx, sy, 16, 1);
        ctx.fillRect(sx, sy, 1, 16);
      }
    }

    // Highlight warps (cyan)
    for (const warp of map.warps) {
      const sx = warp.x * 16 - camX;
      const sy = warp.y * 16 - camY;
      ctx.fillStyle = PAL.magicGlow;
      ctx.fillRect(sx, sy, 16, 1);
      ctx.fillRect(sx, sy + 15, 16, 1);
      ctx.fillRect(sx, sy, 1, 16);
      ctx.fillRect(sx + 15, sy, 1, 16);
    }

    // Highlight NPCs (lime)
    for (const npc of map.npcs) {
      const sx = npc.x * 16 - camX;
      const sy = npc.y * 16 - camY;
      ctx.fillStyle = PAL.greenHighlight;
      ctx.fillRect(sx + 1, sy + 1, 14, 1);
      ctx.fillRect(sx + 1, sy + 14, 14, 1);
      ctx.fillRect(sx + 1, sy + 1, 1, 14);
      ctx.fillRect(sx + 14, sy + 1, 1, 14);
    }

    // Highlight player's facing target tile (gold)
    const dx = engine.save.dir === 'LEFT' ? -1 : engine.save.dir === 'RIGHT' ? 1 : 0;
    const dy = engine.save.dir === 'UP' ? -1 : engine.save.dir === 'DOWN' ? 1 : 0;
    const fx = (engine.save.x + dx) * 16 - camX;
    const fy = (engine.save.y + dy) * 16 - camY;
    ctx.fillStyle = PAL.goldLight;
    ctx.fillRect(fx, fy, 16, 1);
    ctx.fillRect(fx, fy + 15, 16, 1);
    ctx.fillRect(fx, fy, 1, 16);
    ctx.fillRect(fx + 15, fy, 1, 16);
  }

  // Compact bottom-left coordinate & flag strip
  const flags = `${engine.debugNoclip ? ' NC' : ''}${engine.debugNoEncounters ? ' NE' : ''}`;
  const label = `${engine.save.mapId} (${engine.save.x},${engine.save.y})${flags}`;
  const bw = Math.min(GBA_WIDTH - 8, measurePixelText(label) + 6);
  ctx.fillStyle = 'rgba(18, 19, 24, 0.85)';
  ctx.fillRect(4, GBA_HEIGHT - 12, bw, 9);
  ctx.fillStyle = PAL.goldMid;
  ctx.fillRect(4, GBA_HEIGHT - 12, bw, 1);
  drawPixelText(ctx, label, 7, GBA_HEIGHT - 10, PAL.cream);
}

