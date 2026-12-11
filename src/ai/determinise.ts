import {
  nextUint32,
  opponentOf,
  shuffle,
  type BattleState,
  type CardDefinition,
  type CardId,
  type CardInstance,
  type OpponentView,
  type PlayerState,
  type PlayerView,
  type RngState,
} from '../engine';

/** Stands in for every card the AI cannot see. It is never played. */
export const HIDDEN_CARD_ID: CardId = '__hidden__';

const HIDDEN_CARD: CardDefinition = {
  id: HIDDEN_CARD_ID,
  name: 'Hidden card',
  cost: 0,
  type: 'skill',
  group: 'neutral',
  rarity: 'common',
  artKey: HIDDEN_CARD_ID,
  text: '',
  effects: [],
};

/** Instance ids for made-up cards start here, well clear of real ones. */
const FIRST_INVENTED_ID = 1_000_000;

/**
 * Builds a full battle state the AI can search, from its view alone
 * (CLAUDE.md, "AI"). Its own draw pile is shuffled with the AI's own RNG.
 * The opponent's hidden hand and draw pile are filled with hidden cards. The
 * state's RNG is seeded from the AI's RNG too, so the game RNG is never read
 * or advanced.
 */
export function determinise(view: PlayerView, rng: RngState): [state: BattleState, next: RngState] {
  let nextId = FIRST_INVENTED_ID;
  const invent = (cardId: CardId): CardInstance => ({ instanceId: nextId++, cardId });

  const [drawOrder, afterShuffle] = shuffle(view.self.drawPileCards, rng);
  const [stateRng, next] = nextUint32(afterShuffle);

  const self: PlayerState = {
    ...numbers(view.self),
    hand: [...view.self.hand],
    drawPile: drawOrder.map(invent),
    discardPile: [...view.self.discardPile],
    powers: [...view.self.powers],
  };
  const opponent: PlayerState = {
    ...numbers(view.opponent),
    hand: Array.from({ length: view.opponent.handCount }, () => invent(HIDDEN_CARD_ID)),
    drawPile: Array.from({ length: view.opponent.drawPileCount }, () => invent(HIDDEN_CARD_ID)),
    discardPile: [...view.opponent.discardPile],
    powers: [...view.opponent.powers],
  };

  const players = { [view.viewer]: self, [opponentOf(view.viewer)]: opponent } as Record<
    PlayerView['viewer'],
    PlayerState
  >;

  return [
    {
      seed: 0,
      rng: stateRng,
      rules: view.rules,
      cards: { ...view.cards, [HIDDEN_CARD_ID]: HIDDEN_CARD },
      turn: view.turn,
      activePlayer: view.activePlayer,
      players,
      result: view.result,
    },
    next,
  ];
}

function numbers(p: OpponentView): Omit<PlayerState, 'hand' | 'drawPile' | 'discardPile' | 'powers'> {
  return {
    id: p.id,
    name: p.name,
    health: p.health,
    maxHealth: p.maxHealth,
    shield: p.shield,
    energy: p.energy,
    maxEnergy: p.maxEnergy,
    poison: p.poison,
    cardsPlayedThisTurn: p.cardsPlayedThisTurn,
  };
}
