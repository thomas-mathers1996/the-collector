import { describe, expect, it } from 'vitest';
import { applyAction, getLegalActions, type Action, type BattleState } from '../../src/engine';
import { act, buildState, cardIds, deepFreeze, play } from './helpers';

function expectRejected(state: BattleState, action: Action, code: string): void {
  const before = structuredClone(state);
  const result = applyAction(deepFreeze(state), action);
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error.code).toBe(code);
  expect(state).toEqual(before);
}

describe('playing cards', () => {
  it('spends energy, counts the play and moves the card to the discard pile before it resolves', () => {
    const { state, events } = play(buildState({ p1: { hand: ['big_hit', 'zap'] } }), 'big_hit');
    const p1 = state.players.p1;
    expect(p1.energy).toBe(1);
    expect(p1.cardsPlayedThisTurn).toBe(1);
    expect(cardIds(p1.hand)).toEqual(['zap']);
    expect(cardIds(p1.discardPile)).toEqual(['big_hit']);
    expect(events[0]).toEqual({ type: 'card_played', player: 'p1', card: { instanceId: 1, cardId: 'big_hit' }, cost: 2, energy: 1 });
  });

  it('puts a played power into the powers zone instead of the discard pile', () => {
    const { state } = play(buildState({ p1: { hand: ['idol'] } }), 'idol');
    expect(cardIds(state.players.p1.powers)).toEqual(['idol']);
    expect(state.players.p1.discardPile).toEqual([]);
  });

  it('allows zero-cost cards with no energy left', () => {
    const { state } = play(buildState({ p1: { hand: ['zap'], energy: 0 } }), 'zap');
    expect(state.players.p2.health).toBe(38);
  });

  it('never changes the state it was given', () => {
    const state = deepFreeze(buildState({ p1: { hand: ['strike', 'study'], drawPile: ['zap', 'zap'] } }));
    const before = structuredClone(state);
    act(state, { type: 'play_card', player: 'p1', instanceId: 2 });
    act(state, { type: 'end_turn', player: 'p1' });
    expect(state).toEqual(before);
  });
});

describe('illegal actions return an error and change nothing', () => {
  it('acting out of turn', () => {
    const state = buildState({ active: 'p1', p2: { hand: ['strike'] } });
    expectRejected(state, { type: 'end_turn', player: 'p2' }, 'not_your_turn');
    expectRejected(state, { type: 'play_card', player: 'p2', instanceId: 1 }, 'not_your_turn');
  });

  it('playing a card that is not in hand', () => {
    const state = buildState({ p1: { hand: ['strike'], drawPile: ['guard'], discardPile: ['zap'] }, p2: { hand: ['mend'] } });
    for (const instanceId of [2, 3, 4, 999]) {
      expectRejected(state, { type: 'play_card', player: 'p1', instanceId }, 'card_not_in_hand');
    }
  });

  it('playing a card without enough energy', () => {
    const state = buildState({ p1: { hand: ['big_hit'], energy: 1 } });
    expectRejected(state, { type: 'play_card', player: 'p1', instanceId: 1 }, 'not_enough_energy');
  });

  it('playing past the per-turn play limit', () => {
    const state = buildState({ p1: { hand: ['zap'], cardsPlayedThisTurn: 30 } });
    expectRejected(state, { type: 'play_card', player: 'p1', instanceId: 1 }, 'play_limit_reached');
  });

  it('acting after the battle is over', () => {
    const { state } = play(buildState({ p1: { hand: ['finisher', 'zap'] } }), 'finisher');
    expectRejected(state, { type: 'play_card', player: 'p1', instanceId: 2 }, 'battle_over');
    expectRejected(state, { type: 'end_turn', player: 'p1' }, 'battle_over');
  });
});

describe('getLegalActions', () => {
  it('lists each affordable card in hand, then ending the turn', () => {
    const state = buildState({ p1: { hand: ['strike', 'big_hit', 'finisher', 'zap'], energy: 2 } });
    expect(getLegalActions(state, 'p1')).toEqual([
      { type: 'play_card', player: 'p1', instanceId: 1 },
      { type: 'play_card', player: 'p1', instanceId: 2 },
      { type: 'play_card', player: 'p1', instanceId: 4 },
      { type: 'end_turn', player: 'p1' },
    ]);
  });

  it('gives nothing to the player who is waiting', () => {
    expect(getLegalActions(buildState({ p2: { hand: ['zap'] } }), 'p2')).toEqual([]);
  });

  it('only allows ending the turn at the play limit', () => {
    const state = buildState({ p1: { hand: ['zap'], cardsPlayedThisTurn: 30 } });
    expect(getLegalActions(state, 'p1')).toEqual([{ type: 'end_turn', player: 'p1' }]);
  });

  it('gives nothing once the battle is over', () => {
    const { state } = play(buildState({ p1: { hand: ['finisher', 'zap'] } }), 'finisher');
    expect(getLegalActions(state, 'p1')).toEqual([]);
    expect(getLegalActions(state, 'p2')).toEqual([]);
  });

  it('agrees with applyAction', () => {
    const state = buildState({ p1: { hand: ['strike', 'big_hit', 'finisher', 'zap', 'guard'], energy: 1 } });
    const legal = getLegalActions(state, 'p1');
    for (const card of state.players.p1.hand) {
      const action: Action = { type: 'play_card', player: 'p1', instanceId: card.instanceId };
      expect(applyAction(state, action).ok).toBe(legal.some((a) => a.type === 'play_card' && a.instanceId === card.instanceId));
    }
  });
});
