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
// Brief 004: practice-only cards for the Adapt test deck. Ordinary one-cost cards whose bonus
// reads the rival's frozen public reveal (see condition()). Provisional values for testing.
const practice: CardDefinition[] = [
  {
    ...baseCard('counterpoint'),
    id: 'riposte',
    name: 'Riposte',
    type: 'skill',
    cost: 1,
    text: 'Gain 3 shield. If the rival revealed an attack, deal 4 damage.',
    effects: [{ op: 'shield', amount: 3 }],
  },
  {
    ...baseCard('quick_jab'),
    id: 'ambush',
    name: 'Ambush',
    type: 'attack',
    cost: 1,
    text: 'Deal 3 damage, plus 3 per draw card the rival activated.',
    effects: [{ op: 'damage', amount: 3 }],
  },
  {
    ...baseCard('stonewall'),
    id: 'brace_for_impact',
    name: 'Brace for Impact',
    type: 'skill',
    cost: 1,
    text: "Gain 2 shield plus the cost of the rival's priciest revealed card.",
    effects: [{ op: 'shield', amount: 2 }],
  },
];
const extra = new Map([finisher, ...practice].map((c) => [c.id, c]));
export function getCard(id: string) {
  return extra.get(id) ?? baseCard(id);
}
export const CONDITIONAL = new Set(practice.map((c) => c.id));
/**
 * The bonus a practice card gains from the rival's frozen public reveal (Brief 004).
 * `seen` is that reveal: activated draws first, then the plan with '' for hidden slots.
 * `sources` are the revealed slots that triggered it. Brief 005 (Intent) passes `foeDraws`, the
 * number of draw cards the rival actually activated: Ambush then counts those, seen or not.
 */
export function condition(id: string, seen: readonly string[] | undefined, foeDraws?: number) {
  const none = { damage: 0, shield: 0, sources: [] as number[] };
  if (!seen || !CONDITIONAL.has(id)) return none;
  const slots = seen.map((card, i) => ({ card, i })).filter((x) => x.card);
  if (id === 'riposte') {
    const attacks = slots.filter((x) => getCard(x.card).type === 'attack').map((x) => x.i);
    return attacks.length ? { damage: 4, shield: 0, sources: attacks } : none;
  }
  if (id === 'ambush') {
    const draws = slots.filter((x) => drawCount(x.card) > 0).map((x) => x.i);
    return { damage: 3 * (foeDraws ?? draws.length), shield: 0, sources: draws };
  }
  let top = 0;
  for (const x of slots) top = Math.max(top, getCard(x.card).cost);
  const sources = slots.filter((x) => top > 0 && getCard(x.card).cost === top).map((x) => x.i);
  return { damage: 0, shield: top, sources };
}
/** What a condition says once the reveal is known, e.g. "+4 damage". Empty when inactive. */
export function conditionText(id: string, seen: readonly string[] | undefined) {
  const c = condition(id, seen);
  if (c.damage) return '+' + String(c.damage) + ' damage';
  if (c.shield) return '+' + String(c.shield) + ' shield';
  return '';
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
/** Why a plan breaks legal(), in words for the player. Empty when the plan is legal. */
export function whyIllegal(v: View, plan: string[], lock?: Lock): string {
  if (plan.some((id) => drawCount(id))) return 'Draw cards are used during planning only';
  if (!remaining(v.hand, plan)) return 'You only hold so many copies';
  const need = budget(plan, v.draws.length);
  const limit = lock?.limit ?? v.energy;
  if (need > limit)
    return lock
      ? 'Needs ' + String(need) + ' energy. Your revealed plan committed ' + String(limit)
      : 'Needs ' + String(need) + ' energy. You have ' + String(limit);
  if (!lock) return '';
  if (lock.full && plan.join() !== lock.original.join()) return 'Every card is locked';
  const pricey = plan.find((id) => getCard(id).cost > lock.cap);
  if (pricey)
    return getCard(pricey).name + ' costs more than your highest locked card (' + String(lock.cap) + ')';
  if (!lock.indices.every((i) => plan[i] === lock.original[i])) return 'Locked cards stay in place';
  return '';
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
