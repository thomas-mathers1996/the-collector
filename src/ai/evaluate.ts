import { opponentOf, type BattleState, type PlayerId } from '../engine';
import type { AiWeights } from '../content/rivals';

/** Larger than any ordinary score, so a win always beats anything else. */
export const WIN_SCORE = 1_000_000;

/**
 * Damage a poison stack will still deal if nothing changes: it ticks for its
 * size and then drops by one (GDD §4), so n + (n-1) + … + 1, but never more
 * than the health that is left.
 */
export function remainingPoisonDamage(poison: number, health: number): number {
  return Math.min((poison * (poison + 1)) / 2, health);
}

/**
 * Scores a position for `me`, normally just after `me` ends a turn. Higher is
 * better. The weights come from the rival's profile.
 */
export function evaluate(state: BattleState, me: PlayerId, w: AiWeights): number {
  const { result } = state;
  if (result !== null) {
    if (result.kind === 'draw') return 0;
    return result.winner === me ? WIN_SCORE : -WIN_SCORE;
  }
  const self = state.players[me];
  const opp = state.players[opponentOf(me)];

  let score = w.ownHealth * self.health - w.opponentHealth * opp.health;
  if (self.health < w.lowHealthThreshold) score -= w.lowHealthWeight * (w.lowHealthThreshold - self.health);
  score += w.shield * Math.min(self.shield, w.shieldCap);
  score += w.opponentPoison * remainingPoisonDamage(opp.poison, opp.health);
  score -= w.ownPoison * remainingPoisonDamage(self.poison, self.health);
  return score;
}
