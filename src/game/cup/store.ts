import { importCupBinder, newCup, readCup, type Cup } from '../../meta';
import { getProfile } from '../profileStore';
import { randomSeed } from '../battle/matchSetup';

const KEY = 'the-collector.beginners-cup.v2';
let current: Cup | undefined;
let saved: string | null = null;
export function cupState(): Cup {
  if (!current) {
    saved = localStorage.getItem(KEY);
    if (saved !== null) current = readCup(saved);
    else {
      const legacy = localStorage.getItem('the-collector.beginners-cup.v1');
      current = legacy === null ? newCup({ ...getProfile().collection }, randomSeed()) : importCupBinder(legacy);
    }
  }
  return current;
}

// Commit the run and its binder in one write. Refuse to overwrite progress from another tab.
export function saveCup(next: Cup): boolean {
  try {
    if (localStorage.getItem(KEY) !== saved) return false;
    const text = JSON.stringify(next);
    localStorage.setItem(KEY, text);
    saved = text;
    current = next;
    return true;
  } catch {
    return false;
  }
}
export const CUP_ERROR = 'Cup not saved. Check browser storage or reload if another tab changed the Cup.';
