import { CARDS } from '../content/cards';
import { loadProfile, presetProfile, serializeProfile, withRoom, type CollectionPreset, type LoadResult, type Profile } from '../meta';
import { DEFAULT_LAYOUT, layoutProblems } from '../world';

/**
 * The player's profile while the game runs, kept in the browser's local
 * storage (GDD §8). Scenes read it and replace it with new values from
 * `src/meta`; they never change it in place. Every replacement is saved
 * straight away, so a completed deck save or preset survives a reload.
 *
 * Parsing and repair live in `src/meta/save.ts`; this file only does the
 * storage. If the save can't be read, its text is copied to a backup key
 * before anything overwrites it.
 */
export const SAVE_KEY = 'the-collector.save';
export const UNREADABLE_SAVE_KEY = 'the-collector.save.unreadable';
/** The save as it was just before the last reset, so a mistaken reset can be undone from the dev console. */
export const BEFORE_RESET_KEY = 'the-collector.save.before-reset';
const PROBE_KEY = 'the-collector.probe';

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // Storage can be blocked (private windows, strict settings); play on without saving.
  }
}

function writeStorage(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** A new profile's booster RNG gets a random seed; the pure layer cannot pick one itself. */
function newPackSeed(): number {
  return Math.floor(Math.random() * 0x100000000);
}

function initialLoad(): LoadResult {
  const text = readStorage(SAVE_KEY);
  const result = checkRoom(loadProfile(text, CARDS, newPackSeed()));
  if (result.status === 'unreadable' && text !== null) writeStorage(UNREADABLE_SAVE_KEY, text);
  // Write an upgraded save straight away, so it is upgraded (and its free booster given) only once.
  if (result.status === 'upgraded') writeStorage(SAVE_KEY, serializeProfile(result.profile));
  if (result.status === 'repaired' || result.status === 'unreadable') console.warn(`Save ${result.status}:`, result.notes);
  return result;
}

/**
 * The save checks the room layout's shape; the placement rules live in
 * `src/world`, so they are checked here. A layout that breaks them (from an
 * older version of the rules, or edited by hand) becomes the default room.
 */
function checkRoom(result: LoadResult): LoadResult {
  const problems = layoutProblems(result.profile.room);
  if (problems.length === 0) return result;
  return {
    ...result,
    profile: withRoom(result.profile, DEFAULT_LAYOUT),
    status: 'repaired',
    notes: [...result.notes, `Reset the room's furniture (${problems[0] ?? 'it broke a placement rule'}).`],
  };
}

/** Whether the browser lets the game write to local storage (private windows and strict settings may not). */
function storageWorks(): boolean {
  if (!writeStorage(PROBE_KEY, '1')) return false;
  try {
    window.localStorage.removeItem(PROBE_KEY);
  } catch {
    // Harmless: the probe key stays.
  }
  return true;
}

let loaded = initialLoad();
let current: Profile = loaded.profile;
let saveFailed = !storageWorks();

/** True once saving has failed (or storage was blocked from the start): progress will be lost on reload. */
export function saveBlocked(): boolean {
  return saveFailed;
}

/** What happened when the save was read at start-up, so the menu can tell the player. */
export function lastLoad(): LoadResult {
  return loaded;
}

export function getProfile(): Profile {
  return current;
}

/** Replaces the profile and saves it. Returns false if the browser refused to store it. */
export function setProfile(next: Profile): boolean {
  current = next;
  const saved = writeStorage(SAVE_KEY, serializeProfile(next));
  if (!saved) saveFailed = true;
  return saved;
}

/**
 * GDD §8 "an explicit reset option with confirmation": starts a new game
 * (the starter deck and a free booster). The old save is copied to
 * `BEFORE_RESET_KEY` first. Settings are kept, since they live elsewhere.
 */
export function resetProfile(): void {
  const old = readStorage(SAVE_KEY);
  if (old !== null) writeStorage(BEFORE_RESET_KEY, old);
  // The new game is a new save, so nothing reports the old save's upgrade or repairs any more.
  loaded = loadProfile(null, CARDS, newPackSeed());
  setProfile(loaded.profile);
}

/** Replaces the collection (dev aid); coins, boosters, unlocks and records stay. */
export function applyPreset(preset: CollectionPreset, seed: number): void {
  setProfile(presetProfile(preset, seed, CARDS, current));
}

// Development aid: `profile.get()`, `profile.preset('all')`, `profile.reset()` and `profile.undoReset()` in the browser console.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as { profile: unknown }).profile = {
    get: getProfile,
    set: setProfile,
    preset: (preset: CollectionPreset, seed = 1) => {
      applyPreset(preset, seed);
    },
    reset: resetProfile,
    /** Puts back the save from before the last reset; reload the page afterwards. */
    undoReset: () => {
      const old = readStorage(BEFORE_RESET_KEY);
      if (old === null) return 'No save from before a reset.';
      writeStorage(SAVE_KEY, old);
      return 'Restored. Reload the page.';
    },
  };
}
