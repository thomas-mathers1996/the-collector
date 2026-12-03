/**
 * Everything outside a duel (GDD §8 "Collection and decks"; later economy and
 * progression). Pure TypeScript like the engine: plain data in, new data out.
 * Code outside src/meta imports it through this file.
 */
export { addCards, collectionOf, distinctOwned, EMPTY_COLLECTION, ownedCount, totalCopies } from './collection';
export type { Collection } from './collection';
export {
  addRefusal,
  addToDeck,
  copyLimit,
  countInDeck,
  deckCounts,
  deckStats,
  describeAddRefusal,
  describePlayerDeckProblem,
  isSaveBlocking,
  removeFromDeck,
  validatePlayerDeck,
} from './deck';
export type { AddRefusal, DeckEdit, DeckStats, PlayerDeckProblem } from './deck';
export { activeDeckProblems, grantCards, saveActiveDeck, startingProfile } from './profile';
export type { Profile, SaveDeckResult } from './profile';
