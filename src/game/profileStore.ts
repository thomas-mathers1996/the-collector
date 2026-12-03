import { loadProfile, presetProfile, serializeProfile, type CollectionPreset, type LoadResult, type Profile } from '../meta';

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

function initialLoad(): LoadResult {
  const text = readStorage(SAVE_KEY);
  const result = loadProfile(text);
  if (result.status === 'unreadable' && text !== null) writeStorage(UNREADABLE_SAVE_KEY, text);
  if (result.status === 'repaired' || result.status === 'unreadable') console.warn(`Save ${result.status}:`, result.notes);
  return result;
}

const loaded = initialLoad();
let current: Profile = loaded.profile;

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
  return writeStorage(SAVE_KEY, serializeProfile(next));
}

export function applyPreset(preset: CollectionPreset, seed: number): void {
  setProfile(presetProfile(preset, seed));
}

// Development aid: `profile.get()`, `profile.preset('all')` and `profile.reset()` in the browser console.
if (import.meta.env.DEV) {
  (window as unknown as { profile: unknown }).profile = {
    get: getProfile,
    set: setProfile,
    preset: (preset: CollectionPreset, seed = 1) => {
      applyPreset(preset, seed);
    },
    reset: () => {
      applyPreset('starter', 1);
    },
  };
}
