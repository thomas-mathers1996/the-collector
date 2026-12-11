import type { Action, ActionError, ActionErrorCode, ActionResult } from './actions';
import { assertNever } from './assertNever';
import { emit, getDefinition, player, randomInt, shuffleWithBattleRng, startDraft, type Draft } from './draft';
import { resolveCardPlayedTriggers, resolveEffects } from './effects';
import type { BattleEvent } from './events';
import { seedRng } from './rng';
import { RULES, type Rules } from './rules';
import { endTurn, startTurn } from './turns';
import {
  PLAYER_IDS,
  type BattleState,
  type CardDefinition,
  type CardId,
  type CardInstance,
  type PlayerId,
  type PlayerState,
} from './types';

export interface PlayerSetup {
  name: string;
  deck: readonly CardId[];
}

export interface BattleConfig {
  seed: number;
  /** Definitions for (at least) every card in both decks. */
  cards: readonly CardDefinition[];
  players: Record<PlayerId, PlayerSetup>;
  rules?: Partial<Rules>;
  /** Normally picked at random from the seed (GDD §4). Tests may fix it. */
  firstPlayer?: PlayerId;
}

/**
 * Sets up a duel: shuffles both decks, picks the first player and starts the
 * first turn. Throws if the config itself is broken (an unknown card id, say);
 * checking deck legality is the caller's job.
 */
export function createBattle(config: BattleConfig): { state: BattleState; events: BattleEvent[] } {
  const rules: Rules = { ...RULES, ...config.rules };
  const cards = collectDefinitions(config);
  const seed = config.seed >>> 0;

  let nextInstanceId = 1;
  const makePlayer = (id: PlayerId): PlayerState => {
    const deck = config.players[id].deck.map((cardId): CardInstance => ({ instanceId: nextInstanceId++, cardId }));
    return {
      id,
      name: config.players[id].name,
      health: rules.startingHealth,
      maxHealth: rules.startingHealth,
      shield: 0,
      energy: 0,
      maxEnergy: rules.energyPerTurn,
      poison: 0,
      hand: [],
      drawPile: deck,
      discardPile: [],
      powers: [],
      cardsPlayedThisTurn: 0,
    };
  };

  const draft: Draft = startDraft({
    seed,
    rng: seedRng(seed),
    rules,
    cards,
    turn: 0,
    activePlayer: 'p1',
    players: { p1: makePlayer('p1'), p2: makePlayer('p2') },
    result: null,
  });

  for (const id of PLAYER_IDS) {
    const p = player(draft, id);
    p.drawPile = shuffleWithBattleRng(draft, p.drawPile);
  }
  const firstPlayer = config.firstPlayer ?? (randomInt(draft, 2) === 0 ? 'p1' : 'p2');

  emit(draft, {
    type: 'battle_started',
    firstPlayer,
    names: { p1: config.players.p1.name, p2: config.players.p2.name },
  });
  startTurn(draft, firstPlayer);

  return { state: draft.state, events: draft.events };
}

function collectDefinitions(config: BattleConfig): Record<CardId, CardDefinition> {
  const catalog = new Map<CardId, CardDefinition>();
  for (const definition of config.cards) {
    if (catalog.has(definition.id)) throw new Error(`Card "${definition.id}" is defined twice.`);
    catalog.set(definition.id, definition);
  }
  const used: Record<CardId, CardDefinition> = {};
  for (const id of PLAYER_IDS) {
    const { deck } = config.players[id];
    if (deck.length === 0) throw new Error(`Player ${id} has an empty deck.`);
    for (const cardId of deck) {
      const definition = catalog.get(cardId);
      if (definition === undefined) throw new Error(`Player ${id}'s deck has unknown card "${cardId}".`);
      used[cardId] = definition;
    }
  }
  return used;
}

/**
 * Applies one action. Never changes `state`: a legal action returns a new
 * state and the events it caused; an illegal one returns an error.
 */
export function applyAction(state: BattleState, action: Action): ActionResult {
  const error = validateAction(state, action);
  if (error !== null) return { ok: false, error };

  const draft = startDraft(state);
  switch (action.type) {
    case 'play_card':
      playCard(draft, action.instanceId);
      break;
    case 'end_turn':
      endTurn(draft);
      break;
    default:
      assertNever(action, 'action');
  }
  return { ok: true, state: draft.state, events: draft.events };
}

/** Returns why an action is illegal, or null if it is legal. */
export function validateAction(state: BattleState, action: Action): ActionError | null {
  if (state.result !== null) return fail('battle_over', 'The battle is over.');
  if (action.player !== state.activePlayer) return fail('not_your_turn', `It is not ${action.player}'s turn.`);

  switch (action.type) {
    case 'end_turn':
      return null;
    case 'play_card': {
      const p = state.players[action.player];
      const card = p.hand.find((c) => c.instanceId === action.instanceId);
      if (card === undefined) return fail('card_not_in_hand', `Card ${action.instanceId} is not in hand.`);
      if (p.cardsPlayedThisTurn >= state.rules.maxCardsPlayedPerTurn) {
        return fail('play_limit_reached', `No more than ${state.rules.maxCardsPlayedPerTurn} cards can be played in a turn.`);
      }
      const { cost, name } = getDefinition(state, card.cardId);
      if (cost > p.energy) return fail('not_enough_energy', `${name} costs ${cost} energy; ${p.energy} is left.`);
      return null;
    }
    default:
      return assertNever(action, 'action');
  }
}

function fail(code: ActionErrorCode, message: string): ActionError {
  return { code, message };
}

/**
 * Pays for the card and moves it out of the hand before its effects resolve:
 * to the discard pile, or to the powers zone for a power (GDD §4).
 */
function playCard(draft: Draft, instanceId: number): void {
  const owner = draft.state.activePlayer;
  const p = player(draft, owner);
  const index = p.hand.findIndex((c) => c.instanceId === instanceId);
  const [card] = p.hand.splice(index, 1);
  if (card === undefined) throw new Error(`Card ${instanceId} vanished from hand.`);
  const definition = getDefinition(draft.state, card.cardId);

  p.energy -= definition.cost;
  p.cardsPlayedThisTurn += 1;
  (definition.type === 'power' ? p.powers : p.discardPile).push(card);
  emit(draft, { type: 'card_played', player: owner, card, cost: definition.cost, energy: p.energy });

  resolveEffects(draft, owner, definition.effects);
  resolveCardPlayedTriggers(draft, owner, card, definition);
}

/** Every legal action for a player: each playable card in hand, and ending the turn. */
export function getLegalActions(state: BattleState, playerId: PlayerId): Action[] {
  if (state.result !== null || state.activePlayer !== playerId) return [];
  const candidates: Action[] = [
    ...state.players[playerId].hand.map(
      (card): Action => ({ type: 'play_card', player: playerId, instanceId: card.instanceId }),
    ),
    { type: 'end_turn', player: playerId },
  ];
  return candidates.filter((action) => validateAction(state, action) === null);
}
