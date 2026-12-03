import { emit, endBattle, isOver, player, type Draft } from './draft';
import { drawCards, tickPoison } from './operations';
import { opponentOf, type PlayerId } from './types';

/**
 * GDD §4 turn start: clear the player's leftover shield, refill energy,
 * resolve start-of-turn effects, then draw.
 */
export function startTurn(draft: Draft, playerId: PlayerId): void {
  const { state } = draft;
  if (state.turn >= state.rules.maxTurns) {
    endBattle(draft, { kind: 'draw', reason: 'turn_limit' });
    return;
  }
  state.turn += 1;
  state.activePlayer = playerId;

  const p = player(draft, playerId);
  p.cardsPlayedThisTurn = 0;
  emit(draft, { type: 'turn_started', player: playerId, turn: state.turn });

  // Shield lasts through the opponent's turn and expires when its owner's next turn begins.
  if (p.shield > 0) {
    emit(draft, { type: 'shield_expired', player: playerId, amount: p.shield });
    p.shield = 0;
  }

  // GDD §4 second-player compensation: turn 2 is always the second player's first turn.
  const secondPlayersFirstTurn = state.turn === 2;
  p.energy = state.rules.energyPerTurn + (secondPlayersFirstTurn ? state.rules.secondPlayerExtraEnergy : 0);
  emit(draft, { type: 'energy_refilled', player: playerId, energy: p.energy });

  // Start-of-turn power triggers arrive in Phase 2.

  drawCards(draft, playerId, state.rules.cardsDrawnPerTurn + (secondPlayersFirstTurn ? state.rules.secondPlayerExtraCards : 0));
}

/**
 * GDD §4 turn end: discard the unplayed hand, resolve end-of-turn effects
 * (poison on the active player), then pass the turn.
 */
export function endTurn(draft: Draft): void {
  const playerId = draft.state.activePlayer;
  const p = player(draft, playerId);

  if (p.hand.length > 0) {
    const discarded = p.hand;
    p.discardPile.push(...discarded);
    p.hand = [];
    emit(draft, { type: 'hand_discarded', player: playerId, cards: discarded });
  }

  tickPoison(draft, playerId);
  if (isOver(draft)) return;

  emit(draft, { type: 'turn_ended', player: playerId });
  startTurn(draft, opponentOf(playerId));
}
