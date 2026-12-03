/**
 * Health checks for simulated matches (milestone 2.6): hand size, plays per
 * turn, burst damage, match length and loop guards. A match is measured by
 * replaying its action list, so `playMatch` stays unchanged.
 */
import { applyAction, createBattle, type Action, type BattleConfig, type BattleState, type PlayerId } from '../src/engine';

export interface MatchStats {
  turns: number;
  firstPlayer: PlayerId;
  winner: PlayerId | null;
  turnLimit: boolean;
  largestHand: number;
  mostPlaysInTurn: number;
  playCapHit: boolean;
  /** Attack damage (before shield) one player dealt in a single turn, poison ticks excluded. */
  mostDamageInTurn: number;
}

export function measureMatch(config: BattleConfig, actions: readonly Action[]): MatchStats {
  let { state } = createBattle(config);
  const firstPlayer = state.activePlayer;
  let largestHand = handMax(state);
  let mostPlaysInTurn = 0;
  let mostDamageInTurn = 0;
  let damageThisTurn = 0;
  for (const action of actions) {
    const result = applyAction(state, action);
    if (!result.ok) throw new Error(`Replay failed: ${result.error.message}`);
    const mover = state.activePlayer;
    for (const event of result.events) {
      if (event.type === 'turn_started') damageThisTurn = 0;
      if (event.type === 'damage_dealt' && event.source === mover) {
        damageThisTurn += event.amount;
        mostDamageInTurn = Math.max(mostDamageInTurn, damageThisTurn);
      }
    }
    mostPlaysInTurn = Math.max(mostPlaysInTurn, state.players[mover].cardsPlayedThisTurn, result.state.players[mover].cardsPlayedThisTurn);
    state = result.state;
    largestHand = Math.max(largestHand, handMax(state));
  }
  const result = state.result;
  return {
    turns: state.turn,
    firstPlayer,
    winner: result?.kind === 'victory' ? result.winner : null,
    turnLimit: result?.kind === 'draw' && result.reason === 'turn_limit',
    largestHand,
    mostPlaysInTurn,
    playCapHit: mostPlaysInTurn >= state.rules.maxCardsPlayedPerTurn,
    mostDamageInTurn,
  };
}

function handMax(state: BattleState): number {
  return Math.max(state.players.p1.hand.length, state.players.p2.hand.length);
}

/** Totals over many matches, printed after each sim run. */
export class StatsSummary {
  private readonly all: MatchStats[] = [];

  add(stats: MatchStats): void {
    this.all.push(stats);
  }

  get count(): number {
    return this.all.length;
  }

  lines(): string[] {
    const n = this.all.length;
    if (n === 0) return [];
    const decided = this.all.filter((s) => s.winner !== null);
    const firstWins = decided.filter((s) => s.winner === s.firstPlayer).length;
    const max = (pick: (s: MatchStats) => number): number => Math.max(...this.all.map(pick));
    const share = (count: number, of: number): string => (of === 0 ? '-' : `${((100 * count) / of).toFixed(1)}%`);
    const sortedTurns = this.all.map((s) => s.turns).sort((a, b) => a - b);
    const percentile = (p: number): number => sortedTurns[Math.min(n - 1, Math.floor(p * n))] ?? 0;
    const handCounts = new Map<number, number>();
    for (const s of this.all) handCounts.set(s.largestHand, (handCounts.get(s.largestHand) ?? 0) + 1);
    const handSpread = [...handCounts].sort((a, b) => a[0] - b[0]).map(([size, count]) => `${size}: ${share(count, n)}`).join(', ');
    return [
      `First player won ${share(firstWins, decided.length)} of ${decided.length} decided games.`,
      `Match length (total turns): average ${(this.all.reduce((t, s) => t + s.turns, 0) / n).toFixed(1)}, median ${percentile(0.5)}, 95th percentile ${percentile(0.95)}, longest ${max((s) => s.turns)}.`,
      `Wins by total turn 3: ${share(decided.filter((s) => s.turns <= 3).length, decided.length)} of decided games. Matches over 20 turns: ${this.all.filter((s) => s.turns > 20).length}. Turn-limit draws: ${this.all.filter((s) => s.turnLimit).length}.`,
      `Largest hand per match: ${handSpread}.`,
      `Most cards played in one turn: ${max((s) => s.mostPlaysInTurn)}. Matches that hit the play limit: ${this.all.filter((s) => s.playCapHit).length}.`,
      `Most attack damage in one turn: ${max((s) => s.mostDamageInTurn)}.`,
    ];
  }
}
