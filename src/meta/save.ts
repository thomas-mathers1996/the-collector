import type { CardDefinition, CardId } from '../engine';
import { CARDS } from '../content/cards';
import { collectionOf, ownedCount, type Collection } from './collection';
import { deckCounts } from './deck';
import { startingProfile, type Profile } from './profile';

/**
 * The local save (GDD §8: versioned, safe with missing or invalid data).
 * Phase 3 saves only the profile's collection and active deck. This module
 * only turns a profile into text and back; the game layer does the storage.
 */
export const SAVE_VERSION = 1;

export interface SaveFileV1 {
  version: 1;
  profile: Profile;
}

/**
 * What loading found:
 * - `new`: no save yet, so a starting profile.
 * - `loaded`: the save as it was.
 * - `repaired`: the save, minus parts that no longer make sense (see `notes`).
 * - `unreadable`: not a save this version understands, so a starting profile.
 *   The caller should keep the old text somewhere before overwriting it.
 */
export type LoadStatus = 'new' | 'loaded' | 'repaired' | 'unreadable';

export interface LoadResult {
  profile: Profile;
  status: LoadStatus;
  notes: string[];
}

export function serializeProfile(profile: Profile): string {
  const file: SaveFileV1 = { version: SAVE_VERSION, profile: { collection: profile.collection, activeDeck: [...profile.activeDeck] } };
  return JSON.stringify(file);
}

export function loadProfile(text: string | null, catalog: readonly CardDefinition[] = CARDS): LoadResult {
  if (text === null || text === '') return { profile: startingProfile(), status: 'new', notes: [] };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return unreadable('The save is not valid JSON.');
  }
  if (!isRecord(data)) return unreadable('The save is not an object.');
  if (data.version !== SAVE_VERSION) return unreadable(`Unknown save version ${String(data.version)}.`);
  const profile = data.profile;
  if (!isRecord(profile) || !isRecord(profile.collection) || !Array.isArray(profile.activeDeck)) {
    return unreadable('The save has no collection or active deck.');
  }

  const notes: string[] = [];
  const known = new Set(catalog.map((c) => c.id));
  const owned: CardId[] = [];
  for (const [cardId, count] of Object.entries(profile.collection)) {
    if (!known.has(cardId)) {
      notes.push(`Dropped unknown card "${cardId}" from the collection.`);
      continue;
    }
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
      notes.push(`Dropped a bad count for "${cardId}".`);
      continue;
    }
    for (let i = 0; i < count; i++) owned.push(cardId);
  }
  const collection = collectionOf(owned);
  const activeDeck = repairDeck(profile.activeDeck, collection, known, notes);
  return { profile: { collection, activeDeck }, status: notes.length > 0 ? 'repaired' : 'loaded', notes };
}

/** Keeps the deck entries that are known cards and within the owned copies, in order. */
function repairDeck(entries: readonly unknown[], collection: Collection, known: ReadonlySet<string>, notes: string[]): CardId[] {
  const deck: CardId[] = [];
  for (const entry of entries) {
    if (typeof entry !== 'string' || !known.has(entry)) {
      notes.push(`Dropped unknown card "${String(entry)}" from the active deck.`);
      continue;
    }
    if ((deckCounts(deck).get(entry) ?? 0) >= ownedCount(collection, entry)) {
      notes.push(`Dropped an unowned copy of "${entry}" from the active deck.`);
      continue;
    }
    deck.push(entry);
  }
  return deck;
}

function unreadable(note: string): LoadResult {
  return { profile: startingProfile(), status: 'unreadable', notes: [note] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
