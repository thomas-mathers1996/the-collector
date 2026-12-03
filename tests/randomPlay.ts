import { expect } from 'vitest';
import {
  applyAction,
  createBattle,
  getLegalActions,
  nextInt,
  PLAYER_IDS,
  seedRng,
  type BattleConfig,
  type BattleState,
  type RngState,
} from '../src/engine';

/*
 * Shared invariant ("fuzz") testing: play a whole match with random legal
 * actions and check after every action the rules that must always hold
 * (CLAUDE.md, "Testing guidelines").
 */

export function checkInvariants(state: BattleState, deckSizes: Record<'p1' | 'p2', number>): void {
  for (const id of PLAYER_IDS) {
    const p = state.players[id];
    const cards = p.hand.length + p.drawPile.length + p.discardPile.length + p.powers.length;
    expect(cards, `${id} card count`).toBe(deckSizes[id]);
    for (const [name, value] of Object.entries({ health: p.health, shield: p.shield, energy: p.energy, poison: p.poison })) {
      expect(value, `${id} ${name}`).toBeGreaterThanOrEqual(0);
    }
    expect(p.health).toBeLessThanOrEqual(p.maxHealth);
    expect(p.cardsPlayedThisTurn).toBeLessThanOrEqual(state.rules.maxCardsPlayedPerTurn);
    for (const card of p.powers) expect(state.cards[card.cardId]?.type, `${id} powers zone`).toBe('power');
  }
  if (state.result === null) {
    expect(state.players.p1.health > 0 && state.players.p2.health > 0, 'alive while the battle runs').toBe(true);
  }
}

export function playRandomGame(config: BattleConfig): { state: BattleState; actions: number } {
  const deckSizes = { p1: config.players.p1.deck.length, p2: config.players.p2.deck.length };
  let state = createBattle(config).state;
  checkInvariants(state, deckSizes);
  let chooser: RngState = seedRng(config.seed ^ 0x5bd1e995);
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
    checkInvariants(state, deckSizes);
    actions++;
    if (actions > 10_000) throw new Error(`Game with seed ${config.seed} did not end.`);
  }
  expect(getLegalActions(state, 'p1')).toEqual([]);
  expect(getLegalActions(state, 'p2')).toEqual([]);
  return { state, actions };
}
