/** The engine's public API. Code outside src/engine should import from here. */
export type { Action, ActionError, ActionErrorCode, ActionResult } from './actions';
export { assertNever } from './assertNever';
export { applyAction, createBattle, getLegalActions, validateAction } from './battle';
export type { BattleConfig, PlayerSetup } from './battle';
export { describeDeckProblem, describeSizeRange, validateDeck } from './deck';
export type { DeckProblem } from './deck';
export type { BattleEvent, ViewEvent } from './events';
export { nextFloat, nextInt, nextUint32, seedRng, shuffle } from './rng';
export type { RngState } from './rng';
export { RULES } from './rules';
export type { Rules } from './rules';
export { opponentOf, PLAYER_IDS } from './types';
export type {
  Amount,
  Condition,
  Side,
  Stat,
  StatRef,
  StatAmount,
  PowerTrigger,
  PowerPassive,
  BattleResult,
  BattleState,
  CardDefinition,
  CardGroup,
  CardId,
  CardInstance,
  CardType,
  EffectOp,
  PlayerId,
  PlayerState,
  Rarity,
} from './types';
export { getEventsView, getView } from './view';
export type { OpponentView, PlayerView, SelfView } from './view';
