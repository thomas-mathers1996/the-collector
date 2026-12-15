/**
 * Everything outside a duel (GDD §8 "Collection and decks", "Economy" and
 * "Progression"). Pure TypeScript like the engine: plain data in, new data out.
 * Code outside src/meta imports it through this file.
 */
export * from './cup';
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
export { ECONOMY, packSize } from './economy';
export type { Economy } from './economy';
export { activeDeckProblems, grantCards, isRivalUnlocked, rivalRecord, saveActiveDeck, startingProfile, withRoom } from './profile';
export type { OpenMatch, Profile, RivalRecord, SaveDeckResult } from './profile';
export { beginMatch, matchMode, MY_DECK_ID, settleMatch, unlockAllRivals } from './matches';
export type { BeginMatchResult, MatchChoice, MatchMode, MatchOutcome, MatchReward, PracticeReason, SettleMatchResult } from './matches';
export { buyPack, grantCoins, grantPacks, openPack } from './packs';
export type { BuyPackResult, OpenPackResult, PackCard } from './packs';
export { isChampionDefeated, profileStats, rivalLadder } from './progress';
export type { LadderStep, ProfileStats } from './progress';
export { addFavorite, describeFavoriteRefusal, DISPLAY_SLOTS, keepOwnedFavorites, removeFavorite, sleep } from './display';
export type { AddFavoriteResult, FavoriteRefusal } from './display';
export { PRESET_RANDOM_CARDS, presetProfile } from './presets';
export type { CollectionPreset } from './presets';
export { loadProfile, SAVE_VERSION, serializeProfile } from './save';
export type { LoadResult, LoadStatus, SaveFileV4 } from './save';
export { DEFAULT_SETTINGS, loadSettings, serializeSettings, SETTINGS_VERSION, VOLUME_STEPS, withVolume } from './settings';
export type { Settings } from './settings';
