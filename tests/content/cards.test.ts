import { describe, expect, it } from 'vitest';
import { applyAction, type BattleState, type CardId } from '../../src/engine';
import { CARDS, getCard } from '../../src/content/cards';
import { buildState, cardIds, play, type PlayerSpec } from '../engine/helpers';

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
    expect(playCard('quick_jab').players.p2.health).toBe(35);
  },

  heavy_swing: () => {
    const after = playCard('heavy_swing');
    expect(after.players.p2.health).toBe(29);
    expect(after.players.p1.energy).toBe(1);
  },

  guard_up: () => {
    expect(playCard('guard_up').players.p1.shield).toBe(6);
  },

  deep_breath: () => {
    const after = playCard('deep_breath', { drawPile: ['quick_jab', 'stonewall', 'ramplate'] });
    expect(cardIds(after.players.p1.hand)).toEqual(['quick_jab', 'stonewall']);
  },

  field_remedy: () => {
    expect(playCard('field_remedy', { health: 30 }).players.p1.health).toBe(34);
    expect(playCard('field_remedy', { health: 38 }).players.p1.health).toBe(40);
  },

  counterpoint: () => {
    const after = playCard('counterpoint');
    expect(after.players.p2.health).toBe(37);
    expect(after.players.p1.shield).toBe(3);
  },

  venom_needle: () => {
    const after = playCard('venom_needle');
    expect(after.players.p2.health).toBe(38);
    expect(after.players.p2.poison).toBe(3);
    // Shield blocks the damage but not the poison.
    const shielded = playCard('venom_needle', {}, { shield: 5 });
    expect(shielded.players.p2.health).toBe(40);
    expect(shielded.players.p2.shield).toBe(3);
    expect(shielded.players.p2.poison).toBe(3);
  },

  bitter_brew: () => {
    expect(playCard('bitter_brew').players.p2.poison).toBe(4);
    expect(playCard('bitter_brew', {}, { poison: 3 }).players.p2.poison).toBe(7);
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
    expect(playCard('stonewall').players.p1.shield).toBe(7);
  },

  reinforce: () => {
    expect(playCard('reinforce').players.p1.shield).toBe(3);
    expect(playCard('reinforce', { shield: 2 }).players.p1.shield).toBe(8);
    // Two in a row: the second one sees the first one's shield.
    const twice = play(buildState({ cards: CARDS, p1: { hand: ['reinforce', 'reinforce'] } }), 'reinforce').state;
    expect(play(twice, 'reinforce').state.players.p1.shield).toBe(9);
  },

  ramplate: () => {
    const after = playCard('ramplate', { shield: 10 });
    expect(after.players.p2.health).toBe(30);
    expect(after.players.p1.shield).toBe(10); // the shield is not spent
    expect(playCard('ramplate', { shield: 20 }).players.p2.health).toBe(25);
    expect(playCard('ramplate').players.p2.health).toBe(40);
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
      const exact = buildState({ cards: CARDS, p1: { hand: [card.id], energy: card.cost } });
      expect(play(exact, card.id).state.players.p1.energy).toBe(0);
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
    expect(state.players.p1.shield).toBe(13);
    expect(state.players.p2.health).toBe(27);
    expect(getCard('ramplate').cost + getCard('reinforce').cost + getCard('stonewall').cost).toBe(3);
  });

  it('cards combine: Venom Needle and Bitter Brew set up Catalytic Burst next turn', () => {
    let state = buildState({ cards: CARDS, p1: { hand: ['venom_needle', 'bitter_brew'] } });
    state = play(state, 'venom_needle').state;
    state = play(state, 'bitter_brew').state;
    expect(state.players.p2.poison).toBe(7);
  });
});
