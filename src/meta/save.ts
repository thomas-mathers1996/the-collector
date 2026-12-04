import type { CardDefinition, CardId } from '../engine';
import { CARDS } from '../content/cards';
import { RIVALS, type RivalDefinition } from '../content/rivals';
import { collectionOf, ownedCount, type Collection } from './collection';
import { deckCounts } from './deck';
import { startingProfile, type Profile, type RivalRecord } from './profile';

/**
 * The local save (GDD §8: versioned, safe with missing or invalid data).
 * This module only turns a profile into text and back; the game layer does
 * the storage.
 *
 * Version history:
 * - 1 (Phase 3): the collection and the active deck.
 * - 2 (Phase 4): adds coins, unopened boosters, rival unlocks and records,
 *   the booster RNG and the match counter. A version 1 save keeps its cards
 *   and deck and gets a new player's coins, booster and unlocks.
 */
export const SAVE_VERSION = 2;

export interface SaveFileV2 {
  version: 2;
  profile: Profile;
}

/**
 * What loading found:
 * - `new`: no save yet, so a starting profile.
 * - `loaded`: the save as it was.
 * - `upgraded`: an older save version, brought up to date (see `upgradedFrom`).
 * - `repaired`: the save, minus parts that no longer make sense (see `notes`).
 * - `unreadable`: not a save this version understands, so a starting profile.
 *   The caller should keep the old text somewhere before overwriting it.
 *
 * A save that is both upgraded and repaired reports `repaired`, with
 * `upgradedFrom` still set.
 */
export type LoadStatus = 'new' | 'loaded' | 'upgraded' | 'repaired' | 'unreadable';

export interface LoadResult {
  profile: Profile;
  status: LoadStatus;
  notes: string[];
  upgradedFrom: number | null;
}

/** An unsettled match is never saved: leaving a duel by reloading earns nothing and records no loss. */
export function serializeProfile(profile: Profile): string {
  const file: SaveFileV2 = {
    version: SAVE_VERSION,
    profile: {
      collection: profile.collection,
      activeDeck: [...profile.activeDeck],
      coins: profile.coins,
      unopenedPacks: profile.unopenedPacks,
      unlockedRivals: [...profile.unlockedRivals],
      rivalRecords: profile.rivalRecords,
      packRng: profile.packRng,
      nextMatchId: profile.nextMatchId,
      openMatch: null,
    },
  };
  return JSON.stringify(file);
}

/**
 * Reads a save. `newSeed` seeds the booster RNG of any profile made here
 * (a new player, an unreadable or version 1 save, or a broken RNG state).
 */
export function loadProfile(
  text: string | null,
  catalog: readonly CardDefinition[] = CARDS,
  newSeed = 1,
  rivals: readonly RivalDefinition[] = RIVALS,
): LoadResult {
  const fresh = startingProfile(newSeed, rivals);
  if (text === null || text === '') return { profile: fresh, status: 'new', notes: [], upgradedFrom: null };
  const unreadable = (note: string): LoadResult => ({ profile: fresh, status: 'unreadable', notes: [note], upgradedFrom: null });

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return unreadable('The save is not valid JSON.');
  }
  if (!isRecord(data)) return unreadable('The save is not an object.');
  const version = data.version;
  if (version !== 1 && version !== SAVE_VERSION) return unreadable(`Unknown save version ${String(version)}.`);
  const saved = data.profile;
  if (!isRecord(saved) || !isRecord(saved.collection) || !Array.isArray(saved.activeDeck)) {
    return unreadable('The save has no collection or active deck.');
  }

  const notes: string[] = [];
  const known = new Set(catalog.map((c) => c.id));
  const collection = repairCollection(saved.collection, known, notes);
  const activeDeck = repairDeck(saved.activeDeck, collection, known, notes);
  const progress = version === 1 ? fresh : repairProgress(saved, fresh, rivals, notes);
  const profile: Profile = { ...progress, collection, activeDeck, openMatch: null };

  const upgradedFrom = version === SAVE_VERSION ? null : version;
  const status: LoadStatus = notes.length > 0 ? 'repaired' : upgradedFrom !== null ? 'upgraded' : 'loaded';
  return { profile, status, notes, upgradedFrom };
}

function repairCollection(saved: Record<string, unknown>, known: ReadonlySet<string>, notes: string[]): Collection {
  const owned: CardId[] = [];
  for (const [cardId, count] of Object.entries(saved)) {
    if (!known.has(cardId)) {
      notes.push(`Dropped unknown card "${cardId}" from the collection.`);
      continue;
    }
    if (!isCount(count)) {
      notes.push(`Dropped a bad count for "${cardId}".`);
      continue;
    }
    for (let i = 0; i < count; i++) owned.push(cardId);
  }
  return collectionOf(owned);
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

/** The version 2 fields. Anything missing or invalid falls back to a new player's value, with a note. */
function repairProgress(saved: Record<string, unknown>, fresh: Profile, rivals: readonly RivalDefinition[], notes: string[]): Profile {
  const count = (field: 'coins' | 'unopenedPacks' | 'nextMatchId', fallback: number, min = 0): number => {
    const value = saved[field];
    if (isCount(value) && value >= min) return value;
    notes.push(`Reset a bad value for ${field}.`);
    return fallback;
  };
  const coins = count('coins', fresh.coins);
  const unopenedPacks = count('unopenedPacks', fresh.unopenedPacks);
  const nextMatchId = count('nextMatchId', fresh.nextMatchId, 1);
  const unlockedRivals = repairUnlocks(saved.unlockedRivals, rivals, notes);
  const rivalRecords = repairRecords(saved.rivalRecords, rivals, notes);
  const packRng = saved.packRng;
  const validRng = typeof packRng === 'number' && Number.isInteger(packRng) && packRng >= 0 && packRng <= 0xffffffff;
  if (!validRng) notes.push('Reset the booster RNG.');

  return { ...fresh, coins, unopenedPacks, unlockedRivals, rivalRecords, packRng: validRng ? packRng : fresh.packRng, nextMatchId };
}

/** Known rival ids, in ladder order, always including the first rival. */
function repairUnlocks(saved: unknown, rivals: readonly RivalDefinition[], notes: string[]): string[] {
  const entries = Array.isArray(saved) ? (saved as unknown[]) : [];
  if (!Array.isArray(saved)) notes.push('Reset the unlocked rivals.');
  const known = new Set(rivals.map((r) => r.id));
  for (const entry of entries) {
    if (typeof entry !== 'string' || !known.has(entry)) notes.push(`Dropped unknown rival "${String(entry)}" from the unlocks.`);
  }
  return rivals.filter((r, i) => i === 0 || entries.includes(r.id)).map((r) => r.id);
}

/** Known rivals with whole, non-negative wins and losses; an all-zero record is left out. */
function repairRecords(saved: unknown, rivals: readonly RivalDefinition[], notes: string[]): Record<string, RivalRecord> {
  if (!isRecord(saved)) {
    notes.push('Reset the rival records.');
    return {};
  }
  const known = new Set(rivals.map((r) => r.id));
  const records: Record<string, RivalRecord> = {};
  for (const [rivalId, value] of Object.entries(saved)) {
    if (!known.has(rivalId)) {
      notes.push(`Dropped the record of unknown rival "${rivalId}".`);
      continue;
    }
    if (!isRecord(value) || !isCount(value.wins) || !isCount(value.losses)) {
      notes.push(`Dropped a bad record for "${rivalId}".`);
      continue;
    }
    if (value.wins + value.losses > 0) records[rivalId] = { wins: value.wins, losses: value.losses };
  }
  const ordered: Record<string, RivalRecord> = {};
  for (const rival of rivals) {
    const record = records[rival.id];
    if (record !== undefined) ordered[rival.id] = record;
  }
  return ordered;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
