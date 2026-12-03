import type { BattleEvent } from './events';
import type { BattleState, PlayerId } from './types';

export type Action = { type: 'play_card'; player: PlayerId; instanceId: number } | { type: 'end_turn'; player: PlayerId };

export type ActionErrorCode =
  | 'battle_over'
  | 'not_your_turn'
  | 'card_not_in_hand'
  | 'not_enough_energy'
  | 'play_limit_reached';

export interface ActionError {
  code: ActionErrorCode;
  message: string;
}

export type ActionResult = { ok: true; state: BattleState; events: BattleEvent[] } | { ok: false; error: ActionError };
