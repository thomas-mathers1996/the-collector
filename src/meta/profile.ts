import { RULES, type CardDefinition, type CardId, type Rules } from '../engine';
import { CARDS } from '../content/cards';
import { STARTER_DECK } from '../content/decks';
import { addCards, collectionOf, type Collection } from './collection';
import { isSaveBlocking, validatePlayerDeck, type PlayerDeckProblem } from './deck';

/**
 * The player's progress outside a duel. Phase 3 holds the collection and the
 * one active deck (GDD §5: "saving one active deck"); coins, unlocks and
 * stats join it in later phases. Plain JSON, never changed in place.
 */
export interface Profile {
  collection: Collection;
  activeDeck: readonly CardId[];
}

/** GDD §7: a new player owns the starter deck's cards, and that deck is active. */
export function startingProfile(): Profile {
  return { collection: collectionOf(STARTER_DECK.cards), activeDeck: [...STARTER_DECK.cards] };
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
