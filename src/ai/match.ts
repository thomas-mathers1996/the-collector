import {
  applyAction,
  createBattle,
  getView,
  seedRng,
  type Action,
  type BattleConfig,
  type BattleState,
  type PlayerId,
  type RngState,
} from '../engine';
import type { Agent } from './agents';

export interface MatchRecord {
  state: BattleState;
  /** Every action in order: with the config, this replays the match exactly. */
  actions: Action[];
}

/**
 * Plays a whole match headlessly between two agents. Each agent only ever
 * sees its own view. Agents get their own RNGs, seeded from `aiSeed`, so the
 * game RNG is never shared with them.
 */
export function playMatch(config: BattleConfig, agents: Record<PlayerId, Agent>, aiSeed: number): MatchRecord {
  let { state } = createBattle(config);
  const rngs: Record<PlayerId, RngState> = { p1: seedRng(aiSeed), p2: seedRng(aiSeed ^ 0x9e3779b9) };
  const actions: Action[] = [];

  while (state.result === null) {
    const player = state.activePlayer;
    const decision = agents[player](getView(state, player), rngs[player]);
    rngs[player] = decision.rng;
    const result = applyAction(state, decision.action);
    if (!result.ok) throw new Error(`${player} chose an illegal action: ${result.error.message}`);
    state = result.state;
    actions.push(decision.action);
  }
  return { state, actions };
}
