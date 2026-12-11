import { describe, expect, it } from 'vitest';
import { CARDS } from '../../src/content/cards';
import { DECKS, STARTER_DECK } from '../../src/content/decks';
import { nextInt, RULES, seedRng, validateDeck, type CardId, type RngState } from '../../src/engine';
import {
  addRefusal,
  addToDeck,
  collectionOf,
  countInDeck,
  deckCounts,
  deckStats,
  describeAddRefusal,
  describePlayerDeckProblem,
  ownedCount,
  removeFromDeck,
  validatePlayerDeck,
  type AddRefusal,
  type Collection,
  type PlayerDeckProblem,
} from '../../src/meta';
import { deepFreeze } from '../engine/helpers';

const ALL_X3: Collection = collectionOf(CARDS.flatMap((c) => [c.id, c.id, c.id]));

function add(deck: readonly CardId[], cardId: CardId, collection: Collection = ALL_X3): CardId[] {
  const result = addToDeck(deck, cardId, collection, CARDS);
  if (!result.ok) throw new Error(`could not add ${cardId}: ${result.reason}`);
  return result.deck;
}

describe('deck edits', () => {
  it('adds a copy to the end without changing the input', () => {
    const deck = deepFreeze(['quick_jab']);
    expect(add(deck, 'spark')).toEqual(['quick_jab', 'spark']);
    expect(deck).toEqual(['quick_jab']);
  });

  it('removes the last copy added and refuses cards not in the deck', () => {
    const deck = deepFreeze(['quick_jab', 'spark', 'quick_jab']);
    expect(removeFromDeck(deck, 'quick_jab')).toEqual({ ok: true, deck: ['quick_jab', 'spark'] });
    expect(removeFromDeck(deck, 'guard_up')).toEqual({ ok: false, reason: 'not_in_deck' });
  });

  it('refuses cards that are unknown or not owned', () => {
    const collection = collectionOf(['quick_jab']);
    expect(addRefusal([], 'mystery', collection, CARDS)).toBe('unknown_card');
    expect(addRefusal([], 'spark', collection, CARDS)).toBe('not_owned');
    expect(addRefusal([], 'quick_jab', collection, CARDS)).toBeNull();
  });

  it('refuses more copies than are owned', () => {
    const collection = collectionOf(['quick_jab', 'quick_jab']);
    expect(addToDeck(['quick_jab', 'quick_jab'], 'quick_jab', collection, CARDS)).toEqual({ ok: false, reason: 'all_copies_in_deck' });
  });

  it('refuses copies past the limit, even when more are owned (GDD §5)', () => {
    const collection = collectionOf(Array.from({ length: 5 }, () => 'quick_jab'));
    expect(addRefusal(['quick_jab', 'quick_jab', 'quick_jab'], 'quick_jab', collection, CARDS)).toBe('copy_limit');
    const powers = collectionOf(['resonance', 'resonance', 'resonance']);
    expect(RULES.maxCopiesPerPower).toBe(2);
    expect(addRefusal(['resonance', 'resonance'], 'resonance', powers, CARDS)).toBe('copy_limit');
  });

  it('refuses a card once the deck is full', () => {
    let deck: CardId[] = [];
    for (const card of CARDS.filter((c) => c.type !== 'power')) {
      if (deck.length === RULES.maxDeckSize) break;
      deck = add(deck, card.id);
    }
    expect(deck.length).toBe(RULES.maxDeckSize);
    expect(addRefusal(deck, 'spark', ALL_X3, CARDS)).toBe('deck_full');
  });

  it('with a size range, fills up to the maximum and accepts any size from the minimum', () => {
    const rules = { ...RULES, minDeckSize: 15, maxDeckSize: 20 };
    let deck: CardId[] = [];
    for (const card of CARDS.filter((c) => c.type !== 'power')) {
      const result = addToDeck(deck, card.id, ALL_X3, CARDS, rules);
      if (!result.ok) break;
      deck = result.deck;
    }
    expect(deck.length).toBe(20);
    expect(addRefusal(deck, 'spark', ALL_X3, CARDS, rules)).toBe('deck_full');
    expect(describeAddRefusal('deck_full', rules)).toBe('The deck is full (20 cards).');
    expect(validatePlayerDeck(deck.slice(0, 15), ALL_X3, CARDS, rules)).toEqual([]);
    expect(validatePlayerDeck(deck.slice(0, 14), ALL_X3, CARDS, rules)).toEqual([{ kind: 'wrong_size', size: 14, min: 15, max: 20 }]);
  });

  it('counts copies in a deck', () => {
    const deck = ['quick_jab', 'spark', 'quick_jab'];
    expect(countInDeck(deck, 'quick_jab')).toBe(2);
    expect(countInDeck(deck, 'guard_up')).toBe(0);
    expect([...deckCounts(deck)]).toEqual([
      ['quick_jab', 2],
      ['spark', 1],
    ]);
  });

  it('describes every refusal', () => {
    const reasons: (AddRefusal | 'not_in_deck')[] = ['unknown_card', 'not_owned', 'all_copies_in_deck', 'copy_limit', 'deck_full', 'not_in_deck'];
    for (const reason of reasons) expect(describeAddRefusal(reason).length).toBeGreaterThan(5);
    expect(describeAddRefusal('deck_full')).toContain(String(RULES.maxDeckSize));
  });
});

describe('validatePlayerDeck', () => {
  it('accepts the starter deck with the starting collection', () => {
    expect(validatePlayerDeck(STARTER_DECK.cards, collectionOf(STARTER_DECK.cards), CARDS)).toEqual([]);
  });

  it('adds ownership problems to the engine deck rules', () => {
    const collection = collectionOf(['quick_jab']);
    const problems = validatePlayerDeck(['spark', 'quick_jab', 'quick_jab'], collection, CARDS);
    expect(problems).toEqual([
      { kind: 'wrong_size', size: 3, min: RULES.minDeckSize, max: RULES.maxDeckSize },
      { kind: 'not_enough_owned', cardId: 'quick_jab', inDeck: 2, owned: 1 },
      { kind: 'not_enough_owned', cardId: 'spark', inDeck: 1, owned: 0 },
    ]);
  });

  it('every rival and dev deck is legal for a player who owns every card three times', () => {
    for (const deck of DECKS) expect(validatePlayerDeck(deck.cards, ALL_X3, CARDS), deck.id).toEqual([]);
  });

  it('describes every problem with card names', () => {
    const problems: PlayerDeckProblem[] = [
      { kind: 'wrong_size', size: 3, min: 15, max: 15 },
      { kind: 'unknown_card', cardId: 'mystery' },
      { kind: 'too_many_copies', cardId: 'quick_jab', count: 4, max: 3 },
      { kind: 'not_enough_owned', cardId: 'spark', inDeck: 2, owned: 1 },
    ];
    expect(problems.map((p) => describePlayerDeckProblem(p, CARDS))).toEqual([
      'The deck has 3 cards; it needs exactly 15.',
      'Unknown card "mystery".',
      '4 copies of Quick Jab; the limit is 3.',
      '2 copies of Spark in the deck, but you own 1.',
    ]);
  });
});

describe('deckStats', () => {
  it('reports size, energy curve, average cost, groups and types for the starter deck', () => {
    expect(deckStats(STARTER_DECK.cards, CARDS)).toEqual({
      size: 15,
      // Quick Jab, Guard Up, Venom Needle, Deep Breath and Counterpoint cost 1; Heavy Swing costs 2.
      curve: [0, 13, 2, 0, 0],
      averageCost: 17 / 15,
      groups: { neutral: 12, poison: 3, fortress: 0, spellcasting: 0 },
      types: { attack: 10, skill: 5, power: 0 },
    });
  });

  it('handles an empty deck and skips unknown cards', () => {
    expect(deckStats([], CARDS)).toMatchObject({ size: 0, curve: [0, 0, 0, 0, 0], averageCost: 0 });
    expect(deckStats(['mystery', 'spark'], CARDS)).toMatchObject({ size: 2, curve: [1, 0, 0, 0, 0], averageCost: 0 });
  });
});

describe('deck edit fuzz', () => {
  function pick<T>(items: readonly T[], rng: RngState): [T, RngState] {
    const [index, next] = nextInt(rng, items.length);
    const item = items[index];
    if (item === undefined) throw new Error('empty list');
    return [item, next];
  }

  it('random adds and removes never break the copy limits, ownership or the size limit', () => {
    const ids = [...CARDS.map((c) => c.id), 'mystery'];
    for (let seed = 1; seed <= 200; seed++) {
      let rng = seedRng(seed);
      // A random collection of 0 to 40 cards.
      const [size, afterSize] = nextInt(rng, 41);
      rng = afterSize;
      const owned: CardId[] = [];
      for (let i = 0; i < size; i++) {
        let id: CardId;
        [id, rng] = pick(CARDS.map((c) => c.id), rng);
        owned.push(id);
      }
      const collection = deepFreeze(collectionOf(owned));
      let deck: CardId[] = [];
      for (let step = 0; step < 80; step++) {
        let cardId: CardId;
        let roll: number;
        [cardId, rng] = pick(ids, rng);
        [roll, rng] = nextInt(rng, 3);
        const result = roll === 0 ? removeFromDeck(deck, cardId) : addToDeck(deck, cardId, collection, CARDS);
        if (result.ok) deck = result.deck;
        expect(deck.length).toBeLessThanOrEqual(RULES.maxDeckSize);
        for (const [id, count] of deckCounts(deck)) {
          expect(count, `${id}, seed ${seed}`).toBeLessThanOrEqual(ownedCount(collection, id));
        }
        // Edits never create a problem other than an unfinished size.
        expect(validateDeck(deck, CARDS).filter((p) => p.kind !== 'wrong_size'), `seed ${seed}`).toEqual([]);
        expect(validatePlayerDeck(deck, collection, CARDS).filter((p) => p.kind !== 'wrong_size'), `seed ${seed}`).toEqual([]);
      }
    }
  });
});
