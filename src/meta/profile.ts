import { RULES, seedRng, type CardDefinition, type CardId, type RngState, type Rules } from '../engine';
import { CARDS } from '../content/cards';
import { STARTER_DECK } from '../content/decks';
import { RIVALS, type RivalDefinition } from '../content/rivals';
import { DEFAULT_LAYOUT, type RoomLayout } from '../content/roomLayout';
import { addCards, collectionOf, type Collection } from './collection';
import { isSaveBlocking, validatePlayerDeck, type PlayerDeckProblem } from './deck';
import { ECONOMY, type Economy } from './economy';

/** Wins and losses against one rival, counted from real matches only. */
export interface RivalRecord {
  wins: number;
  losses: number;
}

/** A real match that has started and not been settled yet (milestone 4.2 settles it exactly once). */
export interface OpenMatch {
  id: number;
  rivalId: string;
}

/**
 * The player's progress outside a duel, as plain JSON that is never changed
 * in place. GDD §5 and §7: the collection, one active deck, coins, unopened
 * boosters, rival unlocks and stats.
 *
 * - `unlockedRivals` lists rival ids in ladder order. The first rival is
 *   always unlocked; beating a rival unlocks the next (GDD §6).
 * - `rivalRecords` has an entry only for rivals that have a result.
 * - `packRng` is the seeded RNG for opening boosters. It lives in the save,
 *   so reloading the page cannot reroll a pack.
 * - `openMatch` is never kept across a reload: a match left unfinished earns
 *   nothing and records no loss.
 * - `favorites` are the owned cards on the display cabinet's shelves, in
 *   shelf order, each at most once (GDD §3).
 * - `day` is the day counter, starting at 1; the bed advances it (GDD §3).
 * - `room` is where each piece of furniture stands, in placement cells
 *   (docs/ROOM_PLACEMENT_PLAN.md); `src/world` checks every change to it.
 */
export interface Profile {
  collection: Collection;
  activeDeck: readonly CardId[];
  coins: number;
  unopenedPacks: number;
  unlockedRivals: readonly string[];
  rivalRecords: Readonly<Record<string, RivalRecord>>;
  packRng: RngState;
  nextMatchId: number;
  openMatch: OpenMatch | null;
  favorites: readonly CardId[];
  day: number;
  room: RoomLayout;
}

/**
 * GDD §7: a new player owns the starter deck's cards with that deck active,
 * zero coins and one free booster, and can challenge the first rival.
 * `packSeed` seeds the booster RNG; the game layer passes a random one.
 */
export function startingProfile(packSeed = 1, rivals: readonly RivalDefinition[] = RIVALS, economy: Economy = ECONOMY): Profile {
  return {
    collection: collectionOf(STARTER_DECK.cards),
    activeDeck: [...STARTER_DECK.cards],
    coins: economy.startingCoins,
    unopenedPacks: economy.startingPacks,
    unlockedRivals: rivals.slice(0, 1).map((r) => r.id),
    rivalRecords: {},
    packRng: seedRng(packSeed),
    nextMatchId: 1,
    openMatch: null,
    favorites: [],
    day: 1,
    room: DEFAULT_LAYOUT,
  };
}

export function grantCards(profile: Profile, cards: readonly CardId[]): Profile {
  return { ...profile, collection: addCards(profile.collection, cards) };
}

export type SaveDeckResult = { ok: true; profile: Profile } | { ok: false; problems: PlayerDeckProblem[] };

/**
 * Makes `deck` the active deck. An unfinished deck (wrong size) may be saved,
 * but not one that breaks a copy limit, uses unowned copies or unknown cards.
 */
export function saveActiveDeck(profile: Profile, deck: readonly CardId[], catalog: readonly CardDefinition[] = CARDS, rules: Rules = RULES): SaveDeckResult {
  const problems = validatePlayerDeck(deck, profile.collection, catalog, rules).filter(isSaveBlocking);
  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, profile: { ...profile, activeDeck: [...deck] } };
}

/** Everything stopping the active deck from going into a duel (GDD §5: "reject incomplete or illegal decks"). */
export function activeDeckProblems(profile: Profile, catalog: readonly CardDefinition[] = CARDS, rules: Rules = RULES): PlayerDeckProblem[] {
  return validatePlayerDeck(profile.activeDeck, profile.collection, catalog, rules);
}

export function isRivalUnlocked(profile: Profile, rivalId: string): boolean {
  return profile.unlockedRivals.includes(rivalId);
}

export function rivalRecord(profile: Profile, rivalId: string): RivalRecord {
  return profile.rivalRecords[rivalId] ?? { wins: 0, losses: 0 };
}

/** Replaces the room's layout (the decorate screen checks it with `src/world` first). */
export function withRoom(profile: Profile, room: RoomLayout): Profile {
  return { ...profile, room };
}
