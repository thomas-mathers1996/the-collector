import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createBattle,
  getLegalActions,
  nextInt,
  PLAYER_IDS,
  seedRng,
  type BattleState,
  type RngState,
} from '../../src/engine';
import { countCards, TEST_CARDS } from './helpers';

/*
 * Plays many games with random legal actions and checks the rules that must
 * always hold. Milestone 1.3 repeats this with the real cards and decks.
 */

const DECK = ['strike', 'strike', 'big_hit', 'zap', 'zap', 'jab_guard', 'guard', 'guard', 'mend', 'toxin', 'toxin', 'study', 'study', 'idol', 'finisher'];

function checkInvariants(state: BattleState): void {
  for (const id of PLAYER_IDS) {
    const p = state.players[id];
    expect(countCards(p)).toBe(DECK.length);
    for (const value of [p.health, p.shield, p.energy, p.poison]) expect(value).toBeGreaterThanOrEqual(0);
    expect(p.health).toBeLessThanOrEqual(p.maxHealth);
    expect(p.cardsPlayedThisTurn).toBeLessThanOrEqual(state.rules.maxCardsPlayedPerTurn);
  }
  if (state.result === null) {
    expect(state.players.p1.health > 0 && state.players.p2.health > 0).toBe(true);
  }
}

function playRandomGame(seed: number): { state: BattleState; actions: number } {
  let state = createBattle({
    seed,
    cards: TEST_CARDS,
    players: { p1: { name: 'A', deck: DECK }, p2: { name: 'B', deck: DECK } },
  }).state;
  let chooser: RngState = seedRng(seed ^ 0x5bd1e995);
  let actions = 0;

  while (state.result === null) {
    const legal = getLegalActions(state, state.activePlayer);
    expect(legal.length).toBeGreaterThan(0);
    const [index, next] = nextInt(chooser, legal.length);
    chooser = next;
    const action = legal[index];
    if (action === undefined) throw new Error('index out of range');
    const result = applyAction(state, action);
    if (!result.ok) throw new Error(`Legal action was rejected: ${result.error.message}`);
    state = result.state;
    checkInvariants(state);
    actions++;
    if (actions > 10_000) throw new Error(`Game with seed ${seed} did not end.`);
  }
  return { state, actions };
}

describe('invariants under random legal play', () => {
  it('conserves cards, keeps values in range and always ends', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { state } = playRandomGame(seed);
      expect(state.result).not.toBeNull();
      expect(getLegalActions(state, 'p1')).toEqual([]);
      expect(getLegalActions(state, 'p2')).toEqual([]);
    }
  });
});
