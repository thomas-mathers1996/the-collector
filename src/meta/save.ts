import type { CardDefinition, CardId } from '../engine';
import { CARDS, RETIRED_CARDS } from '../content/cards';
import { RIVALS, type RivalDefinition } from '../content/rivals';
import { collectionOf, ownedCount, type Collection } from './collection';
import { deckCounts } from './deck';
import { DISPLAY_SLOTS } from './display';
import { startingProfile, type Profile, type RivalRecord } from './profile';
import { FURNITURE_DEFS, furnitureDef, INTERACTABLE_IDS, slotsFor, turnsOf, type FurnitureId, type Turn } from '../content/furniture';
import { DEFAULT_LAYOUT, NEW_PIECE_PARTNERS, type PlacedPiece, type RoomLayout } from '../content/roomLayout';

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
 * - 3 (Phase 5): adds the display cabinet's favourites and the day counter.
 *   A version 2 save keeps everything, with an empty cabinet on day 1.
 * - 4 (decorating): adds the room's layout (`room`). Older saves keep
 *   everything and get the default room.
 */
export const SAVE_VERSION = 4;

export interface SaveFileV4 {
  version: 4;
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
  const file: SaveFileV4 = {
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
      favorites: [...profile.favorites],
      day: profile.day,
      room: { placed: profile.room.placed.map((p) => ({ ...p })), stored: [...profile.room.stored], nextUid: profile.room.nextUid },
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
  retired: Readonly<Record<CardId, CardId>> = RETIRED_CARDS,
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
  if (version !== 1 && version !== 2 && version !== 3 && version !== SAVE_VERSION) return unreadable(`Unknown save version ${String(version)}.`);
  const saved = data.profile;
  if (!isRecord(saved) || !isRecord(saved.collection) || !Array.isArray(saved.activeDeck)) {
    return unreadable('The save has no collection or active deck.');
  }

  const notes: string[] = [];
  const known = new Set(catalog.map((c) => c.id));
  const converted: string[] = [];
  const replacement = (cardId: string): string => (known.has(cardId) ? cardId : (retired[cardId] ?? cardId));
  const collection = repairCollection(convertCollection(saved.collection, replacement, converted), known, notes);
  const activeDeck = repairDeck((saved.activeDeck as unknown[]).map((entry) => (typeof entry === 'string' ? replacement(entry) : entry)), collection, known, notes);
  const savedFavorites = saved.favorites;
  const withFavorites = Array.isArray(savedFavorites) ? { ...saved, favorites: convertFavorites(savedFavorites, replacement) } : saved;
  const progress = version === 1 ? fresh : repairProgress(saved, fresh, rivals, notes);
  const display = version >= 3 ? repairDisplay(withFavorites, collection, known, fresh, notes) : { favorites: fresh.favorites, day: fresh.day };
  const room = version === SAVE_VERSION ? repairLayout(saved.room, fresh.room, notes) : fresh.room;
  const profile: Profile = { ...progress, ...display, room, collection, activeDeck, openMatch: null };

  const upgradedFrom = version === SAVE_VERSION ? null : version;
  // Retired cards turned into their replacements are an upgrade, not damage: the save is written back at once.
  const status: LoadStatus = notes.length > 0 ? 'repaired' : upgradedFrom !== null || converted.length > 0 ? 'upgraded' : 'loaded';
  return { profile, status, notes: [...converted, ...notes], upgradedFrom };
}

/** Moves the copies of retired cards onto the cards that replaced them (`RETIRED_CARDS`). */
function convertCollection(saved: Record<string, unknown>, replacement: (cardId: string) => string, converted: string[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [cardId, count] of Object.entries(saved)) {
    const target = replacement(cardId);
    if (target === cardId) {
      result[cardId] = typeof result[cardId] === 'number' && isCount(count) ? result[cardId] + count : count;
      continue;
    }
    if (!isCount(count)) {
      result[cardId] = count; // left for repairCollection to report
      continue;
    }
    converted.push(`Retired card "${cardId}": ${count} ${count === 1 ? 'copy' : 'copies'} became "${target}".`);
    const before = result[target];
    result[target] = (isCount(before) ? before : 0) + count;
  }
  return result;
}

/**
 * Turns retired favourites into their replacements. A converted card that is
 * already on display is dropped quietly, so the conversion never counts as damage.
 */
function convertFavorites(entries: readonly unknown[], replacement: (cardId: string) => string): unknown[] {
  const result: unknown[] = [];
  for (const entry of entries) {
    if (typeof entry !== 'string' || replacement(entry) === entry) {
      result.push(entry);
      continue;
    }
    const target = replacement(entry);
    if (!result.includes(target) && !entries.includes(target)) result.push(target);
  }
  return result;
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

/** The version 3 fields: owned, known, distinct favourites up to the cabinet's size, and a day of at least 1. */
function repairDisplay(
  saved: Record<string, unknown>,
  collection: Collection,
  known: ReadonlySet<string>,
  fresh: Profile,
  notes: string[],
): Pick<Profile, 'favorites' | 'day'> {
  const favorites: CardId[] = [];
  if (!Array.isArray(saved.favorites)) {
    notes.push('Reset the display cabinet.');
  } else {
    for (const entry of saved.favorites as unknown[]) {
      if (typeof entry !== 'string' || !known.has(entry)) notes.push(`Dropped unknown card "${String(entry)}" from the display.`);
      else if (ownedCount(collection, entry) === 0) notes.push(`Dropped unowned card "${entry}" from the display.`);
      else if (favorites.includes(entry)) notes.push(`Dropped a second "${entry}" from the display.`);
      else if (favorites.length >= DISPLAY_SLOTS) notes.push(`Dropped "${entry}" from the display: it holds ${DISPLAY_SLOTS} cards.`);
      else favorites.push(entry);
    }
  }
  const day = saved.day;
  const validDay = isCount(day) && day >= 1;
  if (!validDay) notes.push('Reset a bad value for day.');
  return { favorites, day: validDay ? day : fresh.day };
}

/**
 * The version 4 field: the room's layout, checked for shape only (known
 * pieces, whole cells, unique ids, every piece with a job placed once). The
 * placement rules live in `src/world`, which `meta` may not import; the game
 * layer checks them after loading (`layoutProblems`) and falls back to the
 * default room if they fail. A layout with a bad shape is replaced whole.
 */
function repairLayout(saved: unknown, fallback: RoomLayout, notes: string[]): RoomLayout {
  const reset = (why: string): RoomLayout => {
    notes.push(`Reset the room's furniture (${why}).`);
    return fallback;
  };
  if (!isRecord(saved) || !Array.isArray(saved.placed) || !Array.isArray(saved.stored) || !isCount(saved.nextUid)) return reset('missing');
  const known = new Set<string>(FURNITURE_DEFS.map((d) => d.id));
  const placed: PlacedPiece[] = [];
  for (const entry of saved.placed as unknown[]) {
    if (!isRecord(entry) || !isCount(entry.uid) || !isCount(entry.x) || !isCount(entry.y) || typeof entry.def !== 'string' || !known.has(entry.def)) return reset('a bad piece');
    if (entry.uid >= saved.nextUid || placed.some((p) => p.uid === entry.uid)) return reset('a repeated id');
    const piece: PlacedPiece = { uid: entry.uid, def: entry.def as FurnitureId, x: entry.x, y: entry.y };
    if (entry.on !== undefined) {
      // Checked against its host below, once every piece is read.
      if (!isRecord(entry.on) || !isCount(entry.on.uid) || !isCount(entry.on.slot)) return reset('a bad piece');
      piece.on = { uid: entry.on.uid, slot: entry.on.slot };
    }
    if (entry.turn !== undefined) {
      // A turn the piece has no sprite for is a bad piece; 'down' is the default and stays left out.
      if (typeof entry.turn !== 'string' || !turnsOf(furnitureDef(piece.def)).includes(entry.turn as Turn)) return reset('a bad piece');
      if (entry.turn !== 'down') piece.turn = entry.turn as Turn;
    }
    placed.push(piece);
  }
  // A piece on top of another needs a host with that slot, one piece per slot; only such pieces stand on others.
  for (const piece of placed) {
    const onTop = furnitureDef(piece.def).kind === 'onTop';
    const on = piece.on;
    if (onTop !== (on !== undefined)) return reset('a bad piece');
    if (on === undefined) continue;
    const host = placed.find((p) => p.uid === on.uid);
    if (host === undefined || host.on !== undefined || slotsFor(furnitureDef(host.def), host.turn ?? 'down')[on.slot] === undefined) return reset('a bad piece');
    if (placed.some((p) => p !== piece && p.on?.uid === on.uid && p.on.slot === on.slot)) return reset('a bad piece');
  }
  const stored: FurnitureId[] = [];
  for (const entry of saved.stored as unknown[]) {
    if (typeof entry !== 'string' || !known.has(entry)) return reset('a bad stored piece');
    stored.push(entry as FurnitureId);
  }
  addNewPieces(placed, stored, saved.nextUid);
  for (const id of INTERACTABLE_IDS) {
    if (placed.filter((p) => p.def === id).length !== 1 || stored.includes(id)) return reset(`the ${id} is missing`);
  }
  return { placed, stored, nextUid: placed.length === 0 ? saved.nextUid : Math.max(saved.nextUid, ...placed.map((p) => p.uid + 1)) };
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

/**
 * A piece of the default room that a save has neither placed nor stored came
 * with an update (the lamp, 2026-12-08, used to be part of the nightstand's
 * picture). It goes where the default room has it when that spot is free (on
 * top of the same kind of piece), otherwise into storage. Changes `placed`
 * and `stored`; no note, since nothing of the player's was lost.
 */
/** Whether two standing pieces' footprints share a cell (the placement rules proper live in `world`). */
function standsOn(a: PlacedPiece, b: PlacedPiece): boolean {
  const cells = (p: PlacedPiece): { x: number; y: number; w: number; h: number } | null => {
    const def = furnitureDef(p.def);
    if (p.on !== undefined || (def.kind !== 'free' && def.kind !== 'backWall' && def.kind !== 'corner')) return null;
    const sideways = p.turn === 'left' || p.turn === 'right';
    return { x: p.x, y: p.y, w: sideways ? def.footprint.h : def.footprint.w, h: sideways ? def.footprint.w : def.footprint.h };
  };
  const r = cells(a);
  const q = cells(b);
  return r !== null && q !== null && r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h;
}

function addNewPieces(placed: PlacedPiece[], stored: FurnitureId[], nextUid: number): void {
  let uid = Math.max(nextUid, ...placed.map((p) => p.uid + 1));
  for (const piece of DEFAULT_LAYOUT.placed) {
    if (placed.some((p) => p.def === piece.def) || stored.includes(piece.def)) continue;
    const on = piece.on;
    const defaultHost = on === undefined ? undefined : DEFAULT_LAYOUT.placed.find((p) => p.uid === on.uid);
    const host = defaultHost === undefined ? undefined : placed.find((p) => p.def === defaultHost.def && p.on === undefined);
    const fits = (h: PlacedPiece, slot: number): boolean =>
      slotsFor(furnitureDef(h.def), h.turn ?? 'down')[slot] !== undefined && !placed.some((p) => p.on?.uid === h.uid && p.on.slot === slot);
    const partnerRule = NEW_PIECE_PARTNERS[piece.def];
    const partner = partnerRule === undefined ? undefined : placed.find((p) => p.def === partnerRule.partner && p.on === undefined && (p.turn ?? 'down') === 'down');
    const besidePartner = partnerRule === undefined || partner === undefined ? undefined : { uid, def: piece.def, x: partner.x + partnerRule.dx, y: partner.y + partnerRule.dy };
    if (besidePartner !== undefined && !placed.some((p) => standsOn(p, besidePartner))) {
      placed.push(besidePartner);
      uid += 1;
    } else if (host !== undefined && on !== undefined && fits(host, on.slot)) {
      placed.push({ uid, def: piece.def, x: 0, y: 0, on: { uid: host.uid, slot: on.slot } });
      uid += 1;
    } else {
      stored.push(piece.def);
    }
  }
}
