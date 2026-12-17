import { MAPS } from '../data/maps';
import { SaveData } from '../types';

const SAVE_KEY = 'ember_red_save_v1';

export function createInitialSaveData(): SaveData {
  return {
    version: 1,
    playerName: 'PIP',
    mapId: 'ashenvale',
    x: 5,
    y: 8,
    dir: 'DOWN',
    isTiny: false,
    gold: 600,
    badges: [],
    manorKeys: [],
    propDirs: {},
    npcDirs: {},
    flags: {},
    hall: {
      layers: {},
      relics: [],
      cleared: [],
      gauntletActive: false,
    },
    party: [],
    storage: [],
    bag: [
      { itemId: 'potion', quantity: 2 },
      { itemId: 'ember_orb', quantity: 5 },
    ],
    seenSpecies: [],
    caughtSpecies: [],
    playTimeSeconds: 0,
  };
}

export function hasSavedGame(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return !!raw;
  } catch {
    return false;
  }
}

export function loadSavedGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || typeof parsed.mapId !== 'string' || !MAPS[parsed.mapId]) return null;
    const defaults = createInitialSaveData();
    const rawHall = parsed.hall;
    return {
      ...defaults,
      ...parsed,
      badges: Array.isArray(parsed.badges) ? parsed.badges : defaults.badges,
      manorKeys: Array.isArray(parsed.manorKeys) ? parsed.manorKeys : defaults.manorKeys,
      propDirs: parsed.propDirs && typeof parsed.propDirs === 'object' ? parsed.propDirs : {},
      npcDirs: parsed.npcDirs && typeof parsed.npcDirs === 'object' ? parsed.npcDirs : {},
      flags: parsed.flags && typeof parsed.flags === 'object' ? parsed.flags : {},
      hall:
        rawHall && typeof rawHall === 'object'
          ? {
              layers: rawHall.layers && typeof rawHall.layers === 'object' ? rawHall.layers : {},
              relics: Array.isArray(rawHall.relics) ? rawHall.relics : [],
              cleared: Array.isArray(rawHall.cleared) ? rawHall.cleared : [],
              gauntletActive: Boolean(rawHall.gauntletActive),
            }
          : defaults.hall,
      party: Array.isArray(parsed.party) ? parsed.party : defaults.party,
      storage: Array.isArray(parsed.storage) ? parsed.storage : defaults.storage,
      bag: Array.isArray(parsed.bag) ? parsed.bag : defaults.bag,
      seenSpecies: Array.isArray(parsed.seenSpecies) ? parsed.seenSpecies : defaults.seenSpecies,
      caughtSpecies: Array.isArray(parsed.caughtSpecies) ? parsed.caughtSpecies : defaults.caughtSpecies,
    };
  } catch {
    return null;
  }
}

export function saveGameData(data: SaveData): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}
