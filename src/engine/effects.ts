import { assertNever } from './assertNever';
import { isOver, type Draft } from './draft';
import { applyPoison, dealDamage, drawCards, gainShield, heal } from './operations';
import { opponentOf, type EffectOp, type PlayerId } from './types';

/**
 * Resolves a card's effect operations in order. Stops at once if the battle
 * ends part-way (GDD §4: lethal damage stops further actions).
 *
 * Milestone 1.3 grows this into the full effect interpreter.
 */
export function resolveEffects(draft: Draft, owner: PlayerId, effects: readonly EffectOp[]): void {
  const opponent = opponentOf(owner);
  for (const effect of effects) {
    if (isOver(draft)) return;
    switch (effect.op) {
      case 'damage':
        dealDamage(draft, owner, opponent, effect.amount);
        break;
      case 'shield':
        gainShield(draft, owner, effect.amount);
        break;
      case 'heal':
        heal(draft, owner, effect.amount);
        break;
      case 'poison':
        applyPoison(draft, owner, opponent, effect.amount);
        break;
      case 'draw':
        drawCards(draft, owner, effect.amount);
        break;
      default:
        assertNever(effect, 'effect operation');
    }
  }
}
