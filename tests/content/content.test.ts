import { describe, expect, it } from 'vitest';
import { validateDeck } from '../../src/engine';
import { CARDS, getCard } from '../../src/content/cards';
import { DECKS, STARTER_DECK } from '../../src/content/decks';

function countById(cards: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of cards) counts[id] = (counts[id] ?? 0) + 1;
  return counts;
}

describe('card data', () => {
  it('has the Phase 1 slice: 6 neutral, 3 poison, 3 fortress, no powers', () => {
    expect(CARDS.map((c) => c.id)).toEqual([
      'quick_jab',
      'heavy_swing',
      'guard_up',
      'deep_breath',
      'field_remedy',
      'counterpoint',
      'venom_needle',
      'bitter_brew',
      'catalytic_burst',
      'stonewall',
      'reinforce',
      'ramplate',
    ]);
    expect(countById(CARDS.map((c) => c.group))).toEqual({ neutral: 6, poison: 3, fortress: 3 });
    expect(CARDS.some((c) => c.type === 'power')).toBe(false);
  });

  it('uses unique snake_case ids', () => {
    const ids = CARDS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  it('fills in every field sensibly', () => {
    for (const card of CARDS) {
      expect(card.name.length, card.id).toBeGreaterThan(0);
      expect(card.text.length, card.id).toBeGreaterThan(0);
      expect(card.artKey.length, card.id).toBeGreaterThan(0);
      expect(Number.isInteger(card.cost) && card.cost >= 0, card.id).toBe(true);
      expect(card.effects.length, card.id).toBeGreaterThan(0);
    }
  });

  it('matches the GDD §5 costs, types and rarities', () => {
    const summary = Object.fromEntries(CARDS.map((c) => [c.id, `${c.cost} ${c.type} ${c.rarity}`]));
    expect(summary).toEqual({
      quick_jab: '1 attack common',
      heavy_swing: '2 attack common',
      guard_up: '1 skill common',
      deep_breath: '1 skill common',
      field_remedy: '1 skill uncommon',
      counterpoint: '1 attack uncommon',
      venom_needle: '1 attack common',
      bitter_brew: '1 skill common',
      catalytic_burst: '2 attack uncommon',
      stonewall: '1 skill common',
      reinforce: '1 skill common',
      ramplate: '1 attack uncommon',
    });
  });

  it('getCard finds cards and rejects unknown ids', () => {
    expect(getCard('ramplate').name).toBe('Ramplate');
    expect(() => getCard('nope')).toThrow('Unknown card');
  });
});

describe('decks', () => {
  for (const deck of DECKS) {
    it(`${deck.name} is legal`, () => {
      expect(validateDeck(deck.cards, CARDS)).toEqual([]);
    });
  }

  it('have unique ids', () => {
    expect(new Set(DECKS.map((d) => d.id)).size).toBe(DECKS.length);
  });

  it('the starter deck is the one in GDD §5', () => {
    expect(countById(STARTER_DECK.cards)).toEqual({
      quick_jab: 3,
      guard_up: 3,
      venom_needle: 3,
      heavy_swing: 2,
      deep_breath: 2,
      counterpoint: 2,
    });
  });
});
