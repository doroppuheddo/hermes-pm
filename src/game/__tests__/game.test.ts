import test from 'node:test';
import assert from 'node:assert/strict';
import {
  awardExpAndCheckLevel,
  calculateCatchAttempt,
  calculateDamage,
  createStatStages,
  evolveMonster,
} from '../battle/battleEngine';
import { GameEngine } from '../core/gameEngine';
import { createInitialSaveData, loadSavedGame, saveGameData } from '../core/storage';
import { ITEMS } from '../data/items';
import { CHAR_TO_TILE, MAPS, SOLID_TILES } from '../data/maps';
import { getTypeEffectiveness, MOVES } from '../data/moves';
import { getPropDir, getPropFootprint, PROP_SPECS } from '../data/props';
import { createMonster, SPECIES } from '../data/species';
import { Direction, MapPropInstance } from '../types';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function advanceEngineSeconds(engine: GameEngine, totalSeconds: number, step = 1 / 60): void {
  const steps = Math.ceil(totalSeconds / step);
  for (let i = 0; i < steps; i++) {
    engine.update(step);
  }
}

function walkTo(engine: GameEngine, dir: Direction, tiles: number): void {
  for (let i = 0; i < tiles; i++) {
    engine.setDirectionHeld(dir, true);
    engine.update(1 / 60);
    engine.setDirectionHeld(dir, false);
    advanceEngineSeconds(engine, 0.35);
    if (engine.transitionDir !== 'NONE') {
      advanceEngineSeconds(engine, 0.6);
    }
  }
}

test('Pear Roads are an optional round trip from a fresh Timberbrook save', () => {
  installMemoryLocalStorage();
  const engine = new GameEngine();
  engine.mode = 'OVERWORLD';
  walkTo(engine, 'LEFT', 5);
  assert.equal(engine.save.mapId, 'crossroads');
  walkTo(engine, 'DOWN', 1);
  assert.deepEqual([engine.save.mapId, engine.save.x, engine.save.y], ['ashenvale', 1, 8]);
  assert.equal(engine.save.party.length, 0);
});

test('Crossroads artisans offer optional local conversations at their workplaces', () => {
  installMemoryLocalStorage();
  for (const [name, tool] of [['Rowan', 'lens'], ['Ione', 'shuttle'], ['Pip', 'paddle']]) {
    const npc = MAPS.crossroads.npcs.find(n => n.name === name);
    assert.ok(npc, name);
    const game = new GameEngine();
    game.mode = 'OVERWORLD';
    Object.assign(game.save, { mapId: 'crossroads', x: npc.x, y: npc.y + 1, dir: 'UP' });
    game.pressButton('A');
    assert.equal(game.mode, 'DIALOGUE');
    assert.match(game.dialogueQueue.join(' '), new RegExp(tool, 'i'));
    while (game.mode as string === 'DIALOGUE') game.pressButton('A');
    assert.equal(game.mode, 'OVERWORLD');
  }
});

test('Pear Roads district keeps all four compass bearings on the walk out and back', () => {
  installMemoryLocalStorage();
  const routes = [
    ['UP', 'DOWN', 11, 1, 'Pear Terraces'], ['RIGHT', 'LEFT', 21, 8, 'Reed Bridge'],
    ['DOWN', 'UP', 11, 15, 'Clay End'], ['LEFT', 'RIGHT', 1, 8, 'Coppice Yard'],
  ] as const;
  for (const [out, back, x, y, landmark] of routes) {
    const engine = new GameEngine();
    engine.mode = 'OVERWORLD';
    Object.assign(engine.save, { mapId: 'crossroads', x, y });
    walkTo(engine, out, 1);
    assert.equal(engine.save.mapId, 'district');
    assert.equal(engine.save.dir, out);
    saveGameData(engine.save);
    assert.equal(loadSavedGame()?.mapId, 'district');
    const sign = MAPS.district.npcs.find(n => n.name === landmark);
    assert.ok(sign, `${landmark} should be marked`);
    const distance = () => Math.abs(engine.save.x - sign.x) + Math.abs(engine.save.y - sign.y);
    const steps = distance() - 1;
    assert.ok(steps > 0);
    walkTo(engine, out, steps);
    assert.equal(distance(), 1);
    engine.pressButton('A');
    assert.match(engine.dialogueQueue.join(' '), new RegExp(landmark, 'i'));
    while (engine.mode as string === 'DIALOGUE') engine.pressButton('A');
    walkTo(engine, back, steps + 1);
    assert.deepEqual([engine.save.mapId, engine.save.x, engine.save.y], ['crossroads', x, y]);
  }
});

test('map definitions have consistent dimensions, valid tiles, valid warps, and valid entities', () => {
  for (const map of Object.values(MAPS)) {
    assert.equal(map.tiles.length, map.height, `${map.id} height mismatch`);
    for (let r = 0; r < map.height; r++) {
      assert.equal(map.tiles[r].length, map.width, `${map.id} row ${r} width mismatch`);
      for (let c = 0; c < map.width; c++) {
        const ch = map.tiles[r][c];
        assert.ok(CHAR_TO_TILE[ch], `${map.id} invalid tile char '${ch}' at (${c},${r})`);
      }
    }

    for (const warp of map.warps) {
      assert.ok(warp.x >= 0 && warp.x < map.width, `${map.id} warp x out of bounds`);
      assert.ok(warp.y >= 0 && warp.y < map.height, `${map.id} warp y out of bounds`);
      const target = MAPS[warp.targetMapId];
      assert.ok(target, `${map.id} warp targets unknown map ${warp.targetMapId}`);
      assert.ok(warp.targetX >= 0 && warp.targetX < target.width, `${map.id} targetX out of bounds`);
      assert.ok(warp.targetY >= 0 && warp.targetY < target.height, `${map.id} targetY out of bounds`);
      const targetTile = CHAR_TO_TILE[target.tiles[warp.targetY][warp.targetX]];
      assert.ok(!SOLID_TILES.has(targetTile), `${map.id} warps into solid tile ${targetTile} on ${target.id}`);
    }

    for (const npc of map.npcs) {
      assert.ok(npc.x >= 0 && npc.x < map.width, `${map.id} npc ${npc.id} x out of bounds`);
      assert.ok(npc.y >= 0 && npc.y < map.height, `${map.id} npc ${npc.id} y out of bounds`);
      if (npc.itemPickup) {
        assert.ok(ITEMS[npc.itemPickup.itemId], `unknown itemPickup ${npc.itemPickup.itemId}`);
      }
      if (npc.critter) {
        assert.ok(SPECIES[npc.critter.speciesId], `unknown critter species ${npc.critter.speciesId}`);
      }
      if (npc.trainer) {
        for (const p of npc.trainer.party) {
          assert.ok(SPECIES[p.speciesId], `unknown trainer species ${p.speciesId}`);
        }
      }
    }

    for (const prop of map.props ?? []) {
      const dir = getPropDir(prop);
      const { widthTiles, heightTiles } = getPropFootprint(prop.kind, dir);
      assert.ok(prop.x >= 0 && prop.x + widthTiles <= map.width, `${map.id} prop ${prop.id} x out of bounds`);
      assert.ok(prop.y >= 0 && prop.y + heightTiles <= map.height, `${map.id} prop ${prop.id} y out of bounds`);
      if (prop.itemReward) {
        assert.ok(ITEMS[prop.itemReward.itemId], `unknown prop itemReward ${prop.itemReward.itemId}`);
      }
    }

    for (const enc of map.encounters) {
      assert.ok(SPECIES[enc.speciesId], `${map.id} unknown encounter species ${enc.speciesId}`);
      assert.ok(enc.minLevel <= enc.maxLevel, `${map.id} invalid level range for ${enc.speciesId}`);
    }
  }

  for (const sp of Object.values(SPECIES)) {
    for (const entry of sp.learnset) {
      assert.ok(MOVES[entry.moveId], `species ${sp.id} references unknown move ${entry.moveId}`);
    }
    if (sp.evolvesTo) {
      assert.ok(SPECIES[sp.evolvesTo.speciesId], `species ${sp.id} evolves into unknown ${sp.evolvesTo.speciesId}`);
    }
  }
});

test('global world and Crestwood Manor progression are 100% reachable with zero softlocks', () => {
  type StateKey = string;
  const visited = new Set<StateKey>();
  const queue: Array<{ mapId: string; x: number; y: number }> = [{ mapId: 'ashenvale', x: 5, y: 8 }];
  const reachedMaps = new Set<string>(['ashenvale']);
  const reachedNpcs = new Set<string>();
  const reachedProps = new Set<string>();

  const propTilesFor = (mapId: string) => {
    const map = MAPS[mapId];
    const occupied = new Map<string, MapPropInstance>();
    for (const p of map.props ?? []) {
      const fp = getPropFootprint(p.kind, getPropDir(p));
      for (let dy = 0; dy < fp.heightTiles; dy++) {
        for (let dx = 0; dx < fp.widthTiles; dx++) {
          occupied.set(`${p.x + dx},${p.y + dy}`, p);
        }
      }
    }
    return occupied;
  };

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const key = `${cur.mapId}:${cur.x},${cur.y}`;
    if (visited.has(key)) continue;
    visited.add(key);

    const map = MAPS[cur.mapId];
    const propTiles = propTilesFor(cur.mapId);

    // Adjacent interaction reach check
    for (const [dx, dy] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ]) {
      const ax = cur.x + dx;
      const ay = cur.y + dy;
      const npc = map.npcs.find((n) => n.x === ax && n.y === ay);
      if (npc) reachedNpcs.add(`${map.id}:${npc.id}`);
      const prop = propTiles.get(`${ax},${ay}`);
      if (prop) reachedProps.add(`${map.id}:${prop.id}`);
    }

    // Shrink stumps open thumb-size maps
    const curTile = CHAR_TO_TILE[map.tiles[cur.y][cur.x]];
    if (curTile === 'SHRINK_STUMP') {
      const giantMap = cur.mapId === 'cinderbrook' ? 'puddle_lake' : 'giant_meadow';
      const gx = giantMap === 'puddle_lake' ? 12 : 11;
      const gy = giantMap === 'puddle_lake' ? 5 : 15;
      reachedMaps.add(giantMap);
      queue.push({ mapId: giantMap, x: gx, y: gy });
    }

    // Warps
    for (const w of map.warps) {
      if (w.x === cur.x && w.y === cur.y) {
        reachedMaps.add(w.targetMapId);
        queue.push({ mapId: w.targetMapId, x: w.targetX, y: w.targetY });
      }
    }

    // Cardinal movement + unlocked doors + cut thorn bushes + south ledges
    for (const [dx, dy] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
      const tile = CHAR_TO_TILE[map.tiles[ny][nx]];
      if (tile === 'LEDGE_DOWN' && dy === 1) {
        const ly = ny + 1;
        if (ly < map.height) {
          const lTile = CHAR_TO_TILE[map.tiles[ly][nx]];
          if (!SOLID_TILES.has(lTile)) {
            queue.push({ mapId: cur.mapId, x: nx, y: ly });
          }
        }
        continue;
      }
      if (SOLID_TILES.has(tile)) continue;
      const npcAt = map.npcs.find((n) => n.x === nx && n.y === ny);
      // Locked doors become passable once unlocked; regular NPCs remain solid
      if (npcAt && !npcAt.lockedDoor && !npcAt.itemPickup) continue;
      const propAt = propTiles.get(`${nx},${ny}`);
      // Thorn bushes are cuttable once scissors are obtained
      if (propAt && PROP_SPECS[propAt.kind].solid && propAt.kind !== 'THORN_BUSH' && !propAt.pickupTool) {
        continue;
      }
      queue.push({ mapId: cur.mapId, x: nx, y: ny });
    }
  }

  for (const mapId of Object.keys(MAPS)) {
    assert.ok(reachedMaps.has(mapId), `Map ${mapId} is not reachable from start!`);
  }

  for (const map of Object.values(MAPS)) {
    for (const npc of map.npcs) {
      if (npc.id === 'city_pond_crestfin') continue; // intentional swimmer inside water pond
      assert.ok(
        reachedNpcs.has(`${map.id}:${npc.id}`),
        `NPC ${map.id}:${npc.id} at (${npc.x},${npc.y}) is unreachable!`
      );
    }
    for (const prop of map.props ?? []) {
      assert.ok(
        reachedProps.has(`${map.id}:${prop.id}`),
        `Prop ${map.id}:${prop.id} at (${prop.x},${prop.y}) is unreachable!`
      );
    }
  }
});

test('prop footprint rotation, collision blocking, and non-mutating NPC rotation work cleanly', () => {
  installMemoryLocalStorage();
  const engine = new GameEngine();
  engine.save = createInitialSaveData();
  engine.mode = 'OVERWORLD';

  // Mint car starts at x:17, y:12 in ashenvale facing LEFT (3x2 footprint)
  assert.deepEqual(getPropFootprint('CAR_MINT', 'LEFT'), { widthTiles: 3, heightTiles: 2 });
  assert.deepEqual(getPropFootprint('CAR_MINT', 'UP'), { widthTiles: 2, heightTiles: 3 });

  // Place player facing the car from (17, 11) DOWN -> rotates car LEFT -> UP (clear space below)
  engine.save.mapId = 'ashenvale';
  engine.save.x = 17;
  engine.save.y = 11;
  engine.save.dir = 'DOWN';
  engine.pressButton('ROTATE');
  assert.equal(engine.save.propDirs?.ashen_car_mint, 'UP');

  // Rotating again UP -> RIGHT restores 3x2 width
  engine.pressButton('ROTATE');
  assert.equal(engine.save.propDirs?.ashen_car_mint, 'RIGHT');

  // Rotate NPC Rowan (prof_cedar) in prof_lab and confirm MAPS template NPC dir is NOT mutated
  const originalRowanDir = MAPS.prof_lab.npcs.find((n) => n.id === 'prof_cedar')!.dir;
  engine.save.mapId = 'prof_lab';
  engine.save.x = 6;
  engine.save.y = 4;
  engine.save.dir = 'UP';
  engine.pressButton('ROTATE');
  assert.notEqual(engine.save.npcDirs?.prof_cedar, undefined);
  assert.equal(MAPS.prof_lab.npcs.find((n) => n.id === 'prof_cedar')!.dir, originalRowanDir);
});

test('mushroom_inside exit destination persists across save and reload', () => {
  installMemoryLocalStorage();
  const engine = new GameEngine();
  engine.save = createInitialSaveData();
  engine.save.mapId = 'puddle_lake';
  engine.save.isTiny = true;
  engine.save.x = 6;
  engine.save.y = 5;
  engine.mode = 'OVERWORLD';

  // Step UP onto mushroom_inside warp at (6, 4) in puddle_lake
  walkTo(engine, 'UP', 1);
  assert.equal(engine.save.mapId, 'mushroom_inside');
  saveGameData(engine.save);

  // Load saved game into a fresh engine instance (simulating page refresh)
  const restored = loadSavedGame();
  assert.ok(restored);
  const reloadedEngine = new GameEngine();
  reloadedEngine.save = restored;
  reloadedEngine.mode = 'OVERWORLD';

  // Step DOWN onto mushroom_inside exit carpet at (5, 9)
  reloadedEngine.save.x = 5;
  reloadedEngine.save.y = 8;
  walkTo(reloadedEngine, 'DOWN', 1);
  assert.equal(reloadedEngine.save.mapId, 'puddle_lake');
});

test('Garden Scissors pickup lets player snip THORN_BUSH obstacles', () => {
  installMemoryLocalStorage();
  const engine = new GameEngine();
  engine.save = createInitialSaveData();
  engine.save.mapId = 'home_inside';
  engine.save.x = 7;
  engine.save.y = 5;
  engine.save.dir = 'RIGHT';
  engine.mode = 'OVERWORLD';

  // Interact with SCISSORS prop at (8, 5) in home_inside
  engine.pressButton('A');
  assert.equal(engine.save.flags.hasScissors, true);
  engine.pressButton('A'); // dismiss dialogue

  // Move to ashenvale facing ashen_thorn_1 at (20, 15)
  engine.save.mapId = 'ashenvale';
  engine.save.x = 19;
  engine.save.y = 15;
  engine.save.dir = 'RIGHT';
  engine.pressButton('A');
  assert.equal(engine.save.flags.cut_ashen_thorn_1, true);
  engine.pressButton('A'); // dismiss dialogue

  // Tile (20, 15) should now be walkable
  walkTo(engine, 'RIGHT', 1);
  assert.equal(engine.save.x, 20);
  assert.equal(engine.save.y, 15);
});

test('Crestwood Manor escape flow completes riddles, switches, doors, and grants MANOR CREST', () => {
  installMemoryLocalStorage();
  const engine = new GameEngine();
  engine.save = createInitialSaveData();
  engine.save.mapId = 'manor_1f';
  engine.save.x = 12;
  engine.save.y = 16;
  engine.mode = 'OVERWORLD';

  // 1. Walk to opened Scholar Pedestal at (22, 6) from corridor (23, 6)
  engine.save.x = 23;
  engine.save.y = 6;
  engine.save.dir = 'LEFT';
  engine.pressButton('A');
  assert.ok(engine.choicePrompt);
  engine.pressButton('DOWN'); // select 'A MAP' (index 1)
  engine.pressButton('A');
  engine.pressButton('A'); // close dialogue
  assert.ok(engine.save.manorKeys?.includes('key_garden'));

  // 2. Unlock Conservatory Gate at (23, 14) & warp to manor_garden
  engine.save.x = 22;
  engine.save.y = 14;
  engine.save.dir = 'RIGHT';
  engine.pressButton('A');
  engine.pressButton('A');
  assert.equal(engine.save.flags.door_garden_open, true);
  walkTo(engine, 'RIGHT', 2);
  assert.equal(engine.save.mapId, 'manor_garden');

  // 3. Solve Fountain Dial at (10, 7) -> get key_brass
  engine.save.x = 10;
  engine.save.y = 8;
  engine.save.dir = 'UP';
  engine.pressButton('A');
  engine.pressButton('DOWN'); // select '4 - 2 - 3'
  engine.pressButton('A');
  engine.pressButton('A');
  assert.ok(engine.save.manorKeys?.includes('key_brass'));

  // 4. Solve Clock Riddle on manor_2f -> get key_cellar
  engine.save.mapId = 'manor_2f';
  engine.save.x = 20;
  engine.save.y = 5;
  engine.save.dir = 'RIGHT';
  engine.pressButton('A');
  engine.pressButton('DOWN'); // select 'A CLOCK'
  engine.pressButton('A');
  engine.pressButton('A');
  assert.ok(engine.save.manorKeys?.includes('key_cellar'));

  // 5. Trigger 3 cellar switches, unlock vault, solve Vault Chest -> get key_master
  engine.save.mapId = 'manor_cellar';
  for (const [sx, sy] of [
    [4, 6],
    [17, 6],
    [10, 14],
  ]) {
    engine.save.x = sx;
    engine.save.y = sy - 1;
    walkTo(engine, 'DOWN', 1);
  }
  assert.equal(engine.save.flags.cellar_switches_solved, true);
  assert.equal(engine.save.flags.door_vault_open, true);
  engine.pressButton('A'); // dismiss switch dialogue

  engine.save.x = 11;
  engine.save.y = 3;
  engine.save.dir = 'UP';
  engine.pressButton('A');
  engine.pressButton('DOWN'); // select 'A HOLE'
  engine.pressButton('A');
  engine.pressButton('A');
  assert.ok(engine.save.manorKeys?.includes('key_master'));

  // 6. Unlock Front Oak Doors at manor_1f (12, 18) and exit at (12, 19)
  engine.save.mapId = 'manor_1f';
  engine.save.x = 12;
  engine.save.y = 17;
  engine.save.dir = 'DOWN';
  engine.pressButton('A');
  engine.pressButton('A');
  assert.equal(engine.save.flags.door_master_exit_open, true);
  walkTo(engine, 'DOWN', 2);
  assert.equal(engine.save.mapId, 'manor_grounds');
  assert.equal(engine.save.flags.manor_escaped, true);
  assert.ok(engine.save.badges.includes('MANOR CREST'));
});

test('battle math, capture, evolution, defeat tiny reset, and battle bag cursor clamping work properly', () => {
  installMemoryLocalStorage();

  // Type effectiveness & STAB check
  const fireFox = createMonster('pyrokit', 5);
  const waterFoe = createMonster('tideling', 5);
  const aqua = MOVES.aqua_jet;
  assert.equal(getTypeEffectiveness(aqua.type, SPECIES[fireFox.speciesId].types), 2);
  const dmg = calculateDamage(waterFoe, fireFox, aqua, createStatStages(), createStatStages());
  assert.equal(dmg.effectiveness, 2);
  assert.ok(dmg.damage > 0);

  // EXP, level up & evolution check
  const lvl11 = createMonster('pyrokit', 11);
  const strongFoe = createMonster('cinderfox', 16);
  const expRes = awardExpAndCheckLevel(lvl11, strongFoe, true);
  assert.ok(expRes.leveledUp);
  assert.equal(expRes.canEvolveTo, 'pyrelion');
  evolveMonster(lvl11, 'pyrelion');
  assert.equal(lvl11.speciesId, 'pyrelion');

  // Catch attempt bounds
  const weakWild = createMonster('scurry', 2);
  weakWild.currentHp = 1;
  const catchRes = calculateCatchAttempt(weakWild, 'great_orb');
  assert.ok(catchRes.shakes >= 0 && catchRes.shakes <= 3);

  // Defeat respawn resets isTiny and Battle Bag cursor clamps on last item
  const engine = new GameEngine();
  engine.save = createInitialSaveData();
  engine.save.party = [createMonster('pyrokit', 5)];
  engine.save.party[0].currentHp = 10;
  engine.save.bag = [{ itemId: 'potion', quantity: 1 }];
  engine.save.isTiny = true;
  engine.save.mapId = 'giant_meadow';
  engine.mode = 'BATTLE';
  engine.battle = {
    isWild: true,
    rewardGold: 0,
    playerPartyIndex: 0,
    enemyParty: [createMonster('scurry', 4)],
    enemyIndex: 0,
    playerStages: createStatStages(),
    enemyStages: createStatStages(),
    turnCount: 1,
    escapeAttempts: 0,
  };
  engine.battleAnim = {
    phase: 'BAG_MENU',
    message: '',
    messageQueue: [],
    playerShake: 0,
    enemyShake: 0,
    playerFlash: 0,
    enemyFlash: 0,
    playerLunge: 0,
    enemyLunge: 0,
  };
  engine.battleBagCursor = 0;
  engine.pressButton('A'); // use the only potion in bag
  assert.equal(engine.save.bag.length, 0);
  assert.equal(engine.battleBagCursor, 0);

  // Simulate DEFEAT confirmation
  engine.battleAnim.phase = 'DEFEAT';
  engine.pressButton('A');
  assert.equal(engine.save.isTiny, false);
  assert.equal(engine.save.mapId, 'home_inside');
  assert.equal(engine.followerX, engine.save.x);
  assert.equal(engine.followerY, engine.save.y);
});

test('battle FIGHT -> TACKLE advances cleanly through enemy turn back to COMMAND or VICTORY', () => {
  installMemoryLocalStorage();
  const engine = new GameEngine();
  engine.save = createInitialSaveData();
  const starter = createMonster('tideling', 5); // knows tackle at move index 0
  engine.save.party = [starter];

  const toughWild = createMonster('pebbleon', 8); // survives a single tackle cleanly
  engine.mode = 'BATTLE';
  engine.battle = {
    isWild: true,
    rewardGold: 0,
    playerPartyIndex: 0,
    enemyParty: [toughWild],
    enemyIndex: 0,
    playerStages: createStatStages(),
    enemyStages: createStatStages(),
    turnCount: 1,
    escapeAttempts: 0,
  };
  engine.battleAnim = {
    phase: 'INTRO',
    message: 'A wild PEBBLEON appeared!',
    messageQueue: [],
    playerShake: 0,
    enemyShake: 0,
    playerFlash: 0,
    enemyFlash: 0,
    playerLunge: 0,
    enemyLunge: 0,
  };

  // Advance INTRO -> COMMAND -> FIGHT_MENU -> pick move 0 (TACKLE)
  engine.pressButton('A');
  assert.equal(engine.battleAnim.phase, 'COMMAND');
  engine.battleCursor = 0; // FIGHT
  engine.pressButton('A');
  assert.equal(engine.battleAnim.phase, 'FIGHT_MENU');
  assert.equal(starter.moves[0].moveId, 'tackle');
  engine.moveCursor = 0;
  engine.pressButton('A');
  assert.equal(engine.battleAnim.phase, 'EXECUTING');

  // Step 4 seconds of frames through both attacks and end-of-turn checks
  advanceEngineSeconds(engine, 4.0);
  assert.equal(engine.battleAnim.phase, 'COMMAND');

  // Now knock out a weak enemy with TACKLE and verify VICTORY phase triggers
  const weakWild = createMonster('scurry', 2);
  weakWild.currentHp = 1;
  engine.battle.enemyParty = [weakWild];
  engine.pressButton('A'); // FIGHT
  engine.moveCursor = 0;
  engine.pressButton('A'); // TACKLE
  advanceEngineSeconds(engine, 4.0);
  assert.equal(engine.battleAnim.phase, 'VICTORY');
});

function settleTransitions(engine: GameEngine): void {
  for (let i = 0; i < 40 && (engine.transitionDir !== 'NONE' || engine.shrinkAnimTimer > 0); i++) {
    engine.update(0.05);
  }
}

function hallStepDir(engine: GameEngine, dir: Direction): void {
  engine.setDirectionHeld(dir, true);
  engine.update(1 / 60);
  engine.setDirectionHeld(dir, false);
  advanceEngineSeconds(engine, 0.35);
  settleTransitions(engine);
}

function hallWalkTo(
  engine: GameEngine,
  targetX: number,
  targetY: number,
  adjacent: boolean,
  avoidTiles: Array<[number, number]> = []
): void {
  const wingId = engine.save.mapId;
  const startKey = `${engine.save.x},${engine.save.y}`;
  const isGoal = (x: number, y: number) =>
    adjacent ? Math.abs(x - targetX) + Math.abs(y - targetY) === 1 : x === targetX && y === targetY;

  if (!isGoal(engine.save.x, engine.save.y)) {
    const queue: Array<[number, number, Direction[]]> = [[engine.save.x, engine.save.y, []]];
    const visited = new Set<string>([startKey]);
    let foundPath: Direction[] | null = null;
    const dirs: Array<[Direction, number, number]> = [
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
        if (nx < 0 || ny < 0 || nx >= 15 || ny >= 10) continue;
        if (
          !(nx === targetX && ny === targetY && !adjacent) &&
          avoidTiles.some(([ax, ay]) => ax === nx && ay === ny)
        ) {
          continue;
        }
        // Temporarily query tile blocking via engine.isMoving-free helper
        const blocked =
          (engine as unknown as {
            isTileBlockedForTest?: (x: number, y: number) => boolean;
          }).isTileBlockedForTest?.(nx, ny) ?? false;
        void blocked;
        // Check map solid tiles & dynamic hall obstacles directly
        const map = MAPS[wingId];
        const ch = map.tiles[ny]?.[nx];
        if (!ch || SOLID_TILES.has(CHAR_TO_TILE[ch])) {
          if (!(nx === 7 && ny === 0 && !adjacent && !engineBlocked(engine, nx, ny))) continue;
          if (!adjacent && nx === 7 && ny === 0 && !engineBlocked(engine, 7, 0)) {
            // north exit opened
          } else {
            continue;
          }
        }
        if (engineBlocked(engine, nx, ny)) continue;
        visited.add(key);
        queue.push([nx, ny, [...path, d]]);
      }
    }
    assert.ok(foundPath, `No path in ${wingId} from (${engine.save.x},${engine.save.y}) to (${targetX},${targetY})`);
    for (const d of foundPath) {
      hallStepDir(engine, d);
    }
  }

  if (adjacent) {
    if (engine.save.x < targetX) engine.save.dir = 'RIGHT';
    else if (engine.save.x > targetX) engine.save.dir = 'LEFT';
    else if (engine.save.y < targetY) engine.save.dir = 'DOWN';
    else if (engine.save.y > targetY) engine.save.dir = 'UP';
  }
}

function engineBlocked(engine: GameEngine, nx: number, ny: number): boolean {
  const wingId = engine.save.mapId;
  if (nx <= 0 || ny <= 0 || nx >= 14 || ny >= 9) {
    if (nx === 7 && ny === 0) {
      return !engine.save.hall?.layers?.[wingId]
        ? true
        : wingId === 'hall_horror'
          ? !(engine.save.hall.layers[wingId].items.includes('item_lion_medallion'))
          : wingId === 'hall_escape'
            ? !engine.save.hall.layers[wingId].flags.escape_terminal_powered
            : wingId === 'hall_zelda'
              ? !engine.save.hall.layers[wingId].flags.zelda_plate_pressed
              : wingId === 'hall_stealth'
                ? !engine.save.hall.layers[wingId].flags.stealth_breaker_thrown
                : wingId === 'hall_pattern'
                  ? !engine.save.hall.layers[wingId].flags.pattern_seal_broken
                  : !engine.save.hall.layers[wingId].flags.echo_clock_wound;
    }
    return !(nx === 7 && ny === 9);
  }
  if (wingId === 'hall_zelda') {
    const [sx, sy] = engine.hallRuntime.statuePos;
    if (nx === sx && ny === sy) return true;
    if (nx === 13 && ny === 3) return true;
    const crystal = (engine.save.hall?.layers?.hall_zelda?.flags.crystal_state as string) ?? 'red';
    if (
      crystal === 'red' &&
      [
        [4, 3],
        [12, 5],
        [11, 6],
      ].some(([bx, by]) => bx === nx && by === ny)
    ) {
      return true;
    }
    if (crystal === 'blue' && nx === 9 && ny === 3) return true;
    if ((nx === 7 && ny === 4) || (nx === 7 && ny === 8)) return true;
    return false;
  }
  if (wingId === 'hall_horror') {
    return [
      [7, 4],
      [2, 2],
      [12, 2],
      [7, 8],
    ].some(([ex, ey]) => ex === nx && ey === ny);
  }
  if (wingId === 'hall_escape') {
    return [
      [7, 4],
      [2, 2],
      [12, 2],
      [7, 8],
    ].some(([ex, ey]) => ex === nx && ey === ny);
  }
  if (wingId === 'hall_stealth') {
    const [gx, gy] = engine.hallRuntime.guardPos;
    if (nx === gx && ny === gy) return true;
    return [
      [7, 4],
      [2, 2],
      [7, 8],
    ].some(([ex, ey]) => ex === nx && ey === ny);
  }
  if (wingId === 'hall_pattern') {
    return [
      [7, 4],
      [2, 2],
      [7, 8],
    ].some(([ex, ey]) => ex === nx && ey === ny);
  }
  if (wingId === 'hall_echo_shift') {
    const sub = (engine.save.hall?.layers?.hall_echo_shift?.flags.active_sub_layer as string) ?? 'day';
    if (sub === 'day' && nx === 12 && ny === 2) return true;
    return [
      [7, 4],
      [2, 2],
      [7, 8],
    ].some(([ex, ey]) => ex === nx && ey === ny);
  }
  return false;
}

function hallInspectTier2(engine: GameEngine): void {
  engine.pressButton('A'); // opens choicePrompt ['INSPECT CLOSER', 'STEP BACK']
  assert.ok(engine.choicePrompt, 'Expected tier-1 choicePrompt');
  engine.pressButton('A'); // pick INSPECT CLOSER
}

function hallDismissDialogues(engine: GameEngine): void {
  for (let i = 0; i < 6 && engine.mode === 'DIALOGUE'; i++) {
    engine.pressButton('A');
  }
  assert.equal(engine.mode, 'OVERWORLD');
}

function hallSolveTimingBar(engine: GameEngine): void {
  assert.equal(engine.mode, 'MINIGAME');
  let safety = 0;
  while (engine.mode === 'MINIGAME' && safety < 2500) {
    safety++;
    engine.update(0.016);
    const mg = engine.hallRuntime.activeMinigame;
    if (mg && mg.kind === 'timing_bar') {
      if (Math.abs(mg.cursor - mg.targetCenter) <= mg.config.zone_width * 0.35) {
        engine.pressButton('A');
      }
    }
  }
  assert.notEqual(engine.mode, 'MINIGAME', 'Timing bar did not solve');
  hallDismissDialogues(engine);
}

function hallSolveRingDial(engine: GameEngine, targetDigits: string[]): void {
  assert.equal(engine.mode, 'MINIGAME');
  const mg = engine.hallRuntime.activeMinigame!;
  assert.equal(mg.kind, 'ring_dial');
  for (let d = 0; d < targetDigits.length; d++) {
    while (mg.focusedDial !== d) {
      engine.pressButton('RIGHT');
    }
    const desiredIdx = mg.config.dials[d].indexOf(targetDigits[d]);
    assert.ok(desiredIdx >= 0, `Dial digit ${targetDigits[d]} missing`);
    while (mg.dialIndices[d] !== desiredIdx) {
      engine.pressButton('UP');
    }
  }
  engine.pressButton('A');
  assert.notEqual(engine.mode, 'MINIGAME');
  hallDismissDialogues(engine);
}

function pushHallZeldaStatue(engine: GameEngine, standX: number, standY: number, dir: Direction): void {
  hallWalkTo(engine, standX, standY, false);
  engine.setDirectionHeld(dir, true);
  engine.update(1 / 60);
  engine.setDirectionHeld(dir, false);
  for (let i = 0; i < 20 && engine.hallRuntime.slideQueue.length > 0; i++) {
    engine.update(0.1);
  }
}

test('Unified World: Manor connects to Archive Nexus and all 6 Adventure-style Hall Wings award ARCHIVE CROWN & Relics', () => {
  installMemoryLocalStorage();
  const engine = new GameEngine();
  engine.save = createInitialSaveData();
  engine.mode = 'OVERWORLD';

  // 1. Walk east from manor_grounds courtyard through the East Terrace Archway (16,4) -> hall_nexus
  engine.save.mapId = 'manor_grounds';
  engine.save.x = 15;
  engine.save.y = 4;
  walkTo(engine, 'RIGHT', 1);
  assert.equal(engine.save.mapId, 'hall_nexus');

  // Walk south into Wing South Return? Start Gauntlet via Gauntlet Altar at (11,6)
  engine.save.x = 11;
  engine.save.y = 7;
  engine.save.dir = 'UP';
  engine.pressButton('A');
  assert.ok(engine.choicePrompt);
  engine.pressButton('A'); // START GAUNTLET
  settleTransitions(engine);
  assert.equal(engine.save.mapId, 'hall_horror');

  // --- WING I: THE LAST RECORDING ---
  hallWalkTo(engine, 7, 4, true);
  hallInspectTier2(engine);
  hallDismissDialogues(engine);
  hallWalkTo(engine, 2, 2, true);
  hallInspectTier2(engine);
  hallDismissDialogues(engine);
  hallWalkTo(engine, 12, 2, true);
  hallInspectTier2(engine);
  hallSolveTimingBar(engine);
  hallWalkTo(engine, 7, 8, true);
  hallInspectTier2(engine);
  hallSolveRingDial(engine, ['04', '45']);
  hallWalkTo(engine, 7, 0, false);
  assert.equal(engine.save.mapId, 'hall_escape');

  // --- WING II: LOCKDOWN PROTOCOL ---
  hallWalkTo(engine, 2, 2, true);
  hallInspectTier2(engine);
  hallDismissDialogues(engine);
  hallWalkTo(engine, 12, 2, true);
  hallInspectTier2(engine);
  hallDismissDialogues(engine);
  hallWalkTo(engine, 7, 8, true);
  hallInspectTier2(engine);
  hallDismissDialogues(engine);
  hallWalkTo(engine, 7, 4, true);
  hallInspectTier2(engine);
  hallSolveRingDial(engine, ['4', '7', '2']);
  hallInspectTier2(engine);
  hallSolveTimingBar(engine);
  hallWalkTo(engine, 7, 0, false);
  assert.equal(engine.save.mapId, 'hall_zelda');

  // --- WING III: PLATES & CRYSTALS ---
  hallWalkTo(engine, 7, 8, true);
  hallInspectTier2(engine);
  hallSolveRingDial(engine, ['R', 'B', 'R']); // Relic #1: item_crystal_shard
  hallWalkTo(engine, 7, 4, true);
  engine.pressButton('A'); // red -> blue
  for (let x = 2; x <= 6; x++) {
    pushHallZeldaStatue(engine, x, 3, 'RIGHT');
  }
  assert.deepEqual(engine.hallRuntime.statuePos, [8, 3]);
  hallWalkTo(engine, 7, 4, true);
  engine.pressButton('A'); // blue -> red
  pushHallZeldaStatue(engine, 7, 3, 'RIGHT'); // slides across ice to bumper [13,3] -> [12,3]
  assert.deepEqual(engine.hallRuntime.statuePos, [12, 3]);
  pushHallZeldaStatue(engine, 12, 2, 'DOWN');
  assert.deepEqual(engine.hallRuntime.statuePos, [12, 4]);
  hallWalkTo(engine, 7, 4, true);
  engine.pressButton('A'); // red -> blue
  pushHallZeldaStatue(engine, 12, 3, 'DOWN');
  assert.deepEqual(engine.hallRuntime.statuePos, [12, 6]);
  assert.equal(engine.save.hall?.layers.hall_zelda.flags.zelda_plate_pressed, true);
  hallWalkTo(engine, 7, 0, false);
  assert.equal(engine.save.mapId, 'hall_stealth');

  // --- WING IV: NIGHT PATROL ---
  const noisyDeck: Array<[number, number]> = [
    [5, 3], [6, 3], [7, 3], [8, 3], [9, 3],
    [5, 5], [6, 5], [7, 5], [8, 5], [9, 5],
    [5, 6], [6, 6], [7, 6], [8, 6], [9, 6],
  ];
  hallWalkTo(engine, 1, 7, false, noisyDeck);
  hallWalkTo(engine, 2, 3, false, noisyDeck);
  engine.save.dir = 'UP';
  hallInspectTier2(engine);
  hallDismissDialogues(engine);
  engine.pressButton('ROTATE'); // ring Service Bell decoy
  hallWalkTo(engine, 1, 8, false, noisyDeck);
  hallWalkTo(engine, 6, 8, false, noisyDeck);
  engine.save.dir = 'RIGHT';
  hallInspectTier2(engine);
  hallSolveTimingBar(engine);
  hallWalkTo(engine, 6, 7, false, noisyDeck);
  hallWalkTo(engine, 12, 8, false, noisyDeck);
  hallWalkTo(engine, 12, 2, false, noisyDeck);
  assert.equal(engine.hallRuntime.hiddenInNook, true);
  advanceEngineSeconds(engine, 2.0);
  hallWalkTo(engine, 12, 1, false, noisyDeck);
  hallWalkTo(engine, 7, 0, false, noisyDeck); // Relic #2: item_watchman_emblem
  assert.equal(engine.save.mapId, 'hall_pattern');

  // --- WING V: RHYTHM & SEAL ---
  const hazardPlates: Array<[number, number]> = [
    [7, 2],
    [10, 4],
    [7, 6],
    [4, 4],
    [12, 2],
  ];
  hallWalkTo(engine, 7, 2, false, hazardPlates);
  hallWalkTo(engine, 10, 4, false, hazardPlates);
  hallWalkTo(engine, 4, 4, false, hazardPlates);
  assert.equal(engine.save.hall?.layers.hall_pattern.flags.pattern_stage, 2);
  hallWalkTo(engine, 7, 2, false, hazardPlates);
  hallWalkTo(engine, 10, 4, false, hazardPlates);
  hallWalkTo(engine, 7, 6, false, hazardPlates);
  hallWalkTo(engine, 4, 4, false, hazardPlates); // Relic #3: item_tuning_crest
  assert.equal(engine.save.hall?.layers.hall_pattern.flags.pattern_seal_broken, true);
  hallWalkTo(engine, 7, 0, false, hazardPlates);
  assert.equal(engine.save.mapId, 'hall_echo_shift');

  // --- WING VI: MIRROR SHIFT (SHRINK C key toggles Day <-> Night Echo!) ---
  engine.pressButton('SHRINK');
  settleTransitions(engine);
  assert.equal(engine.save.hall?.layers.hall_echo_shift.flags.active_sub_layer, 'horror_echo');
  hallWalkTo(engine, 2, 2, true);
  hallInspectTier2(engine);
  hallDismissDialogues(engine);
  assert.ok(engine.save.hall?.layers.hall_echo_shift.items.includes('item_winding_key'));
  engine.pressButton('ROTATE');
  settleTransitions(engine);
  assert.equal(engine.save.hall?.layers.hall_echo_shift.flags.active_sub_layer, 'day');
  hallWalkTo(engine, 7, 8, true);
  hallInspectTier2(engine);
  hallSolveRingDial(engine, ['03', '00']);
  hallWalkTo(engine, 7, 0, false);
  hallDismissDialogues(engine);

  // Gauntlet finishes cleanly back at hall_nexus with all 6 Wings, all 3 Global Relics, and ARCHIVE CROWN badge!
  assert.equal(engine.save.mapId, 'hall_nexus');
  assert.equal(engine.save.hall?.cleared.length, 6);
  assert.equal(engine.save.hall?.relics.length, 3);
  assert.ok(engine.save.badges.includes('ARCHIVE CROWN'));

  // Open START -> BAG -> RIGHT to RELICS tab and verify persistence across reload
  engine.pressButton('START');
  assert.equal(engine.mode, 'START_MENU');
  engine.pressButton('DOWN'); // BAG
  engine.pressButton('A');
  assert.equal(engine.mode, 'BAG_VIEW');
  engine.pressButton('RIGHT');
  assert.equal(engine.bagTab, 'RELICS');

  saveGameData(engine.save);
  const reloaded = loadSavedGame();
  assert.ok(reloaded?.hall);
  assert.equal(reloaded.hall.cleared.length, 6);
  assert.equal(reloaded.hall.relics.length, 3);
});

test('Debug Mode is off by default and provides noclip, no-encounters, warp, unlocks, and live snapshot', () => {
  installMemoryLocalStorage();
  const engine = new GameEngine();
  engine.save = createInitialSaveData();
  engine.mode = 'OVERWORLD';

  assert.equal(engine.debugMode, false);
  assert.equal(engine.debugNoclip, false);
  assert.equal(engine.debugNoEncounters, false);
  assert.equal(engine.debugShowGrid, false);

  // Toggle Debug Mode on
  assert.equal(engine.toggleDebugMode(), true);
  assert.equal(engine.debugMode, true);

  // Grant all keys, tools, gold, and boost level
  engine.debugGiveAllKeysAndTools();
  assert.equal(engine.save.flags.hasScissors, true);
  assert.equal(engine.save.manorKeys?.length, 4);
  assert.ok(engine.save.gold >= 5000);
  const baseLv = engine.save.party[0].level;
  engine.debugBoostLeadLevel(2);
  assert.equal(engine.save.party[0].level, baseLv + 2);

  // Warp into a hall wing, solve wing door, and verify snapshot
  assert.equal(engine.debugWarpToMap('hall_horror'), true);
  assert.equal(engine.save.mapId, 'hall_horror');
  engine.debugSolveCurrentWingDoor();
  const snap = engine.getDebugSnapshot();
  assert.equal(snap.mapId, 'hall_horror');
  assert.equal(snap.manorKeys.length, 4);

  // Toggle Echo Shift sub-layer via debugToggleSizeOrLayer
  assert.equal(engine.debugWarpToMap('hall_echo_shift'), true);
  engine.debugToggleSizeOrLayer();
  settleTransitions(engine);
  assert.equal(engine.save.hall?.layers.hall_echo_shift.flags.active_sub_layer, 'horror_echo');

  // Noclip allows walking into perimeter wall while remaining inside map bounds, then snaps to safe tile on disable
  engine.debugNoclip = true;
  engine.save.x = 1;
  engine.save.y = 1;
  walkTo(engine, 'LEFT', 1); // steps onto wall at x=0
  assert.equal(engine.save.x, 0);
  walkTo(engine, 'LEFT', 1); // clamped at map boundary x=0
  assert.equal(engine.save.x, 0);

  // Disabling Debug Mode resets flags and recovers player out of solid wall
  assert.equal(engine.toggleDebugMode(false), false);
  assert.equal(engine.debugNoclip, false);
  assert.equal(engine.debugNoEncounters, false);
  const recoveredTile = CHAR_TO_TILE[MAPS[engine.save.mapId].tiles[engine.save.y][engine.save.x]];
  assert.equal(SOLID_TILES.has(recoveredTile), false);

  // No-encounters prevents tall grass encounters across repeated steps
  engine.toggleDebugMode(true);
  engine.debugNoEncounters = true;
  engine.debugWarpToMap('ember_trail', 5, 16);
  for (let i = 0; i < 12; i++) {
    walkTo(engine, i % 2 === 0 ? 'RIGHT' : 'LEFT', 1);
    assert.equal(engine.mode, 'OVERWORLD');
  }

  // Trigger wild battle cleanly on demand
  engine.debugTriggerWildBattle();
  assert.equal(engine.mode, 'BATTLE');
  assert.equal(engine.battle?.isWild, true);
});

