import {
  applyAction,
  getLegalActions,
  nextFloat,
  type Action,
  type BattleState,
  type PlayerId,
  type PlayerView,
  type RngState,
} from '../engine';
import type { AiProfile } from '../content/rivals';
import { determinise } from './determinise';
import { evaluate, WIN_SCORE } from './evaluate';

export interface ScoredAction {
  action: Action;
  score: number;
}

export interface AiDecision {
  action: Action;
  /** The AI's RNG state after deciding; pass it to the next decision. */
  rng: RngState;
  /** Every option considered, best first, for debugging and tests. */
  options: ScoredAction[];
  /** Positions searched (actions applied) for this decision, across all samples. */
  nodes: number;
}

/**
 * Picks one action for the viewer (CLAUDE.md, "AI"). For each of several
 * shuffles of its own draw pile it searches every order of plays for the rest
 * of the turn, scores where each line ends up, and averages. It returns only
 * the first action of the best line; the caller asks again after applying it.
 * It ends the turn unless some play scores strictly better than ending.
 *
 * Each sample has a budget of `profile.maxNodes` positions, split evenly
 * between the first actions so the order they are listed in does not matter.
 * A line that runs out of budget is scored as if the turn ended there.
 */
export function chooseAction(view: PlayerView, profile: AiProfile, rng: RngState): AiDecision {
  if (view.result !== null || view.activePlayer !== view.viewer) {
    throw new Error(`chooseAction was asked to act for ${view.viewer}, but it is not their turn.`);
  }
  const me = view.viewer;
  let random = rng;
  const totals = new Map<Action, number>();
  let candidates: Action[] = [];
  let nodes = 0;

  for (let sample = 0; sample < Math.max(1, profile.samples); sample++) {
    const [state, next] = determinise(view, random);
    random = next;
    if (sample === 0) candidates = firstActions(state, me);
    const share = Math.max(1, Math.floor(profile.maxNodes / Math.max(1, candidates.length)));
    for (const action of candidates) {
      const budget: Budget = { left: share };
      totals.set(action, (totals.get(action) ?? 0) + valueAfter(state, action, me, profile, profile.searchDepth - 1, budget));
      nodes += share - budget.left;
    }
  }

  const options: ScoredAction[] = [];
  for (const action of candidates) {
    const [noise, next] = nextFloat(random);
    random = next;
    const average = (totals.get(action) ?? 0) / Math.max(1, profile.samples);
    options.push({ action, score: average + noise * profile.randomness });
  }

  // Ending the turn is listed first and a stable sort keeps it first on ties.
  options.sort((a, b) => b.score - a.score);
  const best = options[0];
  if (best === undefined) throw new Error('No legal actions to choose from.');
  return { action: best.action, rng: random, options, nodes };
}

/** Ending the turn, then one play per distinct card in hand (copies of a card play the same). */
function firstActions(state: BattleState, me: PlayerId): Action[] {
  const end: Action = { type: 'end_turn', player: me };
  return [end, ...distinctPlays(state, me)];
}

function distinctPlays(state: BattleState, me: PlayerId): Action[] {
  const seen = new Set<string>();
  const plays: Action[] = [];
  for (const action of getLegalActions(state, me)) {
    if (action.type !== 'play_card') continue;
    const card = state.players[me].hand.find((c) => c.instanceId === action.instanceId);
    if (card === undefined || seen.has(card.cardId)) continue;
    seen.add(card.cardId);
    plays.push(action);
  }
  return plays;
}

/** Positions a line may still search. Every applied action uses one. */
interface Budget {
  left: number;
}

function apply(state: BattleState, action: Action, budget: Budget): BattleState {
  budget.left -= 1;
  const result = applyAction(state, action);
  if (!result.ok) throw new Error(`AI search tried an illegal action: ${result.error.message}`);
  return result.state;
}

function valueAfter(state: BattleState, action: Action, me: PlayerId, profile: AiProfile, depth: number, budget: Budget): number {
  const next = apply(state, action, budget);
  return action.type === 'end_turn' ? score(next, me, profile, 1) : bestLine(next, me, profile, depth, 1, budget);
}

/**
 * Scores a position reached after `actionsTaken` actions this turn. A win is
 * worth slightly less for each action it takes, so the AI wins as soon as it
 * can instead of taking a longer route to the same win.
 */
function score(state: BattleState, me: PlayerId, profile: AiProfile, actionsTaken: number): number {
  const value = evaluate(state, me, profile.weights);
  if (value >= WIN_SCORE) return value - actionsTaken;
  if (value <= -WIN_SCORE) return value + actionsTaken;
  return value;
}

/** The best score reachable from here by the end of this turn. */
function bestLine(state: BattleState, me: PlayerId, profile: AiProfile, depth: number, actionsTaken: number, budget: Budget): number {
  if (state.result !== null || state.activePlayer !== me) return score(state, me, profile, actionsTaken);
  let best = score(apply(state, { type: 'end_turn', player: me }, budget), me, profile, actionsTaken + 1);
  if (depth <= 0) return best;
  for (const action of distinctPlays(state, me)) {
    if (budget.left <= 0) break;
    best = Math.max(best, bestLine(apply(state, action, budget), me, profile, depth - 1, actionsTaken + 1, budget));
  }
  return best;
}
