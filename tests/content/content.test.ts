import { describe, expect, it } from 'vitest';
import { RULES, validateDeck } from '../../src/engine';
import { CARDS, getCard } from '../../src/content/cards';
import { DECKS, STARTER_DECK } from '../../src/content/decks';
import { RIVALS } from '../../src/content/rivals';

function countById(cards: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of cards) counts[id] = (counts[id] ?? 0) + 1;
  return counts;
}

describe('card data', () => {
  it('has the 24 cards of GDD §5 plus the three ramp cards: six per strategy, one Power each', () => {
    expect(CARDS).toHaveLength(27);
    expect(countById(CARDS.map((c) => c.group))).toEqual({ neutral: 9, poison: 6, fortress: 6, spellcasting: 6 });
    expect(CARDS.filter((c) => c.type === 'power').map((c) => c.id)).toEqual(['spore_engine', 'iron_memory', 'resonance']);
  });

  // Rules text is written by hand next to the effect data, so tuning a number in one could miss the other.
  it('mentions only numbers that its effects use (a percentage as a fraction)', () => {
    for (const card of CARDS) {
      const data = JSON.stringify([card.effects, card.triggers ?? [], card.passives ?? []]);
      const used = new Set((data.match(/\d+(\.\d+)?/g) ?? []).map(Number));
      // A ramp card states the cap it stops at.
      if (data.includes('"ramp"')) used.add(RULES.maxEnergyCap);
      for (const [text, value, percent] of card.text.matchAll(/(\d+)(%?)/g)) {
        const number = percent === '%' ? Number(value) / 100 : Number(value);
        expect(used.has(number), `${card.id}: "${text}" in "${card.text}"`).toBe(true);
      }
    }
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
      if (card.type === 'power') {
        // A Power does its work while in play, through triggers or passives.
        expect(card.effects, card.id).toEqual([]);
        expect((card.triggers?.length ?? 0) + (card.passives?.length ?? 0), card.id).toBeGreaterThan(0);
      } else {
        expect(card.effects.length, card.id).toBeGreaterThan(0);
        expect(card.triggers, card.id).toBeUndefined();
        expect(card.passives, card.id).toBeUndefined();
      }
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
      grow: '2 skill common',
      haymaker: '4 attack uncommon',
      shatter: '1 attack common',
      venom_needle: '1 attack common',
      bitter_brew: '1 skill common',
      catalytic_burst: '3 attack uncommon',
      stonewall: '1 skill common',
      reinforce: '1 skill common',
      noxious_guard: '1 skill common',
      cultivate: '1 skill uncommon',
      spore_engine: '2 power rare',
      shield_tap: '1 attack common',
      ramplate: '1 attack uncommon',
      iron_memory: '2 power rare',
      brace: '0 skill uncommon',
      spark: '0 attack common',
      arcane_note: '1 skill common',
      flicker: '1 attack common',
      momentum: '1 skill uncommon',
      echo_pulse: '2 attack uncommon',
      resonance: '2 power rare',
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

describe('rivals', () => {
  it('are the four GDD §6 rivals, in rising difficulty', () => {
    expect(RIVALS.map((r) => [r.id, r.difficulty])).toEqual([
      ['max', 'beginner'],
      ['oliver', 'intermediate'],
      ['luna', 'advanced'],
      ['violet', 'champion'],
    ]);
  });

  for (const rival of RIVALS) {
    it(`${rival.name} has a listed, legal deck, an introduction and a sane AI profile`, () => {
      expect(DECKS).toContain(rival.deck);
      expect(validateDeck(rival.deck.cards, CARDS)).toEqual([]);
      expect(rival.intro.length).toBeGreaterThan(10);
      const { ai } = rival;
      expect(ai.id).toBe(rival.id);
      for (const [key, value] of Object.entries(ai.weights)) {
        if (typeof value === 'number') expect(value, key).toBeGreaterThanOrEqual(0);
      }
      expect(ai.searchDepth).toBeGreaterThanOrEqual(1);
      expect(ai.samples).toBeGreaterThanOrEqual(1);
      expect(ai.randomness).toBeGreaterThanOrEqual(0);
      expect(ai.maxNodes).toBeGreaterThan(0);
    });
  }
});
