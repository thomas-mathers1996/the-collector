import { expect } from 'vitest';
import {
  applyAction,
  RULES,
  type Action,
  type BattleEvent,
  type BattleState,
  type CardDefinition,
  type CardId,
  type EffectOp,
  type PlayerId,
  type PlayerState,
  type Rules,
} from '../../src/engine';

/**
 * Engine test fixtures: simple cards that each exercise one operation. These
 * are not game content; the real cards arrive in src/content in milestone 1.3.
 */
function card(id: CardId, cost: number, effects: EffectOp[], type: CardDefinition['type'] = 'skill'): CardDefinition {
  return { id, name: id, cost, type, group: 'neutral', rarity: 'common', artKey: id, text: id, effects };
}

export const TEST_CARDS: readonly CardDefinition[] = [
  card('strike', 1, [{ op: 'damage', amount: 5 }], 'attack'),
  card('big_hit', 2, [{ op: 'damage', amount: 11 }], 'attack'),
  card('zap', 0, [{ op: 'damage', amount: 2 }], 'attack'),
  card('finisher', 3, [{ op: 'damage', amount: 99 }], 'attack'),
  // Damage then shield: used to check that effects stop at lethal.
  card('jab_guard', 1, [{ op: 'damage', amount: 3 }, { op: 'shield', amount: 3 }], 'attack'),
  card('guard', 1, [{ op: 'shield', amount: 6 }]),
  card('mend', 1, [{ op: 'heal', amount: 4 }]),
  card('toxin', 1, [{ op: 'poison', amount: 3 }]),
  card('study', 1, [{ op: 'draw', amount: 2 }]),
  card('idol', 2, [], 'power'),
];

export const CARD_MAP: Record<CardId, CardDefinition> = Object.fromEntries(TEST_CARDS.map((c) => [c.id, c]));

export interface PlayerSpec {
  hand?: CardId[];
  drawPile?: CardId[];
  discardPile?: CardId[];
  powers?: CardId[];
  health?: number;
  maxHealth?: number;
  shield?: number;
  energy?: number;
  maxEnergy?: number;
  poison?: number;
  cardsPlayedThisTurn?: number;
}

export interface StateSpec {
  active?: PlayerId;
  turn?: number;
  seed?: number;
  rules?: Partial<Rules>;
  /** Card definitions to use. Defaults to the engine test fixtures. */
  cards?: readonly CardDefinition[];
  p1?: PlayerSpec;
  p2?: PlayerSpec;
}

/**
 * Builds a battle state directly, in the middle of `active`'s turn, so tests
 * do not depend on shuffles. Instance ids are numbered in the order: p1 hand,
 * draw, discard, powers, then the same for p2.
 */
export function buildState(spec: StateSpec = {}): BattleState {
  const rules: Rules = { ...RULES, ...spec.rules };
  let nextId = 1;
  const instances = (ids: CardId[] = []) => ids.map((cardId) => ({ instanceId: nextId++, cardId }));

  const makePlayer = (id: PlayerId, s: PlayerSpec = {}): PlayerState => ({
    id,
    name: id === 'p1' ? 'Player' : 'Rival',
    health: s.health ?? rules.startingHealth,
    maxHealth: s.maxHealth ?? rules.startingHealth,
    shield: s.shield ?? 0,
    energy: s.energy ?? rules.energyPerTurn,
    maxEnergy: s.maxEnergy ?? rules.energyPerTurn,
    poison: s.poison ?? 0,
    hand: instances(s.hand),
    drawPile: instances(s.drawPile),
    discardPile: instances(s.discardPile),
    powers: instances(s.powers),
    cardsPlayedThisTurn: s.cardsPlayedThisTurn ?? 0,
  });

  const seed = spec.seed ?? 1;
  return {
    seed,
    rng: seed,
    rules,
    cards: spec.cards === undefined ? CARD_MAP : Object.fromEntries(spec.cards.map((c) => [c.id, c])),
    turn: spec.turn ?? 1,
    activePlayer: spec.active ?? 'p1',
    players: { p1: makePlayer('p1', spec.p1), p2: makePlayer('p2', spec.p2) },
    result: null,
  };
}

/** Freezes a value and everything inside it, so any mutation throws. */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Applies an action that must be legal; the input state is frozen to prove it is not changed. */
export function act(state: BattleState, action: Action): { state: BattleState; events: BattleEvent[] } {
  const result = applyAction(deepFreeze(state), action);
  if (!result.ok) throw new Error(`Expected a legal action, got ${result.error.code}: ${result.error.message}`);
  return { state: result.state, events: result.events };
}

/** Plays the first card with this id from the active player's hand. */
export function play(state: BattleState, cardId: CardId): { state: BattleState; events: BattleEvent[] } {
  const playerId = state.activePlayer;
  const instance = state.players[playerId].hand.find((c) => c.cardId === cardId);
  expect(instance, `${cardId} in ${playerId}'s hand`).toBeDefined();
  return act(state, { type: 'play_card', player: playerId, instanceId: instance?.instanceId ?? -1 });
}

export function endTurn(state: BattleState): { state: BattleState; events: BattleEvent[] } {
  return act(state, { type: 'end_turn', player: state.activePlayer });
}

export function eventTypes(events: readonly BattleEvent[]): BattleEvent['type'][] {
  return events.map((e) => e.type);
}

export function cardIds(cards: readonly { cardId: CardId }[]): CardId[] {
  return cards.map((c) => c.cardId);
}

export function countCards(p: PlayerState): number {
  return p.hand.length + p.drawPile.length + p.discardPile.length + p.powers.length;
}
