import type { BattleEvent, ViewEvent } from './events';
import type { Rules } from './rules';
import {
  opponentOf,
  type BattleResult,
  type BattleState,
  type CardDefinition,
  type CardId,
  type CardInstance,
  type PlayerId,
  type PlayerState,
} from './types';

interface PublicPlayerInfo {
  id: PlayerId;
  name: string;
  health: number;
  maxHealth: number;
  shield: number;
  energy: number;
  maxEnergy: number;
  poison: number;
  discardPile: CardInstance[];
  powers: CardInstance[];
  cardsPlayedThisTurn: number;
  handCount: number;
  drawPileCount: number;
}

export interface SelfView extends PublicPlayerInfo {
  hand: CardInstance[];
  /** What is left in the draw pile, sorted by card id so the order stays hidden. */
  drawPileCards: CardId[];
}

export type OpponentView = PublicPlayerInfo;

/**
 * What one player is allowed to know. The UI and the AI read this, never the
 * raw state. Hidden: the opponent's hand, the order of both draw piles, and
 * the RNG (and seed), which would let a reader predict shuffles.
 */
export interface PlayerView {
  viewer: PlayerId;
  turn: number;
  activePlayer: PlayerId;
  result: BattleResult | null;
  rules: Rules;
  cards: Record<CardId, CardDefinition>;
  self: SelfView;
  opponent: OpponentView;
}

function publicInfo(p: PlayerState): PublicPlayerInfo {
  return {
    id: p.id,
    name: p.name,
    health: p.health,
    maxHealth: p.maxHealth,
    shield: p.shield,
    energy: p.energy,
    maxEnergy: p.maxEnergy,
    poison: p.poison,
    discardPile: [...p.discardPile],
    powers: [...p.powers],
    cardsPlayedThisTurn: p.cardsPlayedThisTurn,
    handCount: p.hand.length,
    drawPileCount: p.drawPile.length,
  };
}

export function getView(state: BattleState, viewer: PlayerId): PlayerView {
  const self = state.players[viewer];
  return {
    viewer,
    turn: state.turn,
    activePlayer: state.activePlayer,
    result: state.result,
    rules: state.rules,
    cards: state.cards,
    self: {
      ...publicInfo(self),
      hand: [...self.hand],
      drawPileCards: self.drawPile.map((c) => c.cardId).sort(),
    },
    opponent: publicInfo(state.players[opponentOf(viewer)]),
  };
}

/** Redacts events for one player: the opponent's draws do not say which card. */
export function getEventsView(events: readonly BattleEvent[], viewer: PlayerId): ViewEvent[] {
  return events.map((event): ViewEvent => {
    if (event.type === 'card_drawn' && event.player !== viewer) {
      return { type: 'card_drawn', player: event.player, card: null };
    }
    return event;
  });
}
