import { ITEMS } from '../data/items';
import { getTypeEffectiveness, MOVES } from '../data/moves';
import { expForLevel, SPECIES } from '../data/species';
import { MonsterInstance, MoveDefinition, StatStages } from '../types';

export interface ActiveBattle {
  isWild: boolean;
  trainerId?: string;
  trainerName?: string;
  trainerTitle?: string;
  rewardGold: number;
  isGymLeader?: boolean;
  badgeName?: string;
  defeatDialogue?: string[];
  playerPartyIndex: number;
  enemyParty: MonsterInstance[];
  enemyIndex: number;
  playerStages: StatStages;
  enemyStages: StatStages;
  turnCount: number;
  escapeAttempts: number;
}

export function createStatStages(): StatStages {
  return { atk: 0, def: 0, spd: 0 };
}

function stageMult(stage: number): number {
  const clamped = Math.max(-6, Math.min(6, stage));
  return clamped >= 0 ? (2 + clamped) / 2 : 2 / (2 - clamped);
}

export function calculateDamage(
  attacker: MonsterInstance,
  defender: MonsterInstance,
  move: MoveDefinition,
  atkStages: StatStages,
  defStages: StatStages
): { damage: number; effectiveness: number; isCrit: boolean } {
  if (move.category === 'STATUS' || move.power === 0) {
    return { damage: 0, effectiveness: 1, isCrit: false };
  }

  const atkSpecies = SPECIES[attacker.speciesId];
  const defSpecies = SPECIES[defender.speciesId];

  let effectiveAtk = attacker.atk * stageMult(atkStages.atk);
  if (attacker.status === 'BURN' && move.category === 'PHYSICAL') {
    effectiveAtk *= 0.65;
  }
  const effectiveDef = defender.def * stageMult(defStages.def);

  const stab = atkSpecies.types.includes(move.type) ? 1.5 : 1.0;
  const effectiveness = getTypeEffectiveness(move.type, defSpecies.types);
  const isCrit = Math.random() < 0.0625;
  const critMult = isCrit ? 1.5 : 1.0;
  const randomFactor = 0.88 + Math.random() * 0.12;

  const base = (((2 * attacker.level) / 5 + 2) * move.power * (effectiveAtk / Math.max(1, effectiveDef))) / 50 + 2;
  const damage = Math.max(1, Math.floor(base * stab * effectiveness * critMult * randomFactor));

  return { damage, effectiveness, isCrit };
}

export function chooseEnemyMove(enemy: MonsterInstance, player: MonsterInstance): number {
  const available = enemy.moves
    .map((m, idx) => ({ m, idx, def: MOVES[m.moveId] }))
    .filter((item) => item.m.pp > 0 && item.def);

  if (available.length === 0) return 0;

  // Slightly smart GBA AI: favors super effective damaging moves when available
  let bestIdx = available[0].idx;
  let bestScore = -1;
  const playerTypes = SPECIES[player.speciesId].types;

  for (const item of available) {
    const eff = item.def.power > 0 ? getTypeEffectiveness(item.def.type, playerTypes) : 0.6;
    const score = item.def.power * eff * (0.85 + Math.random() * 0.35);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = item.idx;
    }
  }
  return bestIdx;
}

export function calculateCatchAttempt(
  wild: MonsterInstance,
  orbItemId: string
): { shakes: number; caught: boolean } {
  const sp = SPECIES[wild.speciesId];
  const item = ITEMS[orbItemId];
  const ballMult = item?.catchMultiplier ?? 1.0;
  const statusBonus = wild.status === 'NONE' ? 1.0 : 1.5;

  // Classic GBA capture formula normalized to [0..1]
  const hpFactor = (3 * wild.maxHp - 2 * wild.currentHp) / (3 * wild.maxHp);
  const catchScore = Math.min(0.95, Math.max(0.12, (hpFactor * (sp.catchRate / 255) * ballMult * statusBonus) * 1.45));

  let shakes = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.random() < Math.pow(catchScore, 0.35)) {
      shakes++;
    } else {
      return { shakes, caught: false };
    }
  }
  return { shakes: 3, caught: true };
}

export function awardExpAndCheckLevel(
  monster: MonsterInstance,
  defeated: MonsterInstance,
  isTrainer: boolean
): {
  expGained: number;
  leveledUp: boolean;
  newLevel: number;
  learnedMoves: string[];
  canEvolveTo?: string;
} {
  const sp = SPECIES[defeated.speciesId];
  const trainerBonus = isTrainer ? 1.4 : 1.0;
  const expGained = Math.max(12, Math.floor((sp.baseExpYield * defeated.level * trainerBonus) / 5));

  monster.exp += expGained;
  let leveledUp = false;
  const learnedMoves: string[] = [];

  while (monster.exp >= monster.nextLevelExp && monster.level < 50) {
    monster.level += 1;
    leveledUp = true;
    monster.nextLevelExp = expForLevel(monster.level + 1);

    const ownSp = SPECIES[monster.speciesId];
    const newMaxHp = Math.floor(((ownSp.baseStats.hp * 2) * monster.level) / 100) + monster.level + 12;
    const hpDiff = Math.max(1, newMaxHp - monster.maxHp);
    monster.maxHp = newMaxHp;
    monster.currentHp = Math.min(monster.maxHp, monster.currentHp + hpDiff);
    monster.atk = Math.floor(((ownSp.baseStats.atk * 2) * monster.level) / 100) + 6;
    monster.def = Math.floor(((ownSp.baseStats.def * 2) * monster.level) / 100) + 6;
    monster.spd = Math.floor(((ownSp.baseStats.spd * 2) * monster.level) / 100) + 6;

    // Learn moves unlocked at this level
    for (const entry of ownSp.learnset) {
      if (entry.level === monster.level && !monster.moves.some((m) => m.moveId === entry.moveId)) {
        const def = MOVES[entry.moveId];
        if (def) {
          if (monster.moves.length < 4) {
            monster.moves.push({ moveId: def.id, pp: def.maxPp, maxPp: def.maxPp });
          } else {
            monster.moves[0] = { moveId: def.id, pp: def.maxPp, maxPp: def.maxPp };
          }
          learnedMoves.push(def.name);
        }
      }
    }
  }

  const evo = SPECIES[monster.speciesId].evolvesTo;
  const canEvolveTo = evo && monster.level >= evo.level ? evo.speciesId : undefined;

  return {
    expGained,
    leveledUp,
    newLevel: monster.level,
    learnedMoves,
    canEvolveTo,
  };
}

export function evolveMonster(monster: MonsterInstance, newSpeciesId: string): void {
  const newSp = SPECIES[newSpeciesId];
  monster.speciesId = newSpeciesId;
  const newMaxHp = Math.floor(((newSp.baseStats.hp * 2) * monster.level) / 100) + monster.level + 12;
  const diff = Math.max(1, newMaxHp - monster.maxHp);
  monster.maxHp = newMaxHp;
  monster.currentHp = Math.min(monster.maxHp, monster.currentHp + diff);
  monster.atk = Math.floor(((newSp.baseStats.atk * 2) * monster.level) / 100) + 6;
  monster.def = Math.floor(((newSp.baseStats.def * 2) * monster.level) / 100) + 6;
  monster.spd = Math.floor(((newSp.baseStats.spd * 2) * monster.level) / 100) + 6;

  // Learn evolution level moves
  for (const entry of newSp.learnset) {
    if (entry.level <= monster.level && !monster.moves.some((m) => m.moveId === entry.moveId)) {
      const def = MOVES[entry.moveId];
      if (def) {
        if (monster.moves.length < 4) {
          monster.moves.push({ moveId: def.id, pp: def.maxPp, maxPp: def.maxPp });
        }
      }
    }
  }
}

export function getEffectiveSpeed(monster: MonsterInstance, stages: StatStages): number {
  let spd = monster.spd * stageMult(stages.spd);
  if (monster.status === 'PARALYZE') spd *= 0.5;
  return spd;
}
