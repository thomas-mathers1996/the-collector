import { loadSettings, serializeSettings, type Settings } from '../meta';

/**
 * The player's settings while the game runs, saved in local storage under
 * their own key, apart from the profile, so resetting the save keeps them.
 * Parsing and repair live in `src/meta/settings.ts`.
 */
export const SETTINGS_KEY = 'the-collector.settings';

function read(): string | null {
  try {
    return window.localStorage.getItem(SETTINGS_KEY);
  } catch {
    return null;
  }
}

let current: Settings = loadSettings(read());

export function getSettings(): Settings {
  return current;
}

/** Replaces the settings and saves them. Returns false if the browser refused to store them. */
export function setSettings(next: Settings): boolean {
  current = next;
  try {
    window.localStorage.setItem(SETTINGS_KEY, serializeSettings(next));
    return true;
  } catch {
    return false;
  }
}
