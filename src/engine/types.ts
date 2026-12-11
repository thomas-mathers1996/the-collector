import type { RngState } from './rng';
import type { Rules } from './rules';

export type PlayerId = 'p1' | 'p2';
export const PLAYER_IDS: readonly PlayerId[] = ['p1', 'p2'];

export function opponentOf(player: PlayerId): PlayerId {
  return player === 'p1' ? 'p2' : 'p1';
}

/** A stable card id such as `quick_jab`. Never rename one once saves exist. */
export type CardId = string;

export type CardType = 'attack' | 'skill' | 'power';
export type CardGroup = 'neutral' | 'poison' | 'fortress' | 'spellcasting';
export type Rarity = 'common' | 'uncommon' | 'rare';

/** Whose value to read, from the point of view of the card's owner. */
export type Side = 'self' | 'opponent';

/**
 * Values an amount or condition can read from the state. While a card
 * resolves, `cardsPlayedThisTurn` already counts that card.
 */
export type Stat = 'health' | 'shield' | 'energy' | 'poison' | 'handCount' | 'cardsPlayedThisTurn';

export interface StatRef {
  stat: Stat;
  of: Side;
}

/**
 * A stat read at the moment the operation resolves, then worked out in this
 * order: add `plus`, multiply by `times`, round down, apply `cap`, and never
 * go below zero.
 *
 * - "Deal damage equal to your current shield, capped at 15":
 *   `{ stat: 'shield', of: 'self', cap: 15 }`
 * - "3 damage per other card played this turn, capped at 18":
 *   `{ stat: 'cardsPlayedThisTurn', of: 'self', plus: -1, times: 3, cap: 18 }`
 * - "50% of the opponent's poison, rounded down":
 *   `{ stat: 'poison', of: 'opponent', times: 0.5 }`
 */
export interface StatAmount extends StatRef {
  plus?: number;
  times?: number;
  cap?: number;
}

/** How much an operation does: a fixed number or a calculated stat. */
export type Amount = number | StatAmount;

/** True when the stat, read at the moment it is checked, is at least `atLeast`. */
export interface Condition extends StatRef {
  atLeast: number;
}

/**
 * Effect operations, resolved in order when a card is played. Each amount and
 * condition is read when its own operation resolves, so earlier operations on
 * the same card can change it. Damage and poison hit the opponent; the rest
 * affect the card's owner. `ramp` raises the owner's max energy for the rest
 * of the match (from their next turn); `break_shield` removes all of the
 * opponent's shield; `cleanse` removes up to `amount` of the owner's
 * poison.
 */
export type EffectOp =
  | { op: 'damage'; amount: Amount }
  | { op: 'shield'; amount: Amount }
  | { op: 'heal'; amount: Amount }
  | { op: 'poison'; amount: Amount }
  | { op: 'draw'; amount: Amount }
  | { op: 'energy'; amount: Amount }
  | { op: 'ramp'; amount: Amount }
  | { op: 'break_shield' }
  | { op: 'cleanse'; amount: Amount }
  | { op: 'conditional'; if: Condition; then: EffectOp[]; else?: EffectOp[] };

/**
 * Something a power in play does when an event happens (GDD §4: powers create
 * persistent effects for the match). A power never reacts to the play that
 * put it into play, and trigger effects never count as playing a card.
 *
 * - `card_played`: after its owner plays a card and that card's effects have
 *   resolved. `cardType` limits it to one type ("after each Attack you
 *   play"); `everyNth` fires only when the owner's play count this turn is a
 *   multiple of it ("after every third card you play each turn").
 */
export type PowerTrigger = {
  when: 'card_played';
  cardType?: CardType;
  everyNth?: number;
  effects: EffectOp[];
};

/**
 * A rule change that holds while a power is in play. Copies of the same
 * passive do not stack: the strongest one applies.
 *
 * - `keep_shield`: when its owner's shield would expire at turn start, keep
 *   `fraction` of it, rounded down (Iron Memory).
 */
export type PowerPassive = { kind: 'keep_shield'; fraction: number };

export interface CardDefinition {
  id: CardId;
  name: string;
  cost: number;
  type: CardType;
  group: CardGroup;
  rarity: Rarity;
  artKey: string;
  /** Rules text shown to the player. */
  text: string;
  /** Resolved when the card is played. */
  effects: EffectOp[];
  /** Powers only: what the card does while it is in play. */
  triggers?: PowerTrigger[];
  passives?: PowerPassive[];
}

/** One physical card in a match. Instance ids are unique across both players. */
export interface CardInstance {
  instanceId: number;
  cardId: CardId;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  health: number;
  maxHealth: number;
  shield: number;
  energy: number;
  /** Energy is refilled to this each turn. Starts at `rules.energyPerTurn`; `ramp` raises it up to `rules.maxEnergyCap`. */
  maxEnergy: number;
  poison: number;
  hand: CardInstance[];
  /** Index 0 is the top of the pile. */
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  /** Played power cards (GDD §4: they stay in an active effect zone). */
  powers: CardInstance[];
  cardsPlayedThisTurn: number;
}

export type BattleResult =
  | { kind: 'victory'; winner: PlayerId; loser: PlayerId }
  | { kind: 'draw'; reason: 'turn_limit' | 'mutual_defeat' };

/**
 * The whole duel as plain JSON-serialisable data. Engine functions never
 * mutate a state they are given; each action returns a new one.
 */
export interface BattleState {
  seed: number;
  rng: RngState;
  rules: Rules;
  /** Definitions of every card used in this match, by id. */
  cards: Record<CardId, CardDefinition>;
  /** Counts every turn of both players. Turn 1 is the first player's first turn. */
  turn: number;
  activePlayer: PlayerId;
  players: Record<PlayerId, PlayerState>;
  result: BattleResult | null;
}
