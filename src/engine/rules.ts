/**
 * Every tuning constant for a duel. The values are the GDD §4 starting points
 * ("initial tuning parameters") and the §5 loop guards.
 */
export interface Rules {
  startingHealth: number;
  /**
   * Legal deck sizes, inclusive (GDD §5). Both are 15 for now; Phase 3.6
   * measures larger decks. A minimum alone does not lower consistency,
   * because players build at the minimum.
   */
  minDeckSize: number;
  maxDeckSize: number;
  /**
   * Each player's starting max energy. At the start of each own turn energy
   * is set (not added) to the player's max energy, which only `ramp` raises.
   */
  energyPerTurn: number;
  /** The highest max energy `ramp` can reach (Grow). */
  maxEnergyCap: number;
  cardsDrawnPerTurn: number;
  /**
   * GDD §4 second-player compensation: on the second player's first turn
   * only (turn 2), they draw this many extra cards and get this much extra
   * energy.
   */
  secondPlayerExtraCards: number;
  secondPlayerExtraEnergy: number;
  /** GDD §5 safety guard against infinite loops. Normal play should never reach it. */
  maxCardsPlayedPerTurn: number;
  maxCopiesPerCard: number;
  maxCopiesPerPower: number;
  /**
   * Safety cap on total turns (both players), meant only for simulations.
   * Reaching it ends the match as a draw. See "Stalemates" in CLAUDE.md.
   */
  maxTurns: number;
}

export const RULES: Readonly<Rules> = {
  startingHealth: 40,
  minDeckSize: 15,
  maxDeckSize: 15,
  energyPerTurn: 3,
  maxEnergyCap: 5,
  cardsDrawnPerTurn: 5,
  secondPlayerExtraCards: 1,
  secondPlayerExtraEnergy: 1,
  maxCardsPlayedPerTurn: 30,
  maxCopiesPerCard: 3,
  maxCopiesPerPower: 2,
  maxTurns: 100,
};
