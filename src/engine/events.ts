import type { BattleResult, CardInstance, PlayerId } from './types';

/**
 * Everything that happens in a duel, in order. The combat log and every
 * animation are driven by these. Health, shield, energy and poison fields hold
 * the value *after* the event, so the UI never has to work anything out.
 */
export type BattleEvent =
  | { type: 'battle_started'; firstPlayer: PlayerId; names: Record<PlayerId, string> }
  | { type: 'turn_started'; player: PlayerId; turn: number }
  /** `amount` is the shield lost; `shield` is what is left (more than 0 only with a keep_shield power). */
  | { type: 'shield_expired'; player: PlayerId; amount: number; shield: number }
  | { type: 'energy_refilled'; player: PlayerId; energy: number }
  | { type: 'energy_gained'; player: PlayerId; amount: number; energy: number }
  /** `amount` is the max energy actually added (0 at the cap); `maxEnergy` is the new max. */
  | { type: 'max_energy_gained'; player: PlayerId; amount: number; maxEnergy: number }
  /** A power in play is about to apply its trigger or passive. Its effects' own events follow. */
  | { type: 'power_triggered'; player: PlayerId; card: CardInstance }
  | CardDrawnEvent
  | { type: 'deck_reshuffled'; player: PlayerId; count: number }
  | { type: 'card_played'; player: PlayerId; card: CardInstance; cost: number; energy: number }
  | {
      type: 'damage_dealt';
      source: PlayerId;
      target: PlayerId;
      amount: number;
      absorbed: number;
      healthLost: number;
      shield: number;
      health: number;
    }
  | { type: 'shield_gained'; player: PlayerId; amount: number; shield: number }
  /** `target` loses all its shield (`amount`, 0 if it had none). */
  | { type: 'shield_broken'; source: PlayerId; target: PlayerId; amount: number }
  | { type: 'healed'; player: PlayerId; amount: number; health: number }
  | { type: 'poison_applied'; source: PlayerId; target: PlayerId; amount: number; poison: number }
  /** `amount` is the poison actually removed; `poison` is what is left. */
  | { type: 'poison_cleansed'; player: PlayerId; amount: number; poison: number }
  | { type: 'poison_ticked'; player: PlayerId; damage: number; health: number; poison: number }
  | { type: 'hand_discarded'; player: PlayerId; cards: CardInstance[] }
  | { type: 'turn_ended'; player: PlayerId }
  | { type: 'battle_ended'; result: BattleResult };

export interface CardDrawnEvent {
  type: 'card_drawn';
  player: PlayerId;
  card: CardInstance;
}

/**
 * An event as one player may see it. The only hidden detail is which card the
 * opponent drew, so `card` is null for the opponent's draws.
 */
export type ViewEvent =
  | Exclude<BattleEvent, CardDrawnEvent>
  | { type: 'card_drawn'; player: PlayerId; card: CardInstance | null };
