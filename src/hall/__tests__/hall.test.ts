import assert from 'node:assert/strict';
import test from 'node:test';
import { HallEngine } from '../core/HallEngine';
import {
  GAUNTLET_ORDER,
  HALL_CLUES,
  HALL_HEIGHT_TILES,
  HALL_ITEMS,
  HALL_PALETTES,
  HALL_SCENARIOS,
  HALL_WIDTH_TILES,
  isOuterHallWall,
} from '../rooms/mansionHallGeometry';
import { HallDirection, HallScenarioId, HallSlotId } from '../types';

const ALL_SLOTS: HallSlotId[] = [
  'door_north',
  'center_piece',
  'west_corner',
  'east_corner',
  'south_wall',
  'floor_grid',
];

function finishDither(engine: HallEngine): void {
  for (let i = 0; i < 12; i++) {
    engine.update(0.05);
  }
}

function stepDir(engine: HallEngine, dir: HallDirection): void {
  engine.setDirectionHeld(dir, true);
  engine.pressButton(dir);
  engine.update(0.02); // begins step
  engine.setDirectionHeld(dir, false);
  for (let i = 0; i < 12 && engine.isMoving; i++) {
    engine.update(0.04);
  }
  assert.equal(engine.isMoving, false, `Expected step ${dir} to finish settling`);
}

function walkToAdjacent(engine: HallEngine, targetX: number, targetY: number): void {
  // BFS path on current room layout to any walkable cardinal neighbor of (targetX, targetY)
  const start = `${engine.playerX},${engine.playerY}`;
  const isGoal = (x: number, y: number) =>
    Math.abs(x - targetX) + Math.abs(y - targetY) === 1;

  if (!isGoal(engine.playerX, engine.playerY)) {
    const queue: Array<[number, number, HallDirection[]]> = [[engine.playerX, engine.playerY, []]];
    const visited = new Set<string>([start]);
    let foundPath: HallDirection[] | null = null;

    const dirs: Array<[HallDirection, number, number]> = [
      ['UP', 0, -1],
      ['DOWN', 0, 1],
      ['LEFT', -1, 0],
      ['RIGHT', 1, 0],
    ];

    while (queue.length > 0) {
      const [cx, cy, path] = queue.shift()!;
      if (isGoal(cx, cy)) {
        foundPath = path;
        break;
      }
      for (const [d, dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        const key = `${nx},${ny}`;
        if (visited.has(key)) continue;
        if (nx < 0 || ny < 0 || nx >= HALL_WIDTH_TILES || ny >= HALL_HEIGHT_TILES) continue;
        if (engine.isTileBlocked(nx, ny)) continue;
        visited.add(key);
        queue.push([nx, ny, [...path, d]]);
      }
    }

    assert.ok(foundPath, `No path from (${engine.playerX},${engine.playerY}) to adjacent (${targetX},${targetY})`);
    for (const d of foundPath) {
      stepDir(engine, d);
    }
  }

  // Face target tile
  if (engine.playerX < targetX) engine.playerDir = 'RIGHT';
  else if (engine.playerX > targetX) engine.playerDir = 'LEFT';
  else if (engine.playerY < targetY) engine.playerDir = 'DOWN';
  else if (engine.playerY > targetY) engine.playerDir = 'UP';
}

function walkOnto(
  engine: HallEngine,
  targetX: number,
  targetY: number,
  avoidTiles: Array<[number, number]> = []
): void {
  const start = `${engine.playerX},${engine.playerY}`;
  if (engine.playerX === targetX && engine.playerY === targetY) return;

  const queue: Array<[number, number, HallDirection[]]> = [[engine.playerX, engine.playerY, []]];
  const visited = new Set<string>([start]);
  let foundPath: HallDirection[] | null = null;

  const dirs: Array<[HallDirection, number, number]> = [
    ['UP', 0, -1],
    ['DOWN', 0, 1],
    ['LEFT', -1, 0],
    ['RIGHT', 1, 0],
  ];

  while (queue.length > 0) {
    const [cx, cy, path] = queue.shift()!;
    if (cx === targetX && cy === targetY) {
      foundPath = path;
      break;
    }
    for (const [d, dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (nx < 0 || ny < 0 || nx >= HALL_WIDTH_TILES || ny >= HALL_HEIGHT_TILES) continue;
      if (engine.isTileBlocked(nx, ny)) continue;
      if (
        !(nx === targetX && ny === targetY) &&
        avoidTiles.some(([ax, ay]) => ax === nx && ay === ny)
      ) {
        continue;
      }
      visited.add(key);
      queue.push([nx, ny, [...path, d]]);
    }
  }

  assert.ok(foundPath, `No walkable path from (${engine.playerX},${engine.playerY}) onto (${targetX},${targetY})`);
  for (const d of foundPath) {
    stepDir(engine, d);
  }
}

function inspectFacingTier2(engine: HallEngine): void {
  engine.pressButton('A'); // open tier 1
  assert.equal(engine.mode, 'INSPECT');
  engine.pressButton('A'); // advance to tier 2 (may transition directly to MINIGAME or PLAY)
}

function closeInspectIfOpen(engine: HallEngine): void {
  if (engine.mode === 'INSPECT') {
    engine.pressButton('A');
    assert.equal(engine.mode, 'PLAY');
  }
}

function solveActiveTimingBar(engine: HallEngine): void {
  assert.equal(engine.mode, 'MINIGAME');
  assert.equal(engine.activeMinigame?.kind, 'timing_bar');
  let safety = 0;
  while (engine.mode === 'MINIGAME' && safety < 2000) {
    safety++;
    engine.update(0.016);
    const mg = engine.activeMinigame;
    if (mg && mg.kind === 'timing_bar') {
      if (Math.abs(mg.cursor - mg.targetCenter) <= mg.config.zone_width * 0.35) {
        engine.pressButton('A');
      }
    }
  }
  assert.equal(engine.mode, 'PLAY', 'Timing bar minigame did not solve within expected ticks');
}

function solveActiveRingDial(engine: HallEngine, targetDigits: string[]): void {
  assert.equal(engine.mode, 'MINIGAME');
  assert.equal(engine.activeMinigame?.kind, 'ring_dial');
  const mg = engine.activeMinigame!;
  if (mg.kind !== 'ring_dial') return;

  for (let d = 0; d < targetDigits.length; d++) {
    while (mg.focusedDial !== d) {
      engine.pressButton('RIGHT');
    }
    const opts = mg.config.dials[d];
    const desiredIdx = opts.indexOf(targetDigits[d]);
    assert.ok(desiredIdx >= 0, `Target value ${targetDigits[d]} missing in dial ${d}`);
    while (mg.dialIndices[d] !== desiredIdx) {
      engine.pressButton('UP');
    }
  }
  engine.pressButton('A');
  assert.equal(engine.mode, 'PLAY', 'Ring dial solution was rejected');
}

function solveHorrorSlice(engine: HallEngine): void {
  // Check initial 'before' clue state on grandfather clock
  const clockEnt = HALL_SCENARIOS.hall_horror.entities.find((e) => e.entity_id === 'horror_grandfather_clock')!;
  assert.equal(engine.resolveCluePhase(clockEnt), 'before');

  // 1. Inspect tape recorder at center_piece (7,4)
  walkToAdjacent(engine, 7, 4);
  inspectFacingTier2(engine);
  closeInspectIfOpen(engine);
  assert.equal(engine.getLayerFlag('horror_tape_heard'), true);

  // 2. Inspect curio cabinet at west_corner (2,2) -> get Fireplace Tongs
  walkToAdjacent(engine, 2, 2);
  inspectFacingTier2(engine);
  closeInspectIfOpen(engine);
  assert.equal(engine.hasItem('item_fireplace_tongs'), true);

  // 3. Hearth at east_corner (12,2) -> timing_bar -> Brass Key
  walkToAdjacent(engine, 12, 2);
  inspectFacingTier2(engine);
  solveActiveTimingBar(engine);
  assert.equal(engine.hasItem('item_brass_key'), true);
  assert.equal(engine.resolveCluePhase(clockEnt), 'after');

  // 4. Grandfather clock at south_wall (7,8) -> ring_dial (04:45) -> Lion Medallion
  walkToAdjacent(engine, 7, 8);
  inspectFacingTier2(engine);
  solveActiveRingDial(engine, ['04', '45']);
  assert.equal(engine.hasItem('item_lion_medallion'), true);
  assert.equal(engine.resolveCluePhase(clockEnt), 'resolved');
  assert.equal(engine.isNorthDoorOpen(), true);

  // 5. Exit north door (7,0)
  walkOnto(engine, 7, 0);
}

function solveEscapeSlice(engine: HallEngine): void {
  // 1. Crest painting at west_corner (2,2)
  walkToAdjacent(engine, 2, 2);
  inspectFacingTier2(engine);
  closeInspectIfOpen(engine);
  assert.equal(engine.getLayerFlag('escape_painting_read'), true);

  // 2. UV cabinet at east_corner (12,2) -> UV Flashlight
  walkToAdjacent(engine, 12, 2);
  inspectFacingTier2(engine);
  closeInspectIfOpen(engine);
  assert.equal(engine.hasItem('item_uv_flashlight'), true);

  // 3. Phosphor south wall (7,8) -> UV scan
  walkToAdjacent(engine, 7, 8);
  inspectFacingTier2(engine);
  closeInspectIfOpen(engine);
  assert.equal(engine.getLayerFlag('escape_uv_wall_read'), true);

  // 4. Terminal Stage 1 (4-7-2) & Stage 2 (timing_bar)
  walkToAdjacent(engine, 7, 4);
  inspectFacingTier2(engine);
  solveActiveRingDial(engine, ['4', '7', '2']);
  assert.equal(engine.getLayerFlag('escape_code_verified'), true);

  inspectFacingTier2(engine);
  solveActiveTimingBar(engine);
  assert.equal(engine.getLayerFlag('escape_terminal_powered'), true);
  assert.equal(engine.isNorthDoorOpen(), true);

  // 5. Exit blast door (7,0)
  walkOnto(engine, 7, 0);
}

function pushStatue(
  engine: HallEngine,
  standX: number,
  standY: number,
  dir: HallDirection
): void {
  walkOnto(engine, standX, standY);
  engine.setDirectionHeld(dir, true);
  engine.pressButton(dir);
  engine.update(0.02);
  engine.setDirectionHeld(dir, false);
  for (let i = 0; i < 20 && engine.state.roomEphemeral.slideQueue.length > 0; i++) {
    engine.update(0.1);
  }
}

function solveZeldaSlice(engine: HallEngine): void {
  // Optional bonus chest at south_wall (7,8) -> R-B-R -> Crystal Shard relic
  walkToAdjacent(engine, 7, 8);
  inspectFacingTier2(engine);
  solveActiveRingDial(engine, ['R', 'B', 'R']);
  assert.equal(engine.getLayerFlag('zelda_bonus_opened'), true);
  assert.equal(engine.hasItem('item_crystal_shard'), true);

  // Toggle crystal at (7,4) red -> blue so [4,3] opens & [9,3] blocks
  walkToAdjacent(engine, 7, 4);
  engine.pressButton('A');
  assert.equal(engine.getLayerFlag('crystal_state'), 'blue');

  // Push statue tile-by-tile on dry floor from [3,3] -> [8,3] (halted before blue [9,3])
  for (let x = 2; x <= 6; x++) {
    pushStatue(engine, x, 3, 'RIGHT');
  }
  assert.deepEqual(engine.state.roomEphemeral.statuePos, [8, 3]);

  // Toggle crystal blue -> red so [9,3] opens
  walkToAdjacent(engine, 7, 4);
  engine.pressButton('A');
  assert.equal(engine.getLayerFlag('crystal_state'), 'red');

  // Push statue from [7,3] RIGHT across ice lane -> bumper [13,3] stops statue at [12,3]
  pushStatue(engine, 7, 3, 'RIGHT');
  assert.deepEqual(engine.state.roomEphemeral.statuePos, [12, 3]);

  // Push statue DOWN from [12,2] onto [12,4] (blocked by red [12,5])
  pushStatue(engine, 12, 2, 'DOWN');
  assert.deepEqual(engine.state.roomEphemeral.statuePos, [12, 4]);

  // Toggle crystal red -> blue so [12,5] opens
  walkToAdjacent(engine, 7, 4);
  engine.pressButton('A');
  assert.equal(engine.getLayerFlag('crystal_state'), 'blue');

  // Push statue DOWN onto pressure plate [12,6]
  pushStatue(engine, 12, 3, 'DOWN');
  assert.deepEqual(engine.state.roomEphemeral.statuePos, [12, 6]);
  assert.equal(engine.getLayerFlag('zelda_plate_pressed'), true);
  assert.equal(engine.isNorthDoorOpen(), true);

  // Exit north gate (7,0)
  walkOnto(engine, 7, 0);
}

function solveStealthSlice(engine: HallEngine): void {
  const quietTilesOnly: Array<[number, number]> = [
    [5, 3], [6, 3], [7, 3], [8, 3], [9, 3],
    [5, 5], [6, 5], [7, 5], [8, 5], [9, 5],
    [5, 6], [6, 6], [7, 6], [8, 6], [9, 6],
  ];

  // Approach bell stand cleanly along quiet west perimeter and grab Service Bell
  walkOnto(engine, 1, 7, quietTilesOnly);
  walkOnto(engine, 2, 3, quietTilesOnly);
  engine.playerDir = 'UP';
  inspectFacingTier2(engine);
  closeInspectIfOpen(engine);
  assert.equal(engine.hasItem('item_service_bell'), true);

  // Ring bell to draw guard back to [2,3], then immediately flank south-east to [8,8]
  engine.pressButton('ROTATE');
  walkOnto(engine, 1, 8, quietTilesOnly);
  walkOnto(engine, 6, 8, quietTilesOnly);
  engine.playerDir = 'RIGHT';
  inspectFacingTier2(engine);
  solveActiveTimingBar(engine);
  assert.equal(engine.getLayerFlag('stealth_breaker_thrown'), true);
  assert.equal(engine.isNorthDoorOpen(), true);

  // Dash around south-east to East Curtain Nook (12,2) for safe concealment
  walkOnto(engine, 6, 7, quietTilesOnly);
  walkOnto(engine, 12, 8, quietTilesOnly);
  walkOnto(engine, 12, 2, quietTilesOnly);
  assert.equal(engine.state.roomEphemeral.hiddenInNook, true);
  for (let i = 0; i < 12; i++) engine.update(0.2);
  assert.equal(engine.getLayerFlag('stealth_no_alert_bonus'), true);

  // Slip along top quiet wall to unlocked maglock door (7,0)
  walkOnto(engine, 12, 1, quietTilesOnly);
  walkOnto(engine, 7, 0, quietTilesOnly);
  assert.equal(engine.hasItem('item_watchman_emblem'), true);
}

function solvePatternSlice(engine: HallEngine): void {
  const hazardPlates: Array<[number, number]> = [
    [7, 2],
    [10, 4],
    [7, 6],
    [4, 4],
    [12, 2],
  ];

  // Step North (7,2), East (10,4), West (4,4) for Stage 1
  walkOnto(engine, 7, 2, hazardPlates);
  walkOnto(engine, 10, 4, hazardPlates);
  walkOnto(engine, 4, 4, hazardPlates);
  assert.equal(engine.getLayerFlag('pattern_stage'), 2);

  // Step North (7,2), East (10,4), South (7,6), West (4,4) for Stage 2
  walkOnto(engine, 7, 2, hazardPlates);
  walkOnto(engine, 10, 4, hazardPlates);
  walkOnto(engine, 7, 6, hazardPlates);
  walkOnto(engine, 4, 4, hazardPlates);

  assert.equal(engine.getLayerFlag('pattern_seal_broken'), true);
  assert.equal(engine.getLayerFlag('pattern_clean_bonus'), true);
  assert.equal(engine.hasItem('item_tuning_crest'), true);
  assert.equal(engine.isNorthDoorOpen(), true);

  walkOnto(engine, 7, 0, hazardPlates);
}

function solveEchoShiftSlice(engine: HallEngine): void {
  assert.equal(engine.getLayerFlag('active_sub_layer'), 'day');

  // Toggle day -> horror_echo via SHRINK (C)
  engine.pressButton('SHRINK');
  finishDither(engine);
  assert.equal(engine.getLayerFlag('active_sub_layer'), 'horror_echo');
  assert.equal(engine.isTileBlocked(engine.playerX, engine.playerY), false);

  // Verify east_corner collapsed ash rubble (12,2) is walkable in horror_echo
  assert.equal(engine.isTileBlocked(12, 2), false);

  // Inspect Night Split Portrait at west_corner (2,2) -> loot Winding Key (03:00)
  walkToAdjacent(engine, 2, 2);
  inspectFacingTier2(engine);
  closeInspectIfOpen(engine);
  assert.equal(engine.hasItem('item_winding_key'), true);

  // Shift back to sunlit day layer via ROTATE
  engine.pressButton('ROTATE');
  finishDither(engine);
  assert.equal(engine.getLayerFlag('active_sub_layer'), 'day');
  // In day layer stacked crates at (12,2) are solid again
  assert.equal(engine.isTileBlocked(12, 2), true);

  // Wind South Noon Clock (7,8) to 03:00
  walkToAdjacent(engine, 7, 8);
  inspectFacingTier2(engine);
  solveActiveRingDial(engine, ['03', '00']);
  assert.equal(engine.getLayerFlag('echo_clock_wound'), true);
  assert.equal(engine.isNorthDoorOpen(), true);

  // Exit north dual door (7,0)
  walkOnto(engine, 7, 0);
}

test('Resources JSON validation: 6 slots, valid items, palettes, clues, and room bounds', () => {
  for (const scenarioId of GAUNTLET_ORDER) {
    const def = HALL_SCENARIOS[scenarioId];
    assert.ok(def, `Missing scenario ${scenarioId}`);
    assert.equal(def.base_layout, 'mansion_hall');
    assert.ok(HALL_PALETTES[def.palette], `Missing palette ${def.palette}`);

    const slots = new Set(def.entities.map((e) => e.slot_id));
    for (const reqSlot of ALL_SLOTS) {
      assert.ok(slots.has(reqSlot), `${scenarioId} missing slot ${reqSlot}`);
    }

    for (const ent of def.entities) {
      assert.ok(
        ent.x >= 0 && ent.x < HALL_WIDTH_TILES && ent.y >= 0 && ent.y < HALL_HEIGHT_TILES,
        `${scenarioId}/${ent.entity_id} out of 15x10 bounds`
      );
      if (ent.slot_id !== 'door_north') {
        assert.equal(
          isOuterHallWall(ent.x, ent.y),
          false,
          `${scenarioId}/${ent.entity_id} overlaps outer wall`
        );
      }
      if (typeof ent.params.clue_id === 'string') {
        const clue = HALL_CLUES[ent.params.clue_id];
        assert.ok(clue, `${scenarioId} missing clue ${ent.params.clue_id}`);
        assert.ok(clue.tier1 && clue.before && clue.after && clue.resolved);
      }
      if (typeof ent.params.grants_item === 'string') {
        assert.ok(HALL_ITEMS[ent.params.grants_item], `Missing item ${ent.params.grants_item}`);
      }
    }
  }
});

test('EventBus enforces global vs room-local cleanup and GameState persists cleanly', () => {
  const engine = new HallEngine();
  let globalHits = 0;
  let localHits = 0;

  engine.bus.onGlobal('flag_changed', () => {
    globalHits++;
  });
  engine.startScenario('hall_horror', 'sandbox', true);
  engine.bus.onLocal('inspect_opened', () => {
    localHits++;
  });

  engine.bus.emitLocal('inspect_opened', {});
  assert.equal(localHits, 1);

  // Switching scenario clears room-local listeners while retaining global listeners
  engine.startScenario('hall_escape', 'sandbox', true);
  engine.bus.emitLocal('inspect_opened', {});
  assert.equal(localHits, 1, 'Room-local listener must be wiped on scenario switch');

  engine.setLayerFlag('escape_painting_read', true);
  assert.ok(globalHits >= 1, 'Global listener must persist across room switches');
});

test('Sandbox Slice 1: Horror Mansion (The Last Recording) solves cleanly', () => {
  const engine = new HallEngine();
  engine.startScenario('hall_horror', 'sandbox', true);
  solveHorrorSlice(engine);
  assert.equal(engine.mode, 'VICTORY_CARD');
  assert.equal(engine.getLayerFlag('hall_horror_escaped'), true);
});

test('Sandbox Slice 2: Escape Room (Lockdown Protocol) solves cleanly', () => {
  const engine = new HallEngine();
  engine.startScenario('hall_escape', 'sandbox', true);
  solveEscapeSlice(engine);
  assert.equal(engine.mode, 'VICTORY_CARD');
  assert.equal(engine.getLayerFlag('hall_escape_unlocked'), true);
});

test('Sandbox Slice 3: Retro Puzzle (Plates & Crystals) including bonus chest & recall', () => {
  const engine = new HallEngine();
  engine.startScenario('hall_zelda', 'sandbox', true);

  // Test recall reset from [2,2] after moving statue once
  walkToAdjacent(engine, 7, 4);
  engine.pressButton('A'); // blue
  pushStatue(engine, 2, 3, 'RIGHT');
  assert.deepEqual(engine.state.roomEphemeral.statuePos, [4, 3]);
  walkOnto(engine, 2, 3);
  engine.playerDir = 'UP'; // facing recall plinth [2,2]
  engine.pressButton('A');
  assert.deepEqual(engine.state.roomEphemeral.statuePos, [3, 3]);
  // Toggle crystal back to red before standard run
  walkToAdjacent(engine, 7, 4);
  engine.pressButton('A');

  solveZeldaSlice(engine);
  assert.equal(engine.mode, 'VICTORY_CARD');
  assert.equal(engine.getLayerFlag('hall_zelda_cleared'), true);
});

test('Sandbox Slice 4: Stealth (Night Patrol) clean run + capture soft-reset', () => {
  // Capture check resets player to [7,5] and revokes clean-run emblem
  const engineCapture = new HallEngine();
  engineCapture.startScenario('hall_stealth', 'sandbox', true);
  engineCapture.state.roomEphemeral.guardPos = [6, 3];
  engineCapture.state.roomEphemeral.guardDir = 'DOWN';
  engineCapture.playerX = 6;
  engineCapture.playerY = 6;
  // Wait long enough past 0.45s grace for capture without moving guard away
  engineCapture.state.roomEphemeral.guardPauseTimer = 5;
  engineCapture.update(0.5);
  assert.equal(engineCapture.playerX, 7);
  assert.equal(engineCapture.playerY, 5);
  assert.equal(engineCapture.getLayerFlag('stealth_no_alert_bonus'), false);

  // Full clean stealth clear
  const engine = new HallEngine();
  engine.startScenario('hall_stealth', 'sandbox', true);
  solveStealthSlice(engine);
  assert.equal(engine.mode, 'VICTORY_CARD');
  assert.equal(engine.getLayerFlag('hall_stealth_escaped'), true);
});

test('Sandbox Slice 5: Pattern Room (Rhythm & Seal) reset crystal & 2-stage clear', () => {
  const engine = new HallEngine();
  engine.startScenario('hall_pattern', 'sandbox', true);

  // Step 1 correct plate then hit Reset Crystal [12,2] -> buffer cleared without penalty
  const hazardPlates: Array<[number, number]> = [
    [7, 2],
    [10, 4],
    [7, 6],
    [4, 4],
    [12, 2],
  ];
  walkOnto(engine, 7, 2, hazardPlates);
  walkOnto(engine, 12, 2, hazardPlates);
  assert.deepEqual(engine.state.roomEphemeral.patternBuffer, []);
  assert.equal(engine.getLayerFlag('pattern_mistakes'), 0);

  solvePatternSlice(engine);
  assert.equal(engine.mode, 'VICTORY_CARD');
  assert.equal(engine.getLayerFlag('hall_pattern_escaped'), true);
});

test('Sandbox Slice 6: Mirror Shift (Echo Layer) swap, collision safety & clock solve', () => {
  const engine = new HallEngine();
  engine.startScenario('hall_echo_shift', 'sandbox', true);
  solveEchoShiftSlice(engine);
  assert.equal(engine.mode, 'VICTORY_CARD');
  assert.equal(engine.getLayerFlag('hall_echo_escaped'), true);
});

test('Gauntlet Mode chains all 6 Mansion Hall slices sequentially from HUB to VICTORY_CARD', () => {
  const engine = new HallEngine();
  assert.equal(engine.mode, 'HUB');

  // Cursor 0 is Gauntlet
  engine.pressButton('A');
  finishDither(engine);
  assert.equal(engine.mode, 'PLAY');
  assert.equal(engine.state.global.runMode, 'gauntlet');
  assert.equal(engine.state.global.activeScenario, 'hall_horror');

  const solvers: Array<(e: HallEngine) => void> = [
    solveHorrorSlice,
    solveEscapeSlice,
    solveZeldaSlice,
    solveStealthSlice,
    solvePatternSlice,
    solveEchoShiftSlice,
  ];

  solvers.forEach((solve, idx) => {
    const expectedId: HallScenarioId = GAUNTLET_ORDER[idx];
    assert.equal(engine.state.global.activeScenario, expectedId);
    solve(engine);
    if (idx < solvers.length - 1) {
      finishDither(engine);
      assert.equal(engine.mode, 'PLAY');
      assert.equal(engine.state.global.activeScenario, GAUNTLET_ORDER[idx + 1]);
    } else {
      assert.equal(engine.mode, 'VICTORY_CARD');
    }
  });

  assert.equal(engine.state.global.clearedSlices.length, 6);
  assert.equal(engine.state.global.relics.length, 3);
});
