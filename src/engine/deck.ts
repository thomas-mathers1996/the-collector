import { assertNever } from './assertNever';
import { RULES, type Rules } from './rules';
import type { CardDefinition, CardId } from './types';

export type DeckProblem =
  | { kind: 'wrong_size'; size: number; expected: number }
  | { kind: 'unknown_card'; cardId: CardId }
  | { kind: 'too_many_copies'; cardId: CardId; count: number; max: number };

/**
 * Checks a deck against the deck rules (GDD §4 and §5): exactly
 * `rules.deckSize` cards, all known, at most `maxCopiesPerPower` of each power
 * and `maxCopiesPerCard` of anything else. Returns every problem found, in a
 * stable order; an empty list means the deck is legal.
 */
export function validateDeck(
  deck: readonly CardId[],
  catalog: readonly CardDefinition[],
  rules: Rules = RULES,
): DeckProblem[] {
  const problems: DeckProblem[] = [];
  if (deck.length !== rules.deckSize) {
    problems.push({ kind: 'wrong_size', size: deck.length, expected: rules.deckSize });
  }

  const definitions = new Map(catalog.map((c) => [c.id, c]));
  const counts = new Map<CardId, number>();
  for (const cardId of deck) counts.set(cardId, (counts.get(cardId) ?? 0) + 1);

  for (const [cardId, count] of [...counts].sort(([a], [b]) => a.localeCompare(b))) {
    const definition = definitions.get(cardId);
    if (definition === undefined) {
      problems.push({ kind: 'unknown_card', cardId });
      continue;
    }
    const max = definition.type === 'power' ? rules.maxCopiesPerPower : rules.maxCopiesPerCard;
    if (count > max) problems.push({ kind: 'too_many_copies', cardId, count, max });
  }
  return problems;
}

export function describeDeckProblem(problem: DeckProblem): string {
  switch (problem.kind) {
    case 'wrong_size':
      return `The deck has ${problem.size} cards; it needs exactly ${problem.expected}.`;
    case 'unknown_card':
      return `Unknown card "${problem.cardId}".`;
    case 'too_many_copies':
      return `${problem.count} copies of "${problem.cardId}"; the limit is ${problem.max}.`;
    default:
      return assertNever(problem, 'deck problem');
  }
}
