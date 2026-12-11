import { describe, expect, it } from 'vitest';
import { createBattle, getEventsView, getView, type BattleState } from '../../src/engine';
import { buildState, endTurn, TEST_CARDS } from './helpers';

describe('getView', () => {
  const state = buildState({
    p1: { hand: ['strike', 'guard'], drawPile: ['zap', 'mend', 'big_hit'], discardPile: ['toxin'], shield: 3 },
    p2: { hand: ['finisher', 'study'], drawPile: ['guard', 'zap'], discardPile: ['mend'], poison: 2, powers: ['idol'] },
  });

  it('shows the viewer their own hand and what is left in their draw pile, but not its order', () => {
    const view = getView(state, 'p1');
    expect(view.self.hand.map((c) => c.cardId)).toEqual(['strike', 'guard']);
    expect(view.self.drawPileCards).toEqual(['big_hit', 'mend', 'zap']);
    expect(view.self.drawPileCount).toBe(3);
    expect(view.self.shield).toBe(3);
  });

  it('shows only public information about the opponent', () => {
    const { opponent } = getView(state, 'p1');
    expect(opponent).toEqual({
      id: 'p2',
      name: 'Rival',
      health: 40,
      maxHealth: 40,
      shield: 0,
      energy: 3,
      maxEnergy: 3,
      poison: 2,
      discardPile: [{ instanceId: 11, cardId: 'mend' }],
      powers: [{ instanceId: 12, cardId: 'idol' }],
      cardsPlayedThisTurn: 0,
      handCount: 2,
      drawPileCount: 2,
    });
  });

  it('leaves out the RNG and seed, which would let the viewer predict shuffles', () => {
    const json = JSON.stringify(getView(state, 'p1'));
    expect(json).not.toContain('"rng"');
    expect(json).not.toContain('"seed"');
  });

  it('is identical for states that differ only in what the viewer cannot see', () => {
    const swapped: BattleState = structuredClone(state);
    // Different opponent hand and draw pile contents, and a different order for the viewer's own draw pile.
    swapped.players.p2.hand = [{ instanceId: 7, cardId: 'zap' }, { instanceId: 8, cardId: 'zap' }];
    swapped.players.p2.drawPile = [{ instanceId: 50, cardId: 'big_hit' }, { instanceId: 51, cardId: 'toxin' }];
    swapped.players.p1.drawPile = [...state.players.p1.drawPile].reverse();
    swapped.rng = state.rng + 12345;
    expect(getView(swapped, 'p1')).toEqual(getView(state, 'p1'));
  });

  it('returns copies, so changing a view cannot change the state', () => {
    const view = getView(state, 'p1');
    view.self.hand.pop();
    view.opponent.discardPile.pop();
    expect(state.players.p1.hand).toHaveLength(2);
    expect(state.players.p2.discardPile).toHaveLength(1);
  });
});

describe('getEventsView', () => {
  it("hides which cards the opponent drew but shows the viewer's own draws", () => {
    const { events } = createBattle({
      seed: 5,
      cards: TEST_CARDS,
      firstPlayer: 'p2',
      players: { p1: { name: 'You', deck: ['zap', 'zap', 'zap'] }, p2: { name: 'Max', deck: ['strike', 'strike'] } },
    });
    const draws = getEventsView(events, 'p1').filter((e) => e.type === 'card_drawn');
    expect(draws).toEqual([
      { type: 'card_drawn', player: 'p2', card: null },
      { type: 'card_drawn', player: 'p2', card: null },
    ]);
    const own = getEventsView(events, 'p2').filter((e) => e.type === 'card_drawn');
    expect(own.every((e) => e.card?.cardId === 'strike')).toBe(true);
  });

  it('passes other events through unchanged', () => {
    const { events } = endTurn(buildState({ p1: { hand: ['zap'] }, p2: { drawPile: ['mend'] } }));
    const forP1 = getEventsView(events, 'p1');
    expect(forP1.filter((e) => e.type !== 'card_drawn')).toEqual(events.filter((e) => e.type !== 'card_drawn'));
  });
});
