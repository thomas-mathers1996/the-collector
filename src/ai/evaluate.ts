import { opponentOf, type BattleState, type PlayerId, type PlayerState } from '../engine';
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
 * Roughly how much of the match is still to come, from 1 at full health down
 * to 0: the lower of the two players' health fractions. A Power is worth less
 * when either player is close to defeat, because it has fewer turns to pay off.
 */
function healthFraction(p: PlayerState): number {
  return p.maxHealth > 0 ? Math.max(0, p.health) / p.maxHealth : 0;
}

export function matchLeft(self: PlayerState, opp: PlayerState): number {
  return Math.min(healthFraction(self), healthFraction(opp));
}

/**
 * The value of `owner`'s Powers in play. A Power that only has passives
 * counts once per card, because copies of a passive do not stack.
 */
export function powersValue(state: BattleState, owner: PlayerState, w: AiWeights): number {
  if (owner.powers.length === 0) return 0; // the common case: scoring runs for every position searched
  const counted = new Set<string>();
  let total = 0;
  for (const card of owner.powers) {
    const definition = state.cards[card.cardId];
    const passiveOnly = definition !== undefined && (definition.triggers ?? []).length === 0;
    if (passiveOnly && counted.has(card.cardId)) continue;
    counted.add(card.cardId);
    total += w.powerValues?.[card.cardId] ?? w.power;
  }
  return total;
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
  // Only our own Powers and ramp: the opponent's cannot change this turn, so they would not affect any choice.
  const ramped = self.maxEnergy - state.rules.energyPerTurn;
  const powers = powersValue(state, self, w);
  if (ramped > 0) score += matchLeft(self, opp) * w.ramp * ramped;
  if (powers > 0) score += matchLeft(self, opp) * powers;
  return score;
}
