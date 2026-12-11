import { describe, expect, it } from 'vitest';
import type { CardDefinition, EffectOp, Stat } from '../../src/engine';
import { buildState, endTurn, eventTypes, play, type PlayerSpec } from './helpers';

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

describe('effect interpreter: calculated amounts (plus, times, rounding, cap)', () => {
  const echo: EffectOp = { op: 'damage', amount: { stat: 'cardsPlayedThisTurn', of: 'self', plus: -1, times: 3, cap: 18 } };

  it('adds plus, then multiplies by times', () => {
    // Three cards played before; the probe is the fourth, so three others: 3 x 3 = 9.
    const { state } = playProbe([echo], { cardsPlayedThisTurn: 3 });
    expect(state.players.p2.health).toBe(31);
  });

  it('applies the cap after multiplying', () => {
    const { state } = playProbe([echo], { cardsPlayedThisTurn: 9 });
    expect(state.players.p2.health).toBe(22);
  });

  it('never goes below zero after plus', () => {
    const { state, events } = playProbe([echo]);
    expect(state.players.p2.health).toBe(40);
    expect(events.find((e) => e.type === 'damage_dealt')).toMatchObject({ amount: 0 });
  });

  it('rounds a fraction down', () => {
    const half: EffectOp = { op: 'poison', amount: { stat: 'poison', of: 'opponent', times: 0.5 } };
    expect(playProbe([half], {}, { poison: 7 }).state.players.p2.poison).toBe(10);
    expect(playProbe([half], {}, { poison: 1 }).state.players.p2.poison).toBe(1);
  });
});

describe('effect interpreter: energy', () => {
  it('gains energy for the current turn and reports the new total', () => {
    const { state, events } = playProbe([{ op: 'energy', amount: 2 }], { energy: 1 });
    expect(state.players.p1.energy).toBe(3);
    expect(events).toContainEqual({ type: 'energy_gained', player: 'p1', amount: 2, energy: 3 });
  });

  it('lets the player afford cards they could not afford before', () => {
    const state = buildState({ cards: [probe([{ op: 'energy', amount: 2 }]), probe2()], p1: { hand: ['probe', 'pricey'], energy: 0 } });
    expect(play(state, 'probe').state.players.p1.energy).toBe(2);
    const after = play(play(state, 'probe').state, 'pricey').state;
    expect(after.players.p1.energy).toBe(0);
  });

  it('does not carry over: the next turn refills to the normal amount', () => {
    let { state } = playProbe([{ op: 'energy', amount: 5 }]);
    expect(state.players.p1.energy).toBe(8);
    state = endTurn(state).state;
    state = endTurn(state).state;
    expect(state.activePlayer).toBe('p1');
    expect(state.players.p1.energy).toBe(3);
  });

  it('can depend on the play count (Flicker: third or later card this turn)', () => {
    const flicker: EffectOp[] = [
      { op: 'damage', amount: 4 },
      { op: 'conditional', if: { stat: 'cardsPlayedThisTurn', of: 'self', atLeast: 3 }, then: [{ op: 'energy', amount: 1 }] },
    ];
    expect(playProbe(flicker, { cardsPlayedThisTurn: 1, energy: 3 }).state.players.p1.energy).toBe(3);
    expect(playProbe(flicker, { cardsPlayedThisTurn: 2, energy: 3 }).state.players.p1.energy).toBe(4);
  });
});

describe('effect interpreter: ramp (max energy)', () => {
  it('raises max energy and reports it, without adding energy this turn', () => {
    const { state, events } = playProbe([{ op: 'ramp', amount: 1 }], { energy: 2 });
    expect(state.players.p1.maxEnergy).toBe(4);
    expect(state.players.p1.energy).toBe(2);
    expect(events).toContainEqual({ type: 'max_energy_gained', player: 'p1', amount: 1, maxEnergy: 4 });
  });

  it('refills to the new max on every later turn', () => {
    let { state } = playProbe([{ op: 'ramp', amount: 1 }]);
    for (let round = 0; round < 3; round++) {
      state = endTurn(endTurn(state).state).state;
      expect(state.activePlayer).toBe('p1');
      expect(state.players.p1.energy).toBe(4);
    }
    expect(state.players.p2.maxEnergy).toBe(3);
  });

  it('stops at rules.maxEnergyCap and reports only what was added', () => {
    const { state, events } = playProbe([{ op: 'ramp', amount: 3 }], { maxEnergy: 4 });
    expect(state.players.p1.maxEnergy).toBe(5);
    expect(events).toContainEqual({ type: 'max_energy_gained', player: 'p1', amount: 1, maxEnergy: 5 });
    const atCap = playProbe([{ op: 'ramp', amount: 1 }], { maxEnergy: 5 });
    expect(atCap.state.players.p1.maxEnergy).toBe(5);
    expect(atCap.events).toContainEqual({ type: 'max_energy_gained', player: 'p1', amount: 0, maxEnergy: 5 });
  });

  it('never lowers a max energy that is already above the cap', () => {
    const { state } = playProbe([{ op: 'ramp', amount: 1 }], { maxEnergy: 7 });
    expect(state.players.p1.maxEnergy).toBe(7);
  });

  it('adds to the second player bonus on their first turn', () => {
    let { state } = playProbe([{ op: 'ramp', amount: 1 }], {}, {});
    state = { ...state, players: { ...state.players, p2: { ...state.players.p2, maxEnergy: 4 } } };
    state = endTurn(state).state; // turn 2 is the second player's first turn
    expect(state.activePlayer).toBe('p2');
    expect(state.players.p2.energy).toBe(5);
  });
});

describe('effect interpreter: break_shield', () => {
  it("removes all of the opponent's shield and reports how much", () => {
    const { state, events } = playProbe([{ op: 'break_shield' }], {}, { shield: 9 });
    expect(state.players.p2.shield).toBe(0);
    expect(events).toContainEqual({ type: 'shield_broken', source: 'p1', target: 'p2', amount: 9 });
  });

  it('lets later damage on the same card reach health (Shatter)', () => {
    const { state } = playProbe([{ op: 'break_shield' }, { op: 'damage', amount: 2 }], {}, { shield: 6 });
    expect(state.players.p2.shield).toBe(0);
    expect(state.players.p2.health).toBe(38);
  });

  it("does nothing to the owner's shield and reports 0 when there is none", () => {
    const { state, events } = playProbe([{ op: 'break_shield' }], { shield: 4 });
    expect(state.players.p1.shield).toBe(4);
    expect(events).toContainEqual({ type: 'shield_broken', source: 'p1', target: 'p2', amount: 0 });
  });
});

describe('effect interpreter: cleanse', () => {
  it('removes up to the amount of the owner\'s poison and reports what was removed', () => {
    const { state, events } = playProbe([{ op: 'cleanse', amount: 3 }], { poison: 5 }, { poison: 4 });
    expect(state.players.p1.poison).toBe(2);
    expect(state.players.p2.poison).toBe(4);
    expect(events).toContainEqual({ type: 'poison_cleansed', player: 'p1', amount: 3, poison: 2 });
  });

  it('never goes below zero', () => {
    const { state, events } = playProbe([{ op: 'cleanse', amount: 3 }], { poison: 1 });
    expect(state.players.p1.poison).toBe(0);
    expect(events).toContainEqual({ type: 'poison_cleansed', player: 'p1', amount: 1, poison: 0 });
  });
});

function probe2(): CardDefinition {
  return { id: 'pricey', name: 'Pricey', cost: 2, type: 'attack', group: 'neutral', rarity: 'common', artKey: 'pricey', text: '', effects: [{ op: 'damage', amount: 1 }] };
}
