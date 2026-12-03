import { describe, expect, it } from 'vitest';
import type { CardDefinition, EffectOp, Stat } from '../../src/engine';
import { buildState, eventTypes, play, type PlayerSpec } from './helpers';

function probe(effects: EffectOp[], cost = 0): CardDefinition {
  return { id: 'probe', name: 'Probe', cost, type: 'skill', group: 'neutral', rarity: 'common', artKey: 'probe', text: '', effects };
}

/** Plays a one-off card for p1 and returns the state and events afterwards. */
function playProbe(effects: EffectOp[], p1: PlayerSpec = {}, p2: PlayerSpec = {}) {
  const state = buildState({ cards: [probe(effects)], p1: { ...p1, hand: ['probe', ...(p1.hand ?? [])] }, p2 });
  return play(state, 'probe');
}

describe('effect interpreter: amounts', () => {
  it('reads a stat from the owner or the opponent when the operation resolves', () => {
    const { state } = playProbe([{ op: 'damage', amount: { stat: 'poison', of: 'opponent' } }], {}, { poison: 7 });
    expect(state.players.p2.health).toBe(33);
  });

  it('applies a cap to the value read', () => {
    const { state } = playProbe([{ op: 'damage', amount: { stat: 'shield', of: 'self', cap: 15 } }], { shield: 22 });
    expect(state.players.p2.health).toBe(25);
    expect(state.players.p1.shield).toBe(22);
  });

  it('reads a value of zero as zero', () => {
    const { state, events } = playProbe([{ op: 'damage', amount: { stat: 'poison', of: 'opponent' } }]);
    expect(state.players.p2.health).toBe(40);
    expect(events).toContainEqual(expect.objectContaining({ type: 'damage_dealt', amount: 0 }));
  });

  it('sees changes made by earlier operations on the same card', () => {
    const { state } = playProbe([
      { op: 'shield', amount: 4 },
      { op: 'damage', amount: { stat: 'shield', of: 'self' } },
    ]);
    expect(state.players.p2.health).toBe(36);
  });

  it('works for every operation that takes an amount', () => {
    const amount = { stat: 'energy', of: 'self' } as const; // the probe costs 0, so energy stays at 3
    const { state } = playProbe(
      [
        { op: 'damage', amount },
        { op: 'shield', amount },
        { op: 'heal', amount },
        { op: 'poison', amount },
        { op: 'draw', amount },
      ],
      { health: 30, drawPile: ['strike', 'strike', 'strike', 'strike'] },
    );
    expect(state.players.p2.health).toBe(37);
    expect(state.players.p1.shield).toBe(3);
    expect(state.players.p1.health).toBe(33);
    expect(state.players.p2.poison).toBe(3);
    expect(state.players.p1.hand).toHaveLength(3);
  });

  it.each<[Stat, PlayerSpec, number]>([
    ['health', { health: 12 }, 12],
    ['shield', { shield: 5 }, 5],
    ['energy', { energy: 2 }, 2],
    ['poison', { poison: 4 }, 4],
    ['handCount', { hand: ['zap', 'zap'] }, 2], // the probe has left the hand by now
    ['cardsPlayedThisTurn', { cardsPlayedThisTurn: 2 }, 3], // counts the probe itself
  ])('reads %s', (stat, p1, expected) => {
    const { state } = playProbe([{ op: 'damage', amount: { stat, of: 'self' } }], p1);
    expect(state.players.p2.health).toBe(40 - expected);
  });
});

describe('effect interpreter: conditions', () => {
  const bonusIfShielded: EffectOp = {
    op: 'conditional',
    if: { stat: 'shield', of: 'self', atLeast: 1 },
    then: [{ op: 'damage', amount: 10 }],
    else: [{ op: 'damage', amount: 1 }],
  };

  it('resolves `then` when the condition holds', () => {
    const { state } = playProbe([bonusIfShielded], { shield: 1 });
    expect(state.players.p2.health).toBe(30);
  });

  it('resolves `else` when it does not', () => {
    const { state } = playProbe([bonusIfShielded], { shield: 0 });
    expect(state.players.p2.health).toBe(39);
  });

  it('does nothing when it does not hold and there is no `else`', () => {
    const { events } = playProbe([{ op: 'conditional', if: { stat: 'poison', of: 'opponent', atLeast: 1 }, then: [{ op: 'damage', amount: 5 }] }]);
    expect(eventTypes(events)).toEqual(['card_played']);
  });

  it('is checked at the moment it resolves', () => {
    const { state } = playProbe([{ op: 'shield', amount: 2 }, bonusIfShielded]);
    expect(state.players.p2.health).toBe(30);
  });

  it('can be nested', () => {
    const nested: EffectOp = {
      op: 'conditional',
      if: { stat: 'health', of: 'opponent', atLeast: 20 },
      then: [{ op: 'conditional', if: { stat: 'poison', of: 'opponent', atLeast: 3 }, then: [{ op: 'damage', amount: 7 }] }],
    };
    expect(playProbe([nested], {}, { poison: 3 }).state.players.p2.health).toBe(33);
    expect(playProbe([nested], {}, { poison: 2 }).state.players.p2.health).toBe(40);
    expect(playProbe([nested], {}, { poison: 3, health: 19 }).state.players.p2.health).toBe(19);
  });

  it('stops a branch as soon as the battle ends', () => {
    const { state, events } = playProbe(
      [{ op: 'conditional', if: { stat: 'health', of: 'opponent', atLeast: 1 }, then: [{ op: 'damage', amount: 50 }, { op: 'shield', amount: 5 }] }, { op: 'heal', amount: 5 }],
      { health: 20 },
    );
    expect(state.result).not.toBeNull();
    expect(state.players.p1.shield).toBe(0);
    expect(state.players.p1.health).toBe(20);
    expect(eventTypes(events)).toEqual(['card_played', 'damage_dealt', 'battle_ended']);
  });
});
