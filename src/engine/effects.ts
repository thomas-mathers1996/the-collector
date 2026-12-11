import { assertNever } from './assertNever';
import { emit, getDefinition, isOver, player, type Draft } from './draft';
import { applyPoison, breakShield, cleansePoison, dealDamage, drawCards, gainEnergy, gainMaxEnergy, gainShield, heal } from './operations';
import {
  opponentOf,
  type Amount,
  type CardDefinition,
  type CardInstance,
  type Condition,
  type EffectOp,
  type PlayerId,
  type Side,
  type StatRef,
} from './types';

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
      case 'energy':
        gainEnergy(draft, owner, evaluateAmount(draft, owner, effect.amount));
        break;
      case 'ramp':
        gainMaxEnergy(draft, owner, evaluateAmount(draft, owner, effect.amount));
        break;
      case 'break_shield':
        breakShield(draft, owner, opponent);
        break;
      case 'cleanse':
        cleansePoison(draft, owner, evaluateAmount(draft, owner, effect.amount));
        break;
      case 'conditional':
        resolveEffects(draft, owner, checkCondition(draft, owner, effect.if) ? effect.then : (effect.else ?? []));
        break;
      default:
        assertNever(effect, 'effect operation');
    }
  }
}

/**
 * Runs the `card_played` triggers of the owner's powers after `played` has
 * resolved, in the order the powers entered play. The power that was just
 * played does not react to itself.
 */
export function resolveCardPlayedTriggers(draft: Draft, owner: PlayerId, played: CardInstance, playedDefinition: CardDefinition): void {
  const p = player(draft, owner);
  // Copy the list: trigger effects cannot add powers, but this keeps the loop obviously safe.
  for (const power of [...p.powers]) {
    if (power.instanceId === played.instanceId) continue;
    for (const trigger of getDefinition(draft.state, power.cardId).triggers ?? []) {
      if (isOver(draft)) return;
      // One trigger kind so far. The switch makes a new kind a compile error until it is handled here.
      switch (trigger.when) {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        case 'card_played':
          if (trigger.cardType !== undefined && trigger.cardType !== playedDefinition.type) continue;
          if (trigger.everyNth !== undefined && (trigger.everyNth <= 0 || p.cardsPlayedThisTurn % trigger.everyNth !== 0)) continue;
          break;
        default:
          assertNever(trigger.when, 'power trigger');
      }
      emit(draft, { type: 'power_triggered', player: owner, card: power });
      resolveEffects(draft, owner, trigger.effects);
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

/** A whole number, never negative. See `StatAmount` for the order of the steps. */
export function evaluateAmount(draft: Draft, owner: PlayerId, amount: Amount): number {
  if (typeof amount === 'number') return Math.max(0, Math.floor(amount));
  const value = Math.floor((readStat(draft, owner, amount) + (amount.plus ?? 0)) * (amount.times ?? 1));
  return Math.max(0, amount.cap === undefined ? value : Math.min(value, amount.cap));
}

export function checkCondition(draft: Draft, owner: PlayerId, condition: Condition): boolean {
  return readStat(draft, owner, condition) >= condition.atLeast;
}
