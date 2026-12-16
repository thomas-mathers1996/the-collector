import { assertNever, type CardDefinition, type CardId, type PlayerId, type ViewEvent } from '../../engine';

/**
 * Turns one engine event into a combat-log line, from the human player's
 * point of view (defaults to p1). Returns null for events too small to log.
 */
export function describeEvent(
  event: ViewEvent,
  names: Record<PlayerId, string>,
  cards: Readonly<Record<CardId, CardDefinition>>,
  spectator = false,
  viewer: PlayerId = 'p1',
): string | null {
  const who = (p: PlayerId): string => (!spectator && p === viewer ? 'You' : names[p]);
  const whose = (p: PlayerId): string => (!spectator && p === viewer ? 'Your' : `${names[p]}'s`);
  const verb = (p: PlayerId, base: string, third = `${base}s`): string => (!spectator && p === viewer ? base : third);

  switch (event.type) {
    case 'battle_started':
      return `${who(event.firstPlayer)} ${verb(event.firstPlayer, 'go', 'goes')} first.`;
    case 'turn_started':
      return `== Turn ${event.turn}: ${!spectator && event.player === viewer ? 'your' : `${names[event.player]}'s`} turn ==`;
    case 'shield_expired':
      return event.shield > 0
        ? `${event.amount} of ${!spectator && event.player === viewer ? 'your' : `${names[event.player]}'s`} shield fades; ${event.shield} is kept.`
        : `${whose(event.player)} ${event.amount} shield fades.`;
    case 'energy_gained':
      return `${who(event.player)} ${verb(event.player, 'gain')} ${event.amount} energy (${event.energy} now).`;
    case 'max_energy_gained':
      return event.amount === 0
        ? `${whose(event.player)} max energy is already ${event.maxEnergy}.`
        : `${whose(event.player)} max energy grows to ${event.maxEnergy}.`;
    case 'shield_broken':
      return event.amount === 0
        ? `${who(event.target)} ${verb(event.target, 'have', 'has')} no shield to break.`
        : `${whose(event.target)} ${event.amount} shield shatters.`;
    case 'power_triggered': {
      const name = cards[event.card.cardId]?.name ?? event.card.cardId;
      return `${whose(event.player)} ${name} triggers.`;
    }
    case 'energy_refilled':
    case 'card_drawn':
    case 'turn_ended':
      return null;
    case 'deck_reshuffled':
      return `${who(event.player)} ${verb(event.player, 'shuffle')} ${event.count} cards back into the draw pile.`;
    case 'card_played': {
      const name = cards[event.card.cardId]?.name ?? event.card.cardId;
      return `${who(event.player)} ${verb(event.player, 'play')} ${name}.`;
    }
    case 'damage_dealt': {
      const target = event.target;
      if (event.amount === 0) return `${who(target)} ${verb(target, 'take')} no damage.`;
      if (event.healthLost === 0) return `${whose(target)} shield blocks all ${event.amount} damage.`;
      const blocked = event.absorbed > 0 ? `${whose(target)} shield blocks ${event.absorbed}. ` : '';
      return `${blocked}${who(target)} ${verb(target, 'take')} ${event.healthLost} damage (${event.health} left).`;
    }
    case 'shield_gained':
      return `${who(event.player)} ${verb(event.player, 'gain')} ${event.amount} shield (${event.shield} total).`;
    case 'healed':
      return event.amount === 0
        ? `${who(event.player)} ${verb(event.player, 'are', 'is')} already at full health.`
        : `${who(event.player)} ${verb(event.player, 'restore')} ${event.amount} health (${event.health}).`;
    case 'poison_applied':
      return `${who(event.target)} ${verb(event.target, 'are', 'is')} poisoned: +${event.amount} (${event.poison} total).`;
    case 'poison_cleansed':
      return event.amount === 0
        ? `${who(event.player)} ${verb(event.player, 'have', 'has')} no poison to remove.`
        : `${who(event.player)} ${verb(event.player, 'remove')} ${event.amount} poison (${event.poison} left).`;
    case 'poison_ticked':
      return `Poison deals ${event.damage} damage to ${!spectator && event.player === viewer ? 'you' : names[event.player]} (${event.poison} poison left).`;
    case 'hand_discarded':
      return `${who(event.player)} ${verb(event.player, 'discard')} ${event.cards.length} unplayed card${event.cards.length === 1 ? '' : 's'}.`;
    case 'battle_ended': {
      const { result } = event;
      if (result.kind === 'draw') {
        return result.reason === 'turn_limit' ? 'Draw: the turn limit was reached.' : 'Draw: both players fell.';
      }
      return !spectator && result.winner === viewer ? 'You win!' : `${names[result.winner]} wins.`;
    }
    default:
      return assertNever(event, 'event');
  }
}
