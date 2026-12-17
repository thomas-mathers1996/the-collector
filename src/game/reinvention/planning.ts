import { getCard as baseCard } from '../../content/cards';
import type { CardDefinition } from '../../engine';
import { remaining, type Lock, type View } from '../lab/simultaneous';

const finisher: CardDefinition = {
  ...baseCard('haymaker'),
  id: 'meteor_strike',
  name: 'Meteor Strike',
  cost: 6,
  text: 'Deal 28 damage.',
  effects: [{ op: 'damage', amount: 28 }],
};
export function getCard(id: string) {
  return id === finisher.id ? finisher : baseCard(id);
}
export function drawCount(id: string) {
  const draw = getCard(id).effects.find((e) => e.op === 'draw');
  return typeof draw?.amount === 'number' ? draw.amount : 0;
}
export function flickerRefund(id: string, position: number) {
  return id === 'flicker' && position >= 2 ? 1 : 0;
}
export function budget(plan: string[], prefix: number) {
  let peak = 0,
    spent = 0;
  for (const [i, id] of plan.entries()) {
    spent += getCard(id).cost;
    peak = Math.max(peak, spent);
    spent -= flickerRefund(id, i + prefix);
  }
  return peak;
}
export function legal(v: View, plan: string[], lock?: Lock) {
  if (
    plan.some((id) => !id || drawCount(id)) ||
    !remaining(v.hand, plan) ||
    budget(plan, v.draws.length) > (lock?.limit ?? v.energy)
  )
    return false;
  if (!lock) return true;
  if (lock.full) return plan.join() === lock.original.join();
  return (
    plan.every((id) => getCard(id).cost <= lock.cap) &&
    lock.indices.every((i) => plan[i] === lock.original[i])
  );
}
export function reveal(v: View, plan: string[], priority: number[] = []): Lock {
  if (!legal(v, plan)) throw Error('Illegal plan');
  const count = 1 + Math.ceil(v.extra / 2);
  const cost = (i: number) => getCard(plan[i] as string).cost;
  const rank = (i: number) => (priority.includes(i) ? priority.indexOf(i) : priority.length + i);
  const indices = plan
    .map((_, i) => i)
    .sort((a, b) => cost(b) - cost(a) || rank(a) - rank(b))
    .slice(0, count);
  return {
    original: [...plan],
    indices,
    cap: indices.length ? cost(indices[0] as number) : 0,
    limit: budget(plan, v.draws.length),
    mode: 'fixed',
    full: plan.length <= count,
  };
}
