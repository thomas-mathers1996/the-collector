import { getCard } from '../../content/cards';
import {
  activate,
  budget,
  drawCount,
  legal,
  remaining,
  resolve,
  view,
  type Board,
  type Lock,
  type Side,
  type View,
} from './simultaneous';

export const styles = ['Adaptive', 'Greedy', 'Aggressive', 'Defensive', 'Draw', 'Combo'] as const;
export type Style = (typeof styles)[number];
export function decideDraw(v: View, style: Style) {
  if (!v.available || !v.energy) return '';
  const id = ['deep_breath', 'arcane_note'].find((c) => v.hand.includes(c));
  if (!id) return '';
  const demand = v.hand.reduce((n, c) => n + (drawCount(c) ? 0 : getCard(c).cost), 0);
  if (
    style === 'Draw' ||
    demand < v.energy ||
    (style === 'Combo' && v.energy >= 3 && v.extra < 3) ||
    (style === 'Adaptive' && id === 'deep_breath' && v.energy >= 4 && demand <= v.energy + 1)
  )
    return id;
  return '';
}
// No pile order or opponent commitments enter the decision.
export function prepare(s: Side, foe: Board, style: Style) {
  for (;;) {
    const v = view(s, foe);
    const id = decideDraw(v, style);
    if (!id || !activate(s, id)) return v;
  }
}
const priority: Record<string, number> = {
  spore_engine: 10,
  resonance: 9,
  stonewall: 7,
  guard_up: 6,
  noxious_guard: 7,
  bitter_brew: 6,
  venom_needle: 5,
  cultivate: 1,
  ramplate: 2,
  catalytic_burst: 0,
  flicker: -1,
  echo_pulse: -2,
};
export function evaluate(v: View, plan: string[], forecast: string[], style: Style) {
  const [me, them] = resolve([v.self, v.foe], [[...v.draws, ...plan], forecast]);
  if (!me.hp || !them.hp) return !me.hp && !them.hp ? 0 : me.hp ? 1000 + me.hp : -1000 - them.hp;
  const attack = v.foe.hp - them.hp + 1.6 * them.poison;
  const defence =
    me.hp - v.self.hp - 1.6 * me.poison + me.shield * (me.powers.includes('iron_memory') ? 0.52 : 0.06);
  const setup =
    me.powers.reduce((n, id) => n + (id === 'iron_memory' ? 4 : 7), 0) +
    Math.min(2, 8 - v.energy) * (me.growth - v.self.growth) * 3;
  return (
    attack * (style === 'Aggressive' ? 1.6 : 1) +
    defence * (style === 'Defensive' ? 1.6 : 1) +
    setup * (style === 'Combo' ? 1.6 : 1) +
    plan.length * 0.01
  );
}
// Bounded local search: add, drop, replace or swap one card, then improve again.
export function choose(v: View, style: Style, lock?: Lock, shown: string[] = []) {
  if (lock && (lock.mode === 'off' || style === 'Greedy' || (lock.full && lock.mode === 'fixed')))
    return [...lock.original];
  const forecast = shown.length
    ? shown.map((c) => c || 'quick_jab')
    : Array<string>(Math.min(5, Math.max(1, Math.floor(v.energy * 0.65)))).fill('quick_jab');
  const pool = v.hand.filter((c) => !drawCount(c)).sort((a, b) => (priority[b] ?? 3) - (priority[a] ?? 3));
  let best = lock ? [...lock.original] : ([] as string[]);
  if (!lock) for (const c of pool) if (budget([...best, c], v.draws.length) <= v.energy) best.push(c);
  let score = evaluate(v, best, forecast, style);
  const seen = new Set([best.join()]);
  function test(p: string[]) {
    const key = p.join();
    if (seen.has(key)) return;
    seen.add(key);
    if (!legal(v, p, lock)) return;
    const n = evaluate(v, p, forecast, style);
    if (n > score) {
      score = n;
      best = p;
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    const base = best;
    const spare = new Set(remaining(pool, base));
    for (const c of spare) test([...base, c]);
    for (const [i, id] of base.entries()) {
      if (lock?.mode === 'fixed' && lock.indices.includes(i)) continue;
      for (const c of spare) {
        const p = [...base];
        p[i] = c;
        test(p);
      }
      for (let j = i + 1; j < base.length; j++) {
        const other = base[j];
        if (!other || id === other) continue;
        const p = [...base];
        p[i] = other;
        p[j] = id;
        test(p);
      }
      test(base.filter((_, j) => i !== j));
    }
    if (best === base) break;
  }
  return best;
}
export const basics = ['quick_jab', 'guard_up', 'quick_jab', 'guard_up', 'quick_jab', 'guard_up'];
export const scenarios: Record<string, string[]> = {
  Balanced: [...basics, 'stonewall', 'ramplate', 'shatter', 'haymaker', 'heavy_swing', 'antidote'],
  Poison: [
    ...basics,
    'spore_engine',
    'venom_needle',
    'bitter_brew',
    'cultivate',
    'catalytic_burst',
    'noxious_guard',
  ],
  Draw: [
    'deep_breath',
    'deep_breath',
    'deep_breath',
    'arcane_note',
    'arcane_note',
    'spark',
    'spark',
    'flicker',
    'flicker',
    'echo_pulse',
    'echo_pulse',
    'resonance',
  ],
  Combo: [...basics, 'resonance', 'spark', 'flicker', 'echo_pulse', 'deep_breath', 'arcane_note'],
  Fortress: [...basics, 'stonewall', 'iron_memory', 'ramplate', 'shield_tap', 'heavy_swing', 'antidote'],
  Burst: [...basics, 'grow', 'heavy_swing', 'heavy_swing', 'haymaker', 'haymaker', 'shatter'],
};
export function scenario(name: string) {
  const deck = scenarios[name];
  if (!deck) throw Error('Unknown scenario');
  return [...deck];
}
