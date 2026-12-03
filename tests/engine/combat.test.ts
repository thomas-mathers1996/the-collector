import { describe, expect, it } from 'vitest';
import { applyAction } from '../../src/engine';
import { buildState, endTurn, eventTypes, play } from './helpers';

describe('damage and shield', () => {
  it('damage reduces health when there is no shield', () => {
    const { state, events } = play(buildState({ p1: { hand: ['strike'] } }), 'strike');
    expect(state.players.p2.health).toBe(35);
    expect(events).toContainEqual({
      type: 'damage_dealt',
      source: 'p1',
      target: 'p2',
      amount: 5,
      absorbed: 0,
      healthLost: 5,
      shield: 0,
      health: 35,
    });
  });

  it('shield absorbs damage before health', () => {
    const { state } = play(buildState({ p1: { hand: ['big_hit'] }, p2: { shield: 4 } }), 'big_hit');
    expect(state.players.p2.shield).toBe(0);
    expect(state.players.p2.health).toBe(33);
  });

  it('shield can absorb all of the damage', () => {
    const { state, events } = play(buildState({ p1: { hand: ['strike'] }, p2: { shield: 8 } }), 'strike');
    expect(state.players.p2.shield).toBe(3);
    expect(state.players.p2.health).toBe(40);
    expect(events).toContainEqual(expect.objectContaining({ type: 'damage_dealt', absorbed: 5, healthLost: 0 }));
  });

  it('shield stacks', () => {
    let state = buildState({ p1: { hand: ['guard', 'guard'], shield: 2 } });
    state = play(state, 'guard').state;
    const { state: next, events } = play(state, 'guard');
    expect(next.players.p1.shield).toBe(14);
    expect(events).toContainEqual({ type: 'shield_gained', player: 'p1', amount: 6, shield: 14 });
  });
});

describe('healing', () => {
  it('restores health', () => {
    const { state } = play(buildState({ p1: { hand: ['mend'], health: 30 } }), 'mend');
    expect(state.players.p1.health).toBe(34);
  });

  it('never goes above maximum health, and reports what was actually restored', () => {
    const { state, events } = play(buildState({ p1: { hand: ['mend'], health: 38 } }), 'mend');
    expect(state.players.p1.health).toBe(40);
    expect(events).toContainEqual({ type: 'healed', player: 'p1', amount: 2, health: 40 });
  });
});

describe('poison', () => {
  it('is applied to the opponent and stacks', () => {
    let state = buildState({ p1: { hand: ['toxin', 'toxin'] } });
    state = play(state, 'toxin').state;
    const { state: next, events } = play(state, 'toxin');
    expect(next.players.p2.poison).toBe(6);
    expect(events).toContainEqual({ type: 'poison_applied', source: 'p1', target: 'p2', amount: 3, poison: 6 });
  });

  it('ticks at the end of the poisoned player own turn, ignoring shield, then drops by one', () => {
    const state = buildState({ active: 'p2', p2: { poison: 3, shield: 10, hand: ['zap'] } });
    const { state: next, events } = endTurn(state);
    expect(next.players.p2.health).toBe(37);
    expect(next.players.p2.shield).toBe(10);
    expect(next.players.p2.poison).toBe(2);
    expect(events).toContainEqual({ type: 'poison_ticked', player: 'p2', damage: 3, health: 37, poison: 2 });
    expect(eventTypes(events).slice(0, 3)).toEqual(['hand_discarded', 'poison_ticked', 'turn_ended']);
  });

  it('does not tick at the end of the opponent turn', () => {
    const state = buildState({ active: 'p1', p2: { poison: 3, drawPile: ['zap'] } });
    expect(endTurn(state).state.players.p2.health).toBe(40);
    expect(endTurn(state).state.players.p2.poison).toBe(3);
  });

  it('wears off completely', () => {
    const state = buildState({ active: 'p2', p2: { poison: 1 } });
    const { state: next } = endTurn(state);
    expect(next.players.p2.poison).toBe(0);
    expect(next.players.p2.health).toBe(39);
  });
});

describe('lethal', () => {
  it('ends the battle as soon as health reaches zero, with health clamped at zero', () => {
    const { state, events } = play(buildState({ p1: { hand: ['big_hit'] }, p2: { health: 6 } }), 'big_hit');
    expect(state.players.p2.health).toBe(0);
    expect(state.result).toEqual({ kind: 'victory', winner: 'p1', loser: 'p2' });
    expect(events.at(-1)).toEqual({ type: 'battle_ended', result: { kind: 'victory', winner: 'p1', loser: 'p2' } });
    expect(events).toContainEqual(expect.objectContaining({ type: 'damage_dealt', amount: 11, healthLost: 6 }));
  });

  it('stops resolving the rest of the card once someone is defeated', () => {
    const { state, events } = play(buildState({ p1: { hand: ['jab_guard'] }, p2: { health: 3 } }), 'jab_guard');
    expect(state.result).not.toBeNull();
    expect(state.players.p1.shield).toBe(0);
    expect(eventTypes(events)).toEqual(['card_played', 'damage_dealt', 'battle_ended']);
  });

  it('lethal poison ends the battle at the end of turn, before the next turn starts', () => {
    const state = buildState({ active: 'p2', p2: { poison: 5, health: 4 } });
    const { state: next, events } = endTurn(state);
    expect(next.result).toEqual({ kind: 'victory', winner: 'p1', loser: 'p2' });
    expect(next.players.p2.health).toBe(0);
    expect(next.activePlayer).toBe('p2');
    expect(eventTypes(events)).toEqual(['poison_ticked', 'battle_ended']);
  });

  it('accepts no further actions once the battle is over', () => {
    const { state } = play(buildState({ p1: { hand: ['finisher', 'strike'] } }), 'finisher');
    const result = applyAction(state, { type: 'end_turn', player: 'p1' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('battle_over');
  });
});
