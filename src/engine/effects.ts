import { assertNever } from './assertNever';
import { isOver, player, type Draft } from './draft';
import { applyPoison, dealDamage, drawCards, gainShield, heal } from './operations';
import { opponentOf, type Amount, type Condition, type EffectOp, type PlayerId, type Side, type StatRef } from './types';

/**
 * The effect interpreter. Resolves a card's operations in order and stops at
 * once if the battle ends part-way (GDD §4: lethal damage stops further
 * actions). A new card built from these operations needs no engine change.
 */
export function resolveEffects(draft: Draft, owner: PlayerId, effects: readonly EffectOp[]): void {
  const opponent = opponentOf(owner);
  for (const effect of effects) {
    if (isOver(draft)) return;
    switch (effect.op) {
      case 'damage':
        dealDamage(draft, owner, opponent, evaluateAmount(draft, owner, effect.amount));
        break;
      case 'shield':
        gainShield(draft, owner, evaluateAmount(draft, owner, effect.amount));
        break;
      case 'heal':
        heal(draft, owner, evaluateAmount(draft, owner, effect.amount));
        break;
      case 'poison':
        applyPoison(draft, owner, opponent, evaluateAmount(draft, owner, effect.amount));
        break;
      case 'draw':
        drawCards(draft, owner, evaluateAmount(draft, owner, effect.amount));
        break;
      case 'conditional':
        resolveEffects(draft, owner, checkCondition(draft, owner, effect.if) ? effect.then : (effect.else ?? []));
        break;
      default:
        assertNever(effect, 'effect operation');
    }
  }
}

function sidePlayer(owner: PlayerId, side: Side): PlayerId {
  return side === 'self' ? owner : opponentOf(owner);
}

export function readStat(draft: Draft, owner: PlayerId, ref: StatRef): number {
  const p = player(draft, sidePlayer(owner, ref.of));
  switch (ref.stat) {
    case 'health':
      return p.health;
    case 'shield':
      return p.shield;
    case 'energy':
      return p.energy;
    case 'poison':
      return p.poison;
    case 'handCount':
      return p.hand.length;
    case 'cardsPlayedThisTurn':
      return p.cardsPlayedThisTurn;
    default:
      return assertNever(ref.stat, 'stat');
  }
}

/** Never negative. A cap, if given, limits the value read from the state. */
export function evaluateAmount(draft: Draft, owner: PlayerId, amount: Amount): number {
  if (typeof amount === 'number') return Math.max(0, amount);
  const value = readStat(draft, owner, amount);
  return Math.max(0, amount.cap === undefined ? value : Math.min(value, amount.cap));
}

export function checkCondition(draft: Draft, owner: PlayerId, condition: Condition): boolean {
  return readStat(draft, owner, condition) >= condition.atLeast;
}
