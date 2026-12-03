import type { BattleEvent } from './events';
import { nextInt, shuffle } from './rng';
import type { BattleResult, BattleState, CardDefinition, CardId, PlayerId, PlayerState } from './types';

/**
 * While one action resolves, the engine works on a private copy of the state
 * (the draft) and records events as it goes. Functions that take a Draft may
 * change `draft.state`; nothing outside the action can see it until it is
 * returned. Card instances, card definitions and rules are never changed, so
 * the copy can share them.
 */
export interface Draft {
  state: BattleState;
  events: BattleEvent[];
}

function copyPlayer(player: PlayerState): PlayerState {
  return {
    ...player,
    hand: [...player.hand],
    drawPile: [...player.drawPile],
    discardPile: [...player.discardPile],
    powers: [...player.powers],
  };
}

export function startDraft(state: BattleState): Draft {
  return {
    state: {
      ...state,
      players: { p1: copyPlayer(state.players.p1), p2: copyPlayer(state.players.p2) },
    },
    events: [],
  };
}

export function emit(draft: Draft, event: BattleEvent): void {
  draft.events.push(event);
}

export function player(draft: Draft, id: PlayerId): PlayerState {
  return draft.state.players[id];
}

export function isOver(draft: Draft): boolean {
  return draft.state.result !== null;
}

export function getDefinition(state: BattleState, cardId: CardId): CardDefinition {
  const definition = state.cards[cardId];
  if (definition === undefined) {
    throw new Error(`No definition for card "${cardId}" in this battle.`);
  }
  return definition;
}

export function randomInt(draft: Draft, maxExclusive: number): number {
  const [value, next] = nextInt(draft.state.rng, maxExclusive);
  draft.state.rng = next;
  return value;
}

export function shuffleWithBattleRng<T>(draft: Draft, items: readonly T[]): T[] {
  const [shuffled, next] = shuffle(items, draft.state.rng);
  draft.state.rng = next;
  return shuffled;
}

export function endBattle(draft: Draft, result: BattleResult): void {
  draft.state.result = result;
  emit(draft, { type: 'battle_ended', result });
}
