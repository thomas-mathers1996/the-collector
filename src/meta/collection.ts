import type { CardDefinition, CardId } from '../engine';

/**
 * Owned copies per card id (GDD §7). Cards that are not listed are not owned.
 * Plain JSON, so it can be saved as it is; keys are kept sorted and every
 * count is a whole number above zero.
 */
export type Collection = Readonly<Record<CardId, number>>;

export const EMPTY_COLLECTION: Collection = {};

export function ownedCount(collection: Collection, cardId: CardId): number {
  return collection[cardId] ?? 0;
}

/** Adds one copy per entry (duplicates add more copies). Used for the starting cards, packs and dev presets. */
export function addCards(collection: Collection, cards: readonly CardId[]): Collection {
  const counts: Record<CardId, number> = { ...collection };
  for (const cardId of cards) counts[cardId] = (counts[cardId] ?? 0) + 1;
  return normalise(counts);
}

/** A collection holding exactly these cards. */
export function collectionOf(cards: readonly CardId[]): Collection {
  return addCards(EMPTY_COLLECTION, cards);
}

/** Total copies owned. */
export function totalCopies(collection: Collection): number {
  return Object.values(collection).reduce((sum, count) => sum + count, 0);
}

/** How many of the catalogue's cards are owned at least once (GDD §7: "distinct cards collected out of 24"). */
export function distinctOwned(collection: Collection, catalog: readonly CardDefinition[]): number {
  return catalog.filter((card) => ownedCount(collection, card.id) > 0).length;
}

/** Sorted keys, positive whole counts only. */
function normalise(counts: Readonly<Record<CardId, number>>): Collection {
  const result: Record<CardId, number> = {};
  for (const cardId of Object.keys(counts).sort()) {
    const count = counts[cardId] ?? 0;
    if (Number.isInteger(count) && count > 0) result[cardId] = count;
  }
  return result;
}
