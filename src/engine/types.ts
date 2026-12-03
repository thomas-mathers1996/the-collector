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
 * How much an operation does: a fixed number, or a stat read at the moment
 * the operation resolves, optionally capped. "Deal damage equal to your
 * current shield, capped at 15" is `{ stat: 'shield', of: 'self', cap: 15 }`.
 */
export type Amount = number | (StatRef & { cap?: number });

/** True when the stat, read at the moment it is checked, is at least `atLeast`. */
export interface Condition extends StatRef {
  atLeast: number;
}

/**
 * Effect operations, resolved in order when a card is played. Each amount and
 * condition is read when its own operation resolves, so earlier operations on
 * the same card can change it. Damage and poison hit the opponent; the rest
 * affect the card's owner.
 */
export type EffectOp =
  | { op: 'damage'; amount: Amount }
  | { op: 'shield'; amount: Amount }
  | { op: 'heal'; amount: Amount }
  | { op: 'poison'; amount: Amount }
  | { op: 'draw'; amount: Amount }
  | { op: 'conditional'; if: Condition; then: EffectOp[]; else?: EffectOp[] };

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
  effects: EffectOp[];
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
