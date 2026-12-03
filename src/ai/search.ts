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
}

/**
 * Picks one action for the viewer (CLAUDE.md, "AI"). For each of several
 * shuffles of its own draw pile it searches every order of plays for the rest
 * of the turn, scores where each line ends up, and averages. It returns only
 * the first action of the best line; the caller asks again after applying it.
 * It ends the turn unless some play scores strictly better than ending.
 */
export function chooseAction(view: PlayerView, profile: AiProfile, rng: RngState): AiDecision {
  if (view.result !== null || view.activePlayer !== view.viewer) {
    throw new Error(`chooseAction was asked to act for ${view.viewer}, but it is not their turn.`);
  }
  const me = view.viewer;
  let random = rng;
  const totals = new Map<Action, number>();
  let candidates: Action[] = [];

  for (let sample = 0; sample < Math.max(1, profile.samples); sample++) {
    const [state, next] = determinise(view, random);
    random = next;
    if (sample === 0) candidates = firstActions(state, me);
    for (const action of candidates) {
      totals.set(action, (totals.get(action) ?? 0) + valueAfter(state, action, me, profile, profile.searchDepth - 1));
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
  return { action: best.action, rng: random, options };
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

function apply(state: BattleState, action: Action): BattleState {
  const result = applyAction(state, action);
  if (!result.ok) throw new Error(`AI search tried an illegal action: ${result.error.message}`);
  return result.state;
}

function valueAfter(state: BattleState, action: Action, me: PlayerId, profile: AiProfile, depth: number): number {
  const next = apply(state, action);
  return action.type === 'end_turn' ? score(next, me, profile, 1) : bestLine(next, me, profile, depth, 1);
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
function bestLine(state: BattleState, me: PlayerId, profile: AiProfile, depth: number, actionsTaken: number): number {
  if (state.result !== null || state.activePlayer !== me) return score(state, me, profile, actionsTaken);
  let best = score(apply(state, { type: 'end_turn', player: me }), me, profile, actionsTaken + 1);
  if (depth <= 0) return best;
  for (const action of distinctPlays(state, me)) {
    best = Math.max(best, bestLine(apply(state, action), me, profile, depth - 1, actionsTaken + 1));
  }
  return best;
}
