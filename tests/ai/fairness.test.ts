import { describe, expect, it } from 'vitest';
import { chooseAction, determinise, HIDDEN_CARD_ID } from '../../src/ai';
import { CARDS } from '../../src/content/cards';
import { DECKS } from '../../src/content/decks';
import { MAX_AI } from '../../src/content/rivals';
import {
  applyAction,
  createBattle,
  getView,
  nextInt,
  seedRng,
  shuffle,
  type BattleState,
  type CardInstance,
  type RngState,
} from '../../src/engine';
import { buildState } from '../engine/helpers';

/**
 * Changes everything the active player is not allowed to know: the
 * opponent's hand and draw pile (contents and order), the order of the active
 * player's own draw pile, and the game RNG.
 */
function scrambleHiddenInfo(state: BattleState, rng: RngState): BattleState {
  const me = state.activePlayer;
  const them = me === 'p1' ? 'p2' : 'p1';
  const copy: BattleState = structuredClone(state);
  let random = rng;
  const randomCard = (instance: CardInstance): CardInstance => {
    const [i, next] = nextInt(random, CARDS.length);
    random = next;
    return { instanceId: instance.instanceId + 5000, cardId: CARDS[i]?.id ?? 'quick_jab' };
  };
  copy.players[them].hand = copy.players[them].hand.map(randomCard);
  copy.players[them].drawPile = copy.players[them].drawPile.map(randomCard);
  const [ownOrder, next] = shuffle(copy.players[me].drawPile, random);
  copy.players[me].drawPile = ownOrder;
  copy.rng = (next ^ 0xdeadbeef) >>> 0;
  return copy;
}

describe('AI fairness', () => {
  it('determinise never shows the opponent hidden cards or the real draw order', () => {
    const state = buildState({
      cards: CARDS,
      p1: { hand: ['quick_jab'], drawPile: ['stonewall', 'ramplate', 'reinforce'] },
      p2: { hand: ['heavy_swing', 'heavy_swing'], drawPile: ['guard_up'] },
    });
    const [det] = determinise(getView(state, 'p1'), seedRng(3));
    expect(det.players.p2.hand.map((c) => c.cardId)).toEqual([HIDDEN_CARD_ID, HIDDEN_CARD_ID]);
    expect(det.players.p2.drawPile.map((c) => c.cardId)).toEqual([HIDDEN_CARD_ID]);
    expect(det.players.p1.hand).toEqual(state.players.p1.hand);
    expect(det.players.p1.drawPile.map((c) => c.cardId).sort()).toEqual(['ramplate', 'reinforce', 'stonewall']);
    expect(det.rng).not.toBe(state.rng);
  });

  it('makes the same decision when only hidden information differs', () => {
    const state = buildState({
      cards: CARDS,
      p1: { hand: ['quick_jab', 'deep_breath', 'guard_up'], drawPile: ['ramplate', 'stonewall', 'heavy_swing'] },
      p2: { hand: ['heavy_swing', 'heavy_swing'], drawPile: ['quick_jab'], health: 18, poison: 2 },
    });
    const other = scrambleHiddenInfo(state, seedRng(1));
    const a = chooseAction(getView(state, 'p1'), MAX_AI, seedRng(42));
    const b = chooseAction(getView(other, 'p1'), MAX_AI, seedRng(42));
    expect(b).toEqual(a);
  });

  it('holds at every decision across many real matches', () => {
    let checked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const a = DECKS[seed % DECKS.length];
      const b = DECKS[(seed * 3) % DECKS.length];
      if (a === undefined || b === undefined) throw new Error('missing deck');
      let state = createBattle({ seed, cards: CARDS, players: { p1: { name: 'A', deck: a.cards }, p2: { name: 'B', deck: b.cards } } }).state;
      let aiRng = seedRng(seed);
      let scrambleRng = seedRng(seed + 1000);

      while (state.result === null) {
        const me = state.activePlayer;
        const decision = chooseAction(getView(state, me), MAX_AI, aiRng);
        const [, nextScramble] = nextInt(scrambleRng, 2);
        scrambleRng = nextScramble;
        const twin = chooseAction(getView(scrambleHiddenInfo(state, scrambleRng), me), MAX_AI, aiRng);
        expect(twin).toEqual(decision);
        checked++;

        aiRng = decision.rng;
        const result = applyAction(state, decision.action);
        if (!result.ok) throw new Error(result.error.message);
        state = result.state;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});
