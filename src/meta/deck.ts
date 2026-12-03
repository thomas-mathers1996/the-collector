import {
  assertNever,
  describeSizeRange,
  RULES,
  validateDeck,
  type CardDefinition,
  type CardGroup,
  type CardId,
  type CardType,
  type DeckProblem,
  type Rules,
} from '../engine';
import { ownedCount, type Collection } from './collection';

/**
 * Building the player's deck from their collection (GDD §5, "Deckbuilder").
 * A deck is a plain list of card ids. Edits never break the copy limits or
 * use more copies than are owned, but a deck may be saved incomplete:
 * `validatePlayerDeck` is what refuses it before a duel.
 */

export type PlayerDeckProblem = DeckProblem | { kind: 'not_enough_owned'; cardId: CardId; inDeck: number; owned: number };

export type AddRefusal = 'unknown_card' | 'not_owned' | 'all_copies_in_deck' | 'copy_limit' | 'deck_full';

export type DeckEdit = { ok: true; deck: CardId[] } | { ok: false; reason: AddRefusal | 'not_in_deck' };

export function countInDeck(deck: readonly CardId[], cardId: CardId): number {
  let count = 0;
  for (const id of deck) if (id === cardId) count++;
  return count;
}

/** Copies per card id, in the order the cards first appear. */
export function deckCounts(deck: readonly CardId[]): Map<CardId, number> {
  const counts = new Map<CardId, number>();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

/** The copy limit for one card: Powers have their own (GDD §5 loop guards). */
export function copyLimit(card: CardDefinition, rules: Rules = RULES): number {
  return card.type === 'power' ? rules.maxCopiesPerPower : rules.maxCopiesPerCard;
}

/** Why one more copy of this card can't go in the deck, or null if it can. */
export function addRefusal(deck: readonly CardId[], cardId: CardId, collection: Collection, catalog: readonly CardDefinition[], rules: Rules = RULES): AddRefusal | null {
  const card = catalog.find((c) => c.id === cardId);
  if (card === undefined) return 'unknown_card';
  const owned = ownedCount(collection, cardId);
  if (owned === 0) return 'not_owned';
  const inDeck = countInDeck(deck, cardId);
  if (inDeck >= copyLimit(card, rules)) return 'copy_limit';
  if (inDeck >= owned) return 'all_copies_in_deck';
  if (deck.length >= rules.maxDeckSize) return 'deck_full';
  return null;
}

export function addToDeck(deck: readonly CardId[], cardId: CardId, collection: Collection, catalog: readonly CardDefinition[], rules: Rules = RULES): DeckEdit {
  const refusal = addRefusal(deck, cardId, collection, catalog, rules);
  return refusal === null ? { ok: true, deck: [...deck, cardId] } : { ok: false, reason: refusal };
}

/** Removes one copy (the last one added). */
export function removeFromDeck(deck: readonly CardId[], cardId: CardId): DeckEdit {
  const index = deck.lastIndexOf(cardId);
  if (index === -1) return { ok: false, reason: 'not_in_deck' };
  return { ok: true, deck: [...deck.slice(0, index), ...deck.slice(index + 1)] };
}

/**
 * Every reason this deck can't be taken into a duel: the engine's deck rules
 * plus ownership. An empty list means it is ready.
 */
export function validatePlayerDeck(deck: readonly CardId[], collection: Collection, catalog: readonly CardDefinition[], rules: Rules = RULES): PlayerDeckProblem[] {
  const problems: PlayerDeckProblem[] = validateDeck(deck, catalog, rules);
  const known = new Set(catalog.map((c) => c.id));
  for (const [cardId, inDeck] of [...deckCounts(deck)].sort(([a], [b]) => a.localeCompare(b))) {
    const owned = ownedCount(collection, cardId);
    if (known.has(cardId) && inDeck > owned) problems.push({ kind: 'not_enough_owned', cardId, inDeck, owned });
  }
  return problems;
}

/** Problems that saving the deck must not allow (everything except the deck size, which may be unfinished). */
export function isSaveBlocking(problem: PlayerDeckProblem): boolean {
  return problem.kind !== 'wrong_size';
}

export function describePlayerDeckProblem(problem: PlayerDeckProblem, catalog: readonly CardDefinition[]): string {
  const name = (cardId: CardId): string => catalog.find((c) => c.id === cardId)?.name ?? cardId;
  switch (problem.kind) {
    case 'wrong_size':
      return `The deck has ${problem.size} cards; ${describeSizeRange(problem.min, problem.max)}.`;
    case 'unknown_card':
      return `Unknown card "${problem.cardId}".`;
    case 'too_many_copies':
      return `${problem.count} copies of ${name(problem.cardId)}; the limit is ${problem.max}.`;
    case 'not_enough_owned':
      return `${problem.inDeck} copies of ${name(problem.cardId)} in the deck, but you own ${problem.owned}.`;
    default:
      return assertNever(problem, 'player deck problem');
  }
}

export function describeAddRefusal(reason: AddRefusal | 'not_in_deck', rules: Rules = RULES): string {
  switch (reason) {
    case 'unknown_card':
      return 'That card does not exist.';
    case 'not_owned':
      return "You don't own this card yet.";
    case 'all_copies_in_deck':
      return 'Every copy you own is already in the deck.';
    case 'copy_limit':
      return 'The deck already has the most copies allowed.';
    case 'deck_full':
      return `The deck is full (${rules.maxDeckSize} cards).`;
    case 'not_in_deck':
      return 'That card is not in the deck.';
    default:
      return assertNever(reason, 'deck edit refusal');
  }
}

export interface DeckStats {
  size: number;
  /** Cards per energy cost, from 0 up to the highest cost in the catalogue. */
  curve: number[];
  averageCost: number;
  groups: Record<CardGroup, number>;
  types: Record<CardType, number>;
}

export function deckStats(deck: readonly CardId[], catalog: readonly CardDefinition[]): DeckStats {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const highestCost = Math.max(0, ...catalog.map((c) => c.cost));
  const curve = Array.from({ length: highestCost + 1 }, () => 0);
  const groups: Record<CardGroup, number> = { neutral: 0, poison: 0, fortress: 0, spellcasting: 0 };
  const types: Record<CardType, number> = { attack: 0, skill: 0, power: 0 };
  let totalCost = 0;
  let known = 0;
  for (const cardId of deck) {
    const card = byId.get(cardId);
    if (card === undefined) continue;
    known++;
    totalCost += card.cost;
    curve[card.cost] = (curve[card.cost] ?? 0) + 1;
    groups[card.group]++;
    types[card.type]++;
  }
  return { size: deck.length, curve, averageCost: known === 0 ? 0 : totalCost / known, groups, types };
}
