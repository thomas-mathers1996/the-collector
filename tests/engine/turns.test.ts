import { describe, expect, it } from 'vitest';
import { cardIds, endTurn, eventTypes, play, buildState } from './helpers';

describe('turn flow', () => {
  it('ending a turn discards the hand and starts the opponent turn', () => {
    const state = buildState({
      turn: 3,
      p1: { hand: ['strike', 'guard'] },
      p2: { drawPile: ['zap', 'zap', 'mend', 'mend', 'study', 'toxin'], energy: 0 },
    });
    const { state: next, events } = endTurn(state);

    expect(next.players.p1.hand).toEqual([]);
    expect(cardIds(next.players.p1.discardPile)).toEqual(['strike', 'guard']);
    expect(next.activePlayer).toBe('p2');
    expect(next.turn).toBe(4);
    expect(next.players.p2.energy).toBe(3);
    expect(cardIds(next.players.p2.hand)).toEqual(['zap', 'zap', 'mend', 'mend', 'study']);
    expect(cardIds(next.players.p2.drawPile)).toEqual(['toxin']);
    expect(eventTypes(events)).toEqual([
      'hand_discarded',
      'turn_ended',
      'turn_started',
      'energy_refilled',
      'card_drawn',
      'card_drawn',
      'card_drawn',
      'card_drawn',
      'card_drawn',
    ]);
  });

  it('refills energy to the full amount rather than adding to leftovers', () => {
    const state = buildState({ turn: 2, active: 'p2', p1: { energy: 2, drawPile: ['zap'] } });
    expect(endTurn(state).state.players.p1.energy).toBe(3);
  });

  it('shield protects through the opponent turn and expires when its owner next starts a turn', () => {
    let state = buildState({ p1: { hand: ['guard'], drawPile: ['zap'] }, p2: { hand: ['strike'], drawPile: ['zap'] } });
    state = play(state, 'guard').state;
    state = endTurn(state).state;
    expect(state.players.p1.shield).toBe(6);

    state = play(state, 'strike').state;
    expect(state.players.p1.shield).toBe(1);
    expect(state.players.p1.health).toBe(40);

    const { state: next, events } = endTurn(state);
    expect(next.players.p1.shield).toBe(0);
    expect(events).toContainEqual({ type: 'shield_expired', player: 'p1', amount: 1, shield: 0 });
  });

  it('resets the per-turn play count', () => {
    const state = buildState({ active: 'p2', p1: { cardsPlayedThisTurn: 4 } });
    expect(endTurn(state).state.players.p1.cardsPlayedThisTurn).toBe(0);
  });

  it('ends the match as a draw at the safety turn cap', () => {
    const state = buildState({ turn: 10, rules: { maxTurns: 10 } });
    const { state: next, events } = endTurn(state);
    expect(next.result).toEqual({ kind: 'draw', reason: 'turn_limit' });
    expect(next.turn).toBe(10);
    expect(events.at(-1)).toEqual({ type: 'battle_ended', result: { kind: 'draw', reason: 'turn_limit' } });
  });

  describe('second-player compensation (GDD §4)', () => {
    const pile = ['zap', 'zap', 'mend', 'mend', 'study', 'toxin', 'strike'];

    it('gives the second player one extra card and one extra energy on their first turn', () => {
      const state = buildState({ turn: 1, p2: { drawPile: pile, energy: 0 } });
      const { state: next } = endTurn(state);
      expect(next.turn).toBe(2);
      expect(next.players.p2.energy).toBe(4);
      expect(next.players.p2.hand).toHaveLength(6);
      expect(next.players.p2.drawPile).toHaveLength(1);
    });

    it('works the same when p2 goes first and p1 is second', () => {
      const state = buildState({ turn: 1, active: 'p2', p1: { drawPile: pile, energy: 0 } });
      const { state: next } = endTurn(state);
      expect(next.players.p1.energy).toBe(4);
      expect(next.players.p1.hand).toHaveLength(6);
    });

    it('does not apply on later turns of either player', () => {
      for (const turn of [2, 3, 5]) {
        const state = buildState({ turn, active: turn % 2 === 0 ? 'p2' : 'p1', p1: { drawPile: pile }, p2: { drawPile: pile } });
        const { state: next } = endTurn(state);
        const p = next.players[next.activePlayer];
        expect(p.energy).toBe(3);
        expect(p.hand).toHaveLength(5);
      }
    });

    it('can be switched off through the rules', () => {
      const state = buildState({ turn: 1, rules: { secondPlayerExtraCards: 0, secondPlayerExtraEnergy: 0 }, p2: { drawPile: pile } });
      const { state: next } = endTurn(state);
      expect(next.players.p2.energy).toBe(3);
      expect(next.players.p2.hand).toHaveLength(5);
    });
  });
});
