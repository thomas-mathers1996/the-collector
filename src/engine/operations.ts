import { emit, endBattle, isOver, player, shuffleWithBattleRng, type Draft } from './draft';
import { opponentOf, type PlayerId } from './types';

/*
 * The basic rule operations. Card effects and power triggers are
 * built from these. Each one records its own events. Values never go below
 * zero, and health never goes above its maximum (GDD §4).
 */

/** Draws up to `count` cards, reshuffling the discard pile into an empty draw pile (GDD §4). */
export function drawCards(draft: Draft, playerId: PlayerId, count: number): void {
  const p = player(draft, playerId);
  for (let i = 0; i < count; i++) {
    if (p.drawPile.length === 0) {
      // If both piles are empty, draw as many as were available.
      if (p.discardPile.length === 0) return;
      reshuffleDiscardIntoDrawPile(draft, playerId);
    }
    const card = p.drawPile.shift();
    if (card === undefined) return;
    p.hand.push(card);
    emit(draft, { type: 'card_drawn', player: playerId, card });
  }
}

function reshuffleDiscardIntoDrawPile(draft: Draft, playerId: PlayerId): void {
  const p = player(draft, playerId);
  const count = p.discardPile.length;
  p.drawPile = shuffleWithBattleRng(draft, p.discardPile);
  p.discardPile = [];
  emit(draft, { type: 'deck_reshuffled', player: playerId, count });
}

/** Attack damage: shield absorbs it first, then health (GDD §4). */
export function dealDamage(draft: Draft, source: PlayerId, target: PlayerId, amount: number): void {
  const t = player(draft, target);
  const dealt = Math.max(0, amount);
  const absorbed = Math.min(t.shield, dealt);
  const healthLost = Math.min(t.health, dealt - absorbed);
  t.shield -= absorbed;
  t.health -= healthLost;
  emit(draft, {
    type: 'damage_dealt',
    source,
    target,
    amount: dealt,
    absorbed,
    healthLost,
    shield: t.shield,
    health: t.health,
  });
  checkLethal(draft);
}

export function gainShield(draft: Draft, playerId: PlayerId, amount: number): void {
  const p = player(draft, playerId);
  const gained = Math.max(0, amount);
  p.shield += gained;
  emit(draft, { type: 'shield_gained', player: playerId, amount: gained, shield: p.shield });
}

/** Adds energy for this turn only; the next turn start refills energy to the normal amount. */
export function gainEnergy(draft: Draft, playerId: PlayerId, amount: number): void {
  const p = player(draft, playerId);
  const gained = Math.max(0, amount);
  p.energy += gained;
  emit(draft, { type: 'energy_gained', player: playerId, amount: gained, energy: p.energy });
}

/** Raises max energy for the rest of the match, never above `rules.maxEnergyCap`. It takes effect at the next refill. */
export function gainMaxEnergy(draft: Draft, playerId: PlayerId, amount: number): void {
  const p = player(draft, playerId);
  const cap = Math.max(p.maxEnergy, draft.state.rules.maxEnergyCap);
  const gained = Math.min(Math.max(0, amount), cap - p.maxEnergy);
  p.maxEnergy += gained;
  emit(draft, { type: 'max_energy_gained', player: playerId, amount: gained, maxEnergy: p.maxEnergy });
}

/** Removes all of the target's shield (Shatter). */
export function breakShield(draft: Draft, source: PlayerId, target: PlayerId): void {
  const t = player(draft, target);
  const lost = t.shield;
  t.shield = 0;
  emit(draft, { type: 'shield_broken', source, target, amount: lost });
}

/** Restores health up to the maximum. The event reports how much was actually restored. */
export function heal(draft: Draft, playerId: PlayerId, amount: number): void {
  const p = player(draft, playerId);
  const healed = Math.min(Math.max(0, amount), p.maxHealth - p.health);
  p.health += healed;
  emit(draft, { type: 'healed', player: playerId, amount: healed, health: p.health });
}

export function applyPoison(draft: Draft, source: PlayerId, target: PlayerId, amount: number): void {
  const t = player(draft, target);
  const applied = Math.max(0, amount);
  t.poison += applied;
  emit(draft, { type: 'poison_applied', source, target, amount: applied, poison: t.poison });
}

/** Removes up to `amount` of the player's own poison (Antidote). */
export function cleansePoison(draft: Draft, playerId: PlayerId, amount: number): void {
  const p = player(draft, playerId);
  const removed = Math.min(p.poison, Math.max(0, amount));
  p.poison -= removed;
  emit(draft, { type: 'poison_cleansed', player: playerId, amount: removed, poison: p.poison });
}

/**
 * GDD §4: at the end of the poisoned player's own turn, poison deals damage
 * equal to the stack straight to health (shield does not block it), then the
 * stack drops by one.
 */
export function tickPoison(draft: Draft, playerId: PlayerId): void {
  const p = player(draft, playerId);
  if (p.poison <= 0) return;
  const damage = Math.min(p.health, p.poison);
  p.health -= damage;
  p.poison -= 1;
  emit(draft, { type: 'poison_ticked', player: playerId, damage, health: p.health, poison: p.poison });
  checkLethal(draft);
}

/** Ends the battle as soon as a player reaches zero health (GDD §4: "resolve lethal damage immediately"). */
export function checkLethal(draft: Draft): void {
  if (isOver(draft)) return;
  const p1Down = player(draft, 'p1').health <= 0;
  const p2Down = player(draft, 'p2').health <= 0;
  if (p1Down && p2Down) {
    endBattle(draft, { kind: 'draw', reason: 'mutual_defeat' });
  } else if (p1Down || p2Down) {
    const loser: PlayerId = p1Down ? 'p1' : 'p2';
    endBattle(draft, { kind: 'victory', winner: opponentOf(loser), loser });
  }
}
