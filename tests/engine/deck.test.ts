import { describe, expect, it } from 'vitest';
import { describeDeckProblem, RULES, validateDeck, type DeckProblem } from '../../src/engine';
import { TEST_CARDS } from './helpers';

const fifteen = (cards: string[]): string[] => {
  const deck = [...cards];
  const fillers = ['strike', 'big_hit', 'zap', 'guard', 'mend', 'toxin', 'study', 'jab_guard', 'finisher'];
  for (const filler of fillers) {
    while (deck.length < 15 && deck.filter((c) => c === filler).length < 2) deck.push(filler);
  }
  return deck;
};

describe('validateDeck', () => {
  it('accepts a legal deck', () => {
    expect(validateDeck(fifteen([]), TEST_CARDS)).toEqual([]);
  });

  it('requires exactly the deck size', () => {
    expect(validateDeck(fifteen([]).slice(0, 14), TEST_CARDS)).toEqual([{ kind: 'wrong_size', size: 14, min: 15, max: 15 }]);
    expect(validateDeck([...fifteen([]), 'zap'], TEST_CARDS)).toContainEqual({ kind: 'wrong_size', size: 16, min: 15, max: 15 });
  });

  it('accepts any size in a range and reports both ends when outside it', () => {
    const rules = { ...RULES, minDeckSize: 15, maxDeckSize: 17 };
    const legal = fifteen([]);
    expect(validateDeck(legal, TEST_CARDS, rules)).toEqual([]);
    expect(validateDeck([...legal, 'idol', 'idol'], TEST_CARDS, rules)).toEqual([]);
    expect(validateDeck(legal.slice(0, 14), TEST_CARDS, rules)).toEqual([{ kind: 'wrong_size', size: 14, min: 15, max: 17 }]);
    expect(validateDeck([...legal, 'idol', 'idol', 'strike'], TEST_CARDS, rules)).toEqual([{ kind: 'wrong_size', size: 18, min: 15, max: 17 }]);
    expect(describeDeckProblem({ kind: 'wrong_size', size: 18, min: 15, max: 17 })).toBe('The deck has 18 cards; it needs 15 to 17.');
  });

  it('the default rules ask for exactly 15 cards (GDD §5)', () => {
    expect([RULES.minDeckSize, RULES.maxDeckSize]).toEqual([15, 15]);
  });

  it('allows three copies of a card but not four', () => {
    expect(validateDeck(fifteen(['strike', 'strike', 'strike']), TEST_CARDS)).toEqual([]);
    const deck = fifteen(['strike', 'strike', 'strike', 'strike']);
    expect(validateDeck(deck, TEST_CARDS)).toEqual([{ kind: 'too_many_copies', cardId: 'strike', count: 4, max: 3 }]);
  });

  it('allows two copies of a power but not three', () => {
    expect(validateDeck(fifteen(['idol', 'idol']), TEST_CARDS)).toEqual([]);
    expect(validateDeck(fifteen(['idol', 'idol', 'idol']), TEST_CARDS)).toEqual([
      { kind: 'too_many_copies', cardId: 'idol', count: 3, max: 2 },
    ]);
  });

  it('rejects unknown cards', () => {
    expect(validateDeck(fifteen(['mystery']), TEST_CARDS)).toEqual([{ kind: 'unknown_card', cardId: 'mystery' }]);
  });

  it('reports every problem, in a stable order', () => {
    const deck = ['zap', 'zap', 'zap', 'zap', 'mystery', 'idol', 'idol', 'idol'];
    expect(validateDeck(deck, TEST_CARDS)).toEqual([
      { kind: 'wrong_size', size: 8, min: 15, max: 15 },
      { kind: 'too_many_copies', cardId: 'idol', count: 3, max: 2 },
      { kind: 'unknown_card', cardId: 'mystery' },
      { kind: 'too_many_copies', cardId: 'zap', count: 4, max: 3 },
    ]);
  });

  it('follows the rules it is given', () => {
    const rules = { ...RULES, minDeckSize: 3, maxDeckSize: 3, maxCopiesPerCard: 1 };
    expect(validateDeck(['zap', 'zap', 'strike'], TEST_CARDS, rules)).toEqual([
      { kind: 'too_many_copies', cardId: 'zap', count: 2, max: 1 },
    ]);
  });

  it('describes each problem in words', () => {
    const problems: DeckProblem[] = [
      { kind: 'wrong_size', size: 14, min: 15, max: 15 },
      { kind: 'unknown_card', cardId: 'mystery' },
      { kind: 'too_many_copies', cardId: 'zap', count: 4, max: 3 },
    ];
    expect(problems.map(describeDeckProblem)).toEqual([
      'The deck has 14 cards; it needs exactly 15.',
      'Unknown card "mystery".',
      '4 copies of "zap"; the limit is 3.',
    ]);
  });
});
