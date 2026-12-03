import { getLegalActions, nextInt, type Action, type PlayerView, type RngState } from '../engine';
import type { AiProfile } from '../content/rivals';
import { determinise } from './determinise';
import { chooseAction } from './search';

/**
 * Anything that can take a seat in a match: given what it can see and its own
 * RNG state, it returns an action and its next RNG state.
 */
export type Agent = (view: PlayerView, rng: RngState) => { action: Action; rng: RngState };

export function profileAgent(profile: AiProfile): Agent {
  return (view, rng) => chooseAction(view, profile, rng);
}

/** A baseline that picks uniformly among legal actions. Useful to check that an AI is better than chance. */
export const randomAgent: Agent = (view, rng) => {
  const [state, afterDeterminise] = determinise(view, rng);
  const legal = getLegalActions(state, view.viewer);
  const [index, next] = nextInt(afterDeterminise, legal.length);
  const action = legal[index];
  if (action === undefined) throw new Error('No legal actions to choose from.');
  return { action, rng: next };
};
