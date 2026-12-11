import { describe, expect, it } from 'vitest';
import { applyAction, type BattleState, type CardId } from '../../src/engine';
import { CARDS, getCard } from '../../src/content/cards';
import { buildState, cardIds, endTurn, play, type PlayerSpec } from '../engine/helpers';

/** p1 plays `cardId` (first in hand) against p2. */
function playCard(cardId: CardId, p1: PlayerSpec = {}, p2: PlayerSpec = {}): BattleState {
  const state = buildState({ cards: CARDS, p1: { ...p1, hand: [cardId, ...(p1.hand ?? [])] }, p2 });
  return play(state, cardId).state;
}

/**
 * One block of checks per card. The meta-test at the bottom fails if a card
 * in CARDS has no entry here, so every new card needs its own test.
 */
const CARD_TESTS: Record<CardId, () => void> = {
  quick_jab: () => {
    expect(playCard('quick_jab').players.p2.health).toBe(36);
  },

  heavy_swing: () => {
    const after = playCard('heavy_swing');
    expect(after.players.p2.health).toBe(32);
    expect(after.players.p1.energy).toBe(1);
  },

  guard_up: () => {
    expect(playCard('guard_up').players.p1.shield).toBe(4);
  },

  deep_breath: () => {
    const after = playCard('deep_breath', { drawPile: ['quick_jab', 'stonewall', 'ramplate'] });
    expect(cardIds(after.players.p1.hand)).toEqual(['quick_jab', 'stonewall']);
  },

  field_remedy: () => {
    expect(playCard('field_remedy', { health: 30 }).players.p1.health).toBe(33);
    expect(playCard('field_remedy', { health: 38 }).players.p1.health).toBe(40);
  },

  counterpoint: () => {
    const after = playCard('counterpoint');
    expect(after.players.p2.health).toBe(38);
    expect(after.players.p1.shield).toBe(2);
  },

  grow: () => {
    const after = playCard('grow');
    expect(after.players.p1.energy).toBe(1);
    expect(after.players.p1.maxEnergy).toBe(4);
    // Refilled to the new max on the next own turn.
    const later = endTurn(endTurn(after).state).state;
    expect(later.players.p1.energy).toBe(4);
    // At most 5.
    expect(playCard('grow', { maxEnergy: 5 }).players.p1.maxEnergy).toBe(5);
  },

  haymaker: () => {
    const after = playCard('haymaker', { energy: 4 });
    expect(after.players.p2.health).toBe(22);
    expect(after.players.p1.energy).toBe(0);
    // Not playable on the normal 3 energy.
    const state = buildState({ cards: CARDS, p1: { hand: ['haymaker'] } });
    expect(applyAction(state, { type: 'play_card', player: 'p1', instanceId: 1 }).ok).toBe(false);
  },

  shatter: () => {
    const after = playCard('shatter', {}, { shield: 9 });
    expect(after.players.p2.shield).toBe(0);
    expect(after.players.p2.health).toBe(38);
    expect(playCard('shatter').players.p2.health).toBe(38);
  },

  venom_needle: () => {
    const after = playCard('venom_needle');
    expect(after.players.p2.health).toBe(39);
    expect(after.players.p2.poison).toBe(2);
    // Shield blocks the damage but not the poison.
    const shielded = playCard('venom_needle', {}, { shield: 5 });
    expect(shielded.players.p2.health).toBe(40);
    expect(shielded.players.p2.shield).toBe(4);
    expect(shielded.players.p2.poison).toBe(2);
  },

  bitter_brew: () => {
    expect(playCard('bitter_brew').players.p2.poison).toBe(3);
    expect(playCard('bitter_brew', {}, { poison: 3 }).players.p2.poison).toBe(6);
  },

  catalytic_burst: () => {
    const after = playCard('catalytic_burst', {}, { poison: 7 });
    expect(after.players.p2.health).toBe(33);
    expect(after.players.p2.poison).toBe(7); // the poison stays
    expect(playCard('catalytic_burst').players.p2.health).toBe(40);
    // It is an attack, so shield absorbs it.
    const shielded = playCard('catalytic_burst', {}, { poison: 7, shield: 4 });
    expect(shielded.players.p2.health).toBe(37);
  },

  stonewall: () => {
    expect(playCard('stonewall').players.p1.shield).toBe(5);
  },

  reinforce: () => {
    expect(playCard('reinforce').players.p1.shield).toBe(2);
    expect(playCard('reinforce', { shield: 2 }).players.p1.shield).toBe(6);
    // Two in a row: the second one sees the first one's shield.
    const twice = play(buildState({ cards: CARDS, p1: { hand: ['reinforce', 'reinforce'] } }), 'reinforce').state;
    expect(play(twice, 'reinforce').state.players.p1.shield).toBe(6);
  },

  ramplate: () => {
    const after = playCard('ramplate', { shield: 10 });
    expect(after.players.p2.health).toBe(30);
    expect(after.players.p1.shield).toBe(10); // the shield is not spent
    expect(playCard('ramplate', { shield: 20 }).players.p2.health).toBe(29);
    expect(playCard('ramplate').players.p2.health).toBe(40);
  },

  noxious_guard: () => {
    const after = playCard('noxious_guard');
    expect(after.players.p1.shield).toBe(3);
    expect(after.players.p2.poison).toBe(1);
  },

  cultivate: () => {
    expect(playCard('cultivate', {}, { poison: 7 }).players.p2.poison).toBe(10);
    expect(playCard('cultivate', {}, { poison: 10 }).players.p2.poison).toBe(15);
    expect(playCard('cultivate', {}, { poison: 1 }).players.p2.poison).toBe(1); // 50% of 1 rounds down to 0
    expect(playCard('cultivate').players.p2.poison).toBe(0);
  },

  spore_engine: () => {
    const after = playCard('spore_engine');
    expect(cardIds(after.players.p1.powers)).toEqual(['spore_engine']);
    expect(after.players.p2.poison).toBe(0);
    // In play: each Attack also applies 1 poison; Skills do not.
    let state = buildState({ cards: CARDS, p1: { hand: ['quick_jab', 'guard_up'], powers: ['spore_engine'] } });
    state = play(state, 'quick_jab').state;
    expect(state.players.p2.health).toBe(36);
    expect(state.players.p2.poison).toBe(1);
    state = play(state, 'guard_up').state;
    expect(state.players.p2.poison).toBe(1);
    // Two copies apply 1 each.
    const two = buildState({ cards: CARDS, p1: { hand: ['quick_jab'], powers: ['spore_engine', 'spore_engine'] } });
    expect(play(two, 'quick_jab').state.players.p2.poison).toBe(2);
  },

  shield_tap: () => {
    const after = playCard('shield_tap');
    expect(after.players.p2.health).toBe(37);
    expect(after.players.p1.shield).toBe(1);
  },

  iron_memory: () => {
    const after = playCard('iron_memory');
    expect(cardIds(after.players.p1.powers)).toEqual(['iron_memory']);
    // In play: half the shield (rounded down) survives the start of p1's turn.
    const state = buildState({ cards: CARDS, turn: 2, active: 'p2', p1: { shield: 13, powers: ['iron_memory'] } });
    expect(endTurn(state).state.players.p1.shield).toBe(6);
    const two = buildState({ cards: CARDS, turn: 2, active: 'p2', p1: { shield: 13, powers: ['iron_memory', 'iron_memory'] } });
    expect(endTurn(two).state.players.p1.shield).toBe(6); // copies do not stack
  },

  brace: () => {
    const after = playCard('brace');
    expect(after.players.p1.shield).toBe(1);
    expect(after.players.p1.energy).toBe(3);
  },

  spark: () => {
    const after = playCard('spark');
    expect(after.players.p2.health).toBe(39);
    expect(after.players.p1.energy).toBe(3);
  },

  arcane_note: () => {
    const after = playCard('arcane_note', { drawPile: ['spark', 'flicker', 'momentum'] });
    expect(cardIds(after.players.p1.hand)).toEqual(['spark']);
    expect(after.players.p2.health).toBe(39);
  },

  flicker: () => {
    const first = playCard('flicker');
    expect(first.players.p2.health).toBe(37);
    expect(first.players.p1.energy).toBe(2);
    expect(playCard('flicker', { cardsPlayedThisTurn: 1 }).players.p1.energy).toBe(2); // second card: no energy
    expect(playCard('flicker', { cardsPlayedThisTurn: 2 }).players.p1.energy).toBe(3); // third card: +1
  },

  momentum: () => {
    // It pays for itself: no net energy, but one more card played this turn.
    const after = playCard('momentum');
    expect(after.players.p1.energy).toBe(3);
    expect(after.players.p1.cardsPlayedThisTurn).toBe(1);
    expect(playCard('momentum', { energy: 1 }).players.p1.energy).toBe(1);
  },

  echo_pulse: () => {
    expect(playCard('echo_pulse').players.p2.health).toBe(40); // no other cards yet
    expect(playCard('echo_pulse', { cardsPlayedThisTurn: 3 }).players.p2.health).toBe(34); // 3 others: 6
    expect(playCard('echo_pulse', { cardsPlayedThisTurn: 8 }).players.p2.health).toBe(28); // 8 others: 16, capped at 12
  },

  resonance: () => {
    // Played as the third card, it does not fire for itself.
    const after = playCard('resonance', { cardsPlayedThisTurn: 2 });
    expect(cardIds(after.players.p1.powers)).toEqual(['resonance']);
    expect(after.players.p2.health).toBe(40);
    // In play: the third card of the turn adds 2 damage.
    let state = buildState({ cards: CARDS, p1: { hand: ['spark', 'spark', 'spark'], powers: ['resonance'] } });
    for (let i = 0; i < 3; i++) state = play(state, 'spark').state;
    expect(state.players.p2.health).toBe(35);
  },
};

describe('cards', () => {
  for (const card of CARDS) {
    it(`${card.name} does what it says: "${card.text}"`, () => {
      const test = CARD_TESTS[card.id];
      expect(test, `a test for ${card.id}`).toBeDefined();
      test?.();
    });

    it(`${card.name} costs ${card.cost} energy`, () => {
      // Read the payment from the event: some cards (Momentum) gain energy afterwards.
      const exact = buildState({ cards: CARDS, p1: { hand: [card.id], energy: card.cost } });
      const played = play(exact, card.id).events.find((e) => e.type === 'card_played');
      expect(played).toMatchObject({ cost: card.cost, energy: 0 });
      if (card.cost > 0) {
        const short = buildState({ cards: CARDS, p1: { hand: [card.id], energy: card.cost - 1 } });
        const result = applyAction(short, { type: 'play_card', player: 'p1', instanceId: 1 });
        expect(result.ok).toBe(false);
      }
    });
  }

  it('every card has a test, and every test has a card', () => {
    expect(Object.keys(CARD_TESTS).sort()).toEqual(CARDS.map((c) => c.id).sort());
  });

  it('cards combine: Stonewall and Reinforce set up Ramplate', () => {
    let state = buildState({ cards: CARDS, p1: { hand: ['stonewall', 'reinforce', 'ramplate'] } });
    for (const id of ['stonewall', 'reinforce', 'ramplate']) state = play(state, id).state;
    expect(state.players.p1.shield).toBe(9);
    expect(state.players.p2.health).toBe(31);
    expect(getCard('ramplate').cost + getCard('reinforce').cost + getCard('stonewall').cost).toBe(3);
  });

  it('cards combine: Venom Needle and Bitter Brew set up Catalytic Burst next turn', () => {
    let state = buildState({ cards: CARDS, p1: { hand: ['venom_needle', 'bitter_brew'] } });
    state = play(state, 'venom_needle').state;
    state = play(state, 'bitter_brew').state;
    expect(state.players.p2.poison).toBe(5);
  });

  /** Plays `ids` in order for p1 and returns the final state. */
  function playAll(ids: string[], p1: PlayerSpec = {}, p2: PlayerSpec = {}): BattleState {
    let state = buildState({ cards: CARDS, p1: { ...p1, hand: [...ids, ...(p1.hand ?? [])] }, p2 });
    for (const id of ids) state = play(state, id).state;
    return state;
  }

  it('combo (GDD §5): Venom Needle, Bitter Brew, Cultivate, then Catalytic Burst', () => {
    // 1 damage + 2 poison, +3 poison (5), +50% rounded down (7), then 7 damage.
    const state = playAll(['venom_needle', 'bitter_brew', 'cultivate', 'catalytic_burst'], { energy: 6 });
    expect(state.players.p2.poison).toBe(7);
    expect(state.players.p2.health).toBe(32);
    expect(state.players.p1.energy).toBe(0);
  });

  it('combo: Spore Engine turns every Attack into poison for Catalytic Burst', () => {
    const state = playAll(['venom_needle', 'quick_jab', 'catalytic_burst'], { energy: 5, powers: ['spore_engine'] });
    // Needle 2 + 1, Jab +1, Burst +1 after it resolves (it reads 4 first).
    expect(state.players.p2.health).toBe(40 - 1 - 4 - 4);
    expect(state.players.p2.poison).toBe(5);
  });

  it('combo (GDD §5): Spark, Momentum and Arcane Note power up Echo Pulse', () => {
    const state = playAll(['spark', 'momentum', 'arcane_note', 'echo_pulse'], { drawPile: ['brace', 'brace'] });
    // Energy: 3, -0, -1 +1, -1, -2 = 0. Damage: 1 + 1 + 2 x 3 others = 8.
    expect(state.players.p1.energy).toBe(0);
    expect(state.players.p2.health).toBe(32);
    expect(cardIds(state.players.p1.hand)).toEqual(['brace']);
  });

  it('combo: Flicker refunds energy late in a turn, and Resonance adds damage every third card', () => {
    const state = playAll(['spark', 'spark', 'flicker', 'flicker'], { energy: 2, powers: ['resonance'] });
    // Spark 1, Spark 1, Flicker 3 (+1 energy, Resonance +2), Flicker 3 (+1 energy).
    expect(state.players.p2.health).toBe(40 - 1 - 1 - 3 - 2 - 3);
    expect(state.players.p1.energy).toBe(2);
  });

  it('combo (GDD §5): Iron Memory carries shield into the next turn for Ramplate', () => {
    let state = playAll(['stonewall', 'reinforce', 'brace'], { powers: ['iron_memory'] });
    expect(state.players.p1.shield).toBe(10); // 5, then 2 + 2, then 1
    state = endTurn(state).state; // p2's turn: p1's shield stays up
    state = endTurn(state).state; // p1's turn starts: keep half of 10
    expect(state.players.p1.shield).toBe(5);
    state = play(buildState({ cards: CARDS, p1: { hand: ['ramplate'], shield: state.players.p1.shield } }), 'ramplate').state;
    expect(state.players.p2.health).toBe(35);
  });
});
