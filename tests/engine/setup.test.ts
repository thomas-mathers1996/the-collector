import { describe, expect, it } from 'vitest';
import { createBattle, RULES, type BattleConfig } from '../../src/engine';
import { cardIds, countCards, eventTypes, TEST_CARDS } from './helpers';

const DECK = ['strike', 'strike', 'strike', 'big_hit', 'big_hit', 'guard', 'guard', 'guard', 'mend', 'mend', 'toxin', 'toxin', 'study', 'study', 'zap'];

function config(overrides: Partial<BattleConfig> = {}): BattleConfig {
  return {
    seed: 1234,
    cards: TEST_CARDS,
    players: { p1: { name: 'You', deck: DECK }, p2: { name: 'Max', deck: DECK } },
    ...overrides,
  };
}

describe('createBattle', () => {
  it('starts both players at full health with their whole deck', () => {
    const { state } = createBattle(config());
    for (const p of [state.players.p1, state.players.p2]) {
      expect(p.health).toBe(RULES.startingHealth);
      expect(p.maxHealth).toBe(RULES.startingHealth);
      expect(countCards(p)).toBe(DECK.length);
      expect(p.shield).toBe(0);
      expect(p.poison).toBe(0);
    }
    expect(state.result).toBeNull();
  });

  it('starts the first turn: the first player has energy and a hand of five; the other has not drawn', () => {
    const { state, events } = createBattle(config({ firstPlayer: 'p2' }));
    expect(state.turn).toBe(1);
    expect(state.activePlayer).toBe('p2');
    expect(state.players.p2.hand).toHaveLength(RULES.cardsDrawnPerTurn);
    expect(state.players.p2.energy).toBe(RULES.energyPerTurn);
    expect(state.players.p1.maxEnergy).toBe(RULES.energyPerTurn);
    expect(state.players.p2.maxEnergy).toBe(RULES.energyPerTurn);
    expect(state.players.p1.hand).toHaveLength(0);
    expect(state.players.p1.drawPile).toHaveLength(DECK.length);
    expect(eventTypes(events)).toEqual([
      'battle_started',
      'turn_started',
      'energy_refilled',
      'card_drawn',
      'card_drawn',
      'card_drawn',
      'card_drawn',
      'card_drawn',
    ]);
  });

  it('gives every card a unique instance id', () => {
    const { state } = createBattle(config());
    const ids = [state.players.p1, state.players.p2].flatMap((p) =>
      [...p.hand, ...p.drawPile].map((c) => c.instanceId),
    );
    expect(new Set(ids).size).toBe(DECK.length * 2);
  });

  it('is fully determined by the seed', () => {
    expect(createBattle(config())).toEqual(createBattle(config()));
  });

  it('shuffles differently for different seeds', () => {
    const orders = new Set(
      [1, 2, 3, 4, 5].map((seed) => cardIds(createBattle(config({ seed })).state.players.p1.drawPile).join()),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('picks the first player at random from the seed', () => {
    const firsts = new Set(Array.from({ length: 20 }, (_, seed) => createBattle(config({ seed })).state.activePlayer));
    expect(firsts).toEqual(new Set(['p1', 'p2']));
  });

  it('produces plain JSON data', () => {
    const { state } = createBattle(config());
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  it('only stores definitions for cards in the decks', () => {
    const { state } = createBattle(config());
    expect(Object.keys(state.cards).sort()).toEqual([...new Set(DECK)].sort());
  });

  it('applies rule overrides', () => {
    const { state } = createBattle(config({ rules: { startingHealth: 25, cardsDrawnPerTurn: 3 }, firstPlayer: 'p1' }));
    expect(state.players.p1.health).toBe(25);
    expect(state.players.p1.hand).toHaveLength(3);
    expect(state.rules.energyPerTurn).toBe(RULES.energyPerTurn);
  });

  it('rejects broken configs', () => {
    const badDeck = config({ players: { p1: { name: 'You', deck: ['nope'] }, p2: { name: 'Max', deck: DECK } } });
    expect(() => createBattle(badDeck)).toThrow('unknown card "nope"');
    const emptyDeck = config({ players: { p1: { name: 'You', deck: DECK }, p2: { name: 'Max', deck: [] } } });
    expect(() => createBattle(emptyDeck)).toThrow('empty deck');
    const duplicate = config({ cards: [...TEST_CARDS, ...TEST_CARDS] });
    expect(() => createBattle(duplicate)).toThrow('defined twice');
  });
});
