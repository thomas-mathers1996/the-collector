import { scenario } from '../lab/planner';
import { RULES, shuffle } from '../../engine';
import { budget, drawCount, getCard, legal, reveal } from './planning';
import type { Lock } from '../lab/simultaneous';
import {
  activate,
  finished,
  remaining,
  start,
  view,
  type Pair,
  type Side,
  type View,
} from '../lab/simultaneous';
import {
  build,
  canReact,
  freeze,
  reactions,
  reserve,
  resolveRound,
  respond,
  revealTo,
  seats,
  turn,
  valid,
  type Commit,
  type Reply,
  type Turn,
} from './whole';

const rank: Record<string, number> = {
  resonance: 10,
  spore_engine: 10,
  bitter_brew: 8,
  venom_needle: 7,
  cultivate: 2,
  ramplate: 1,
  catalytic_burst: 1,
  flicker: 0,
  echo_pulse: -1,
};
export type Policy = 'flex' | 'commit' | 'save';

/**
 * Brief 004. Which round structure a duel uses. Original: reserve and react. Adapt: one public
 * reveal, then each side may privately revise its unlocked cards; no reactions or reserve.
 * `search` picks the bots' plan search: the original bounded local search, or every legal plan
 * (study only). `revise` off freezes both plans at reveal (study control).
 */
export interface Setup {
  mode: 'original' | 'adapt';
  maxHp: number;
  ramp: 'standard' | 'slow';
  search: 'local' | 'full';
  revise: boolean;
}
export const ORIGINAL: Setup = {
  mode: 'original',
  maxHp: RULES.startingHealth,
  ramp: 'standard',
  search: 'local',
  revise: true,
};
export const ADAPT: Setup = { ...ORIGINAL, mode: 'adapt' };
export const ADAPT_LONG: Setup = { ...ADAPT, maxHp: 60 };
/** Standard: 3, 4, 5 … 8. Slow: 3, 3, 4, 4, 5, 5 … 8. Grow adds to either, capped at 8. */
export function energyFor(round: number, growth: number, ramp: Setup['ramp'] = 'standard') {
  const base = ramp === 'slow' ? 3 + Math.floor((round - 1) / 2) : 2 + round;
  return Math.min(8, base + growth);
}

/** Cards whose place in the stack can change the result. */
function orderMatters(id: string) {
  const c = getCard(id);
  return (
    id === 'flicker' ||
    c.type === 'power' ||
    c.effects.some((e) => 'amount' in e && typeof e.amount !== 'number')
  );
}
function permutations(list: string[]): string[][] {
  if (list.length <= 1) return [list];
  const out: string[][] = [];
  const seen = new Set<string>();
  list.forEach((id, i) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const rest of permutations(list.filter((_, j) => j !== i))) out.push([id, ...rest]);
  });
  return out;
}
/** Every legal pre-reveal plan of ordinary cards: all subsets, in every order where order can matter. */
export function plans(v: View): string[][] {
  const pool = v.hand.filter((id) => !drawCount(id));
  const out: string[][] = [];
  const seen = new Set<string>();
  for (let mask = 0; mask < 1 << pool.length; mask++) {
    const pick = pool.filter((_, i) => mask & (1 << i)).sort();
    const key = pick.join();
    if (seen.has(key)) continue;
    seen.add(key);
    for (const p of pick.some(orderMatters) ? permutations(pick) : [pick]) if (legal(v, p)) out.push(p);
  }
  return out;
}
/** Search cap for revisions; `revisionStats.capped` counts how often it was reached. */
export const REVISION_CAP = 4000;
export const revisionStats = { searches: 0, capped: 0 };
/**
 * Every legal revision of a locked plan, the original first: locked cards stay at their
 * indices, the rest is any arrangement of hand cards within the lock (cap, budget, copies).
 * Stops after `limit` plans.
 */
export function revisions(v: View, l: Lock, limit = REVISION_CAP): string[][] {
  const out: string[][] = [[...l.original]];
  if (l.full) return out;
  const keys = new Set([l.original.join()]);
  const fixed = new Map(l.indices.map((i) => [i, l.original[i] ?? '']));
  const length = l.indices.length ? Math.max(...l.indices) + 1 : 0;
  const pool = remaining(
    v.hand.filter((id) => !drawCount(id) && getCard(id).cost <= l.cap),
    [...fixed.values()],
  );
  if (!pool) return out;
  if (limit === REVISION_CAP) revisionStats.searches++;
  const walk = (plan: string[], left: string[]) => {
    if (out.length >= limit) return;
    if (budget(plan, v.draws.length) > l.limit) return;
    if (plan.length >= length) {
      const key = plan.join();
      if (!keys.has(key) && legal(v, plan, l)) {
        keys.add(key);
        out.push([...plan]);
      }
    }
    const at = fixed.get(plan.length);
    if (at !== undefined) {
      walk([...plan, at], left);
      return;
    }
    const tried = new Set<string>();
    left.forEach((id, i) => {
      if (tried.has(id)) return;
      tried.add(id);
      walk(
        [...plan, id],
        left.filter((_, j) => j !== i),
      );
    });
  };
  walk([], pool);
  if (limit === REVISION_CAP && out.length >= limit) revisionStats.capped++;
  return out;
}
export function decide(v: View, policy: Policy, c?: Commit, shown: string[] = [], setup: Setup = ORIGINAL) {
  const max = setup.maxHp;
  const pool = v.hand.filter((id) => !drawCount(id)).sort((a, b) => (rank[b] ?? 4) - (rank[a] ?? 4));
  let best = c ? [...c.plan] : ([] as string[]);
  const incoming = c
    ? build(
        v.foe,
        v.self,
        { cards: shown.map((id) => id || 'quick_jab'), replies: [] },
        { cards: [], replies: c.used },
      )
    : undefined;
  const pressure = incoming?.attack ?? v.energy * 2;
  const forecast: Turn = { cards: shown, replies: [] };
  function score(p: string[]) {
    const m = build(
      v.self,
      v.foe,
      { cards: [...v.draws, ...p], replies: c?.used ?? [], ...(c?.seen ? { seen: c.seen } : {}) },
      forecast,
    );
    const free = v.energy - budget(p, v.draws.length);
    const reserveValue =
      !c &&
      free &&
      policy !== 'commit' &&
      setup.mode === 'original' &&
      remaining(v.hand, p)?.some((id) => reactions[id])
        ? policy === 'save'
          ? 10
          : 3.6
        : 0;
    // An estimate only. Unrevealed slots are modelled as Jabs.
    const danger =
      Math.max(0, pressure - (incoming?.breaks ? 0 : m.shield)) +
      Math.max(0, (incoming?.poison ?? v.self.poison) - m.cleanse);
    const safe = Math.min(max, v.self.hp + m.heal) > danger;
    const lethal =
      Math.max(0, m.attack - (m.breaks ? 0 : (incoming?.shield ?? v.foe.shield))) +
        Math.max(0, m.poison - (incoming?.cleanse ?? 0)) >=
      v.foe.hp;
    const finish = safe ? (lethal ? 100 : 0) : lethal ? -20 : -100;
    return (
      finish +
      m.attack +
      Math.min(m.shield, pressure) * 0.92 +
      0.06 * m.shield +
      2 * (m.poison - v.foe.poison) +
      Math.min(m.heal, max - v.self.hp) +
      Math.min(m.cleanse, v.self.poison) * 2 +
      (m.powers.length - v.self.powers.length) * 6 +
      (m.breaks ? 2 : 0) +
      m.growth * Math.max(0, 7 - v.energy) +
      reserveValue +
      p.length * 0.01
    );
  }
  if (setup.search === 'full') {
    let top = -Infinity;
    for (const p of c ? revisions(v, c.l).filter((x) => valid(c, x)) : plans(v)) {
      const n = score(p);
      if (n > top) {
        top = n;
        best = p;
      }
    }
    return best;
  }
  if (!c) for (const id of pool) if (budget([...best, id], v.draws.length) <= v.energy) best.push(id);
  let value = score(best);
  const seen = new Set([best.join()]);
  function test(p: string[]) {
    const key = p.join();
    if (seen.has(key)) return;
    seen.add(key);
    if (!(c ? valid(c, p) : legal(v, p))) return;
    const n = score(p);
    if (n > value) {
      value = n;
      best = p;
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    const base = best;
    const spare = new Set(remaining(pool, base));
    for (const id of spare) test([...base, id]);
    for (const [i, id] of base.entries()) {
      if (c?.l.indices.includes(i)) continue;
      test(base.filter((_, j) => j !== i));
      for (const x of spare) {
        const p = [...base];
        p[i] = x;
        test(p);
      }
      for (let j = i + 1; j < base.length; j++) {
        const x = base[j];
        if (x && x !== id) {
          const p = [...base];
          p[i] = x;
          p[j] = id;
          test(p);
        }
      }
    }
    if (base === best) break;
  }
  return best;
}
export function commit(v: View, plan: string[], priority: number[] = []): Commit {
  return { v, l: reveal(v, plan, priority), plan: [...plan], used: [] };
}
export function botPlan(s: Side, foe: Side, policy: Policy, setup: Setup = ORIGINAL) {
  let v = view(s, foe);
  while (
    v.energy >= 3 &&
    v.available &&
    v.hand.some(drawCount) &&
    v.hand.reduce((n, id) => n + (drawCount(id) ? 0 : getCard(id).cost), 0) < v.energy
  ) {
    const id = v.hand.find(drawCount);
    if (!id || !activate(s, id)) break;
    v = view(s, foe);
  }
  return commit(v, decide(v, policy, undefined, [], setup));
}
export function botReply(c: Commit, shown: string[], intel: boolean): Reply | undefined {
  if (!reserve(c.v, c.l, c.used)) return undefined;
  const ids = intel ? ['arcane_note', 'deep_breath'] : ['stonewall', 'shatter', 'antidote', 'counterpoint'];
  for (const id of ids) {
    if (!c.v.hand.includes(id)) continue;
    if (
      id === 'antidote' &&
      !shown.some((x) => x && getCard(x).group === 'poison') &&
      !c.v.foe.powers.includes('spore_engine')
    )
      continue;
    for (let target = -1; target < shown.length; target++) {
      const r = { id, target };
      if (canReact(c.v, c.l, c.plan, c.used, shown, r)) return r;
    }
  }
  return undefined;
}
export function automate(c: Commit, foe: Commit, intel: boolean) {
  for (;;) {
    const r = botReply(c, revealTo(foe), intel);
    if (!r || !respond(c, foe, r)) break;
  }
}
export function inspect(c: Commit, foe: Commit) {
  return c.used.some((r) => r.id === 'deep_breath') ? [...foe.v.draws, ...foe.l.original] : revealTo(foe);
}
export function revise(c: Commit, foe: Commit, setup: Setup = ORIGINAL) {
  if (setup.mode === 'original') automate(c, foe, false);
  if (setup.revise) c.plan = decide(c.v, 'flex', c, inspect(c, foe), setup);
}
/** Reveal both plans together: freeze the public reveal, then (Original only) buy information. */
export function revealBoth(c: Pair<Commit>, setup: Setup = ORIGINAL) {
  freeze(c[0], c[1]);
  if (setup.mode === 'original') for (const a of seats) automate(c[a], c[a ? 0 : 1], true);
}
export function settle(
  sides: Pair<Side>,
  commits: Pair<Commit>,
  animated = true,
  keep: Pair<string | undefined> = [undefined, undefined],
  maxHp: number = RULES.startingHealth,
) {
  const result = resolveRound(sides, [turn(commits[0]), turn(commits[1])], animated, maxHp);
  for (const a of seats) {
    const s = sides[a],
      next = result.after[a];
    const hand = remaining(s.hand, next.powers.slice(s.powers.length));
    if (!hand) throw Error('Missing Power');
    const retained = keep[a];
    const rest = retained ? remaining(hand, [retained]) : hand;
    if (!rest) throw Error('Missing retained card');
    s.discard.push(...rest, ...s.draws);
    Object.assign(s, next, { hand: retained ? [retained] : [], draws: [], extra: 0 });
  }
  return result;
}
export function begin(
  sides: Pair<Side>,
  round: number,
  bonus: Pair<number>,
  ramp: Setup['ramp'] = 'standard',
) {
  for (const a of seats) {
    const s = sides[a];
    s.shield = s.powers.includes('iron_memory') ? Math.floor(s.shield / 2) : 0;
    s.energy = energyFor(round, s.growth, ramp);
    // A copied draw grants the extra cards next round without playing a physical draw card.
    const draw = 5 - s.hand.length + bonus[a];
    for (let i = 0; i < draw; i++) {
      if (!s.pile.length && !s.discard.length) break;
      if (!s.pile.length) {
        [s.pile, s.rng] = shuffle(s.discard, s.rng);
        s.discard = [];
      }
      const id = s.pile.pop();
      if (id) s.hand.push(id);
    }
  }
}
export const decks: Record<string, string[]> = {
  Workshop: [
    'stonewall',
    'heavy_swing',
    'counterpoint',
    'deep_breath',
    'quick_jab',
    'shatter',
    'guard_up',
    'arcane_note',
    'flicker',
    'ramplate',
    'antidote',
    'haymaker',
  ],
  Venom: [
    'spore_engine',
    'bitter_brew',
    'bitter_brew',
    'cultivate',
    'venom_needle',
    'catalytic_burst',
    'noxious_guard',
    'quick_jab',
    'counterpoint',
    'arcane_note',
    'shatter',
    'deep_breath',
  ],
  Fortress: [
    'stonewall',
    'guard_up',
    'shield_tap',
    'ramplate',
    'iron_memory',
    'stonewall',
    'heavy_swing',
    'quick_jab',
    'antidote',
    'counterpoint',
    'haymaker',
    'shatter',
  ],
  Storm: [
    'resonance',
    'spark',
    'flicker',
    'deep_breath',
    'arcane_note',
    'echo_pulse',
    'counterpoint',
    'heavy_swing',
    'quick_jab',
    'flicker',
    'spark',
    'stonewall',
  ],
};
/** Brief 004 practice-only Workshop variant: Counterpoint, Antidote and Shatter become ordinary conditional cards. */
const tactics: Record<string, string> = {
  counterpoint: 'riposte',
  antidote: 'ambush',
  shatter: 'brace_for_impact',
};
export function deck(name: string) {
  if (name === 'Tactics') return (decks.Workshop ?? []).map((id) => tactics[id] ?? id);
  if (name === 'Finisher')
    return scenario('Burst').map((id, i, all) =>
      id === 'haymaker' && i === all.indexOf(id) ? 'meteor_strike' : id,
    );
  if (name === 'Burst') return scenario(name);
  const d = decks[name];
  if (!d) throw Error('Unknown deck');
  return d;
}

export class Duel {
  private sides: Pair<Side>;
  private rival!: Commit;
  private mine?: Commit;
  private bonus: Pair<number> = [0, 0];
  private ready = true;
  private eligibleCarry: string[] = [];
  get carryOptions() {
    return this.keepOne ? [...new Set(this.eligibleCarry)] : [];
  }
  carry(id: string) {
    if (!this.ready || !this.carryOptions.includes(id)) throw Error('Invalid retained card');
    const side = this.sides[0];
    const index = side.discard.lastIndexOf(id);
    if (index < 0) throw Error('Missing retained card');
    side.discard.splice(index, 1);
    side.hand.push(id);
    this.eligibleCarry = [];
  }
  round = 0;
  /** After resolve: whether you and the rival changed the revealed plan. */
  adapted: Pair<boolean> = [false, false];
  /** After resolve: each side's frozen view of the other's reveal (for condition notes). */
  lastSeen: Pair<string[]> = [[], []];
  constructor(
    names: Pair<string>,
    seed: number,
    readonly keepOne = false,
    readonly setup: Setup = ORIGINAL,
  ) {
    this.sides = [start(deck(names[0]), seed), start(deck(names[1]), seed ^ 0x9e3779b9)];
    for (const s of this.sides) s.hp = setup.maxHp;
    this.next();
  }
  next() {
    if (!this.ready || this.done) throw Error('Invalid round');
    this.ready = false;
    this.eligibleCarry = [];
    delete this.mine;
    begin(this.sides, ++this.round, this.bonus, this.setup.ramp);
    this.rival = botPlan(this.sides[1], this.sides[0], 'flex', this.setup);
  }
  get done() {
    return finished(this.sides) || this.round >= 60;
  }
  get state() {
    return view(this.sides[0], this.sides[1]);
  }
  get locked() {
    return this.mine ? structuredClone(this.mine) : undefined;
  }
  get shown() {
    return this.mine ? revealTo(this.rival) : [];
  }
  get seen() {
    return this.mine ? inspect(this.mine, this.rival) : [];
  }
  get reserved() {
    return this.mine ? this.rival.v.energy - this.rival.l.limit : 0;
  }
  draw(id: string, plan: string[]) {
    if (this.ready || this.mine) return false;
    const copy = structuredClone(this.sides[0]);
    if (!activate(copy, id) || !legal(view(copy, this.sides[1]), plan)) return false;
    this.sides[0] = copy;
    return true;
  }
  reveal(plan: string[], priority: number[]) {
    if (this.ready || this.mine) throw Error('Invalid reveal');
    this.mine = commit(this.state, plan, priority);
    freeze(this.mine, this.rival);
    if (this.setup.mode === 'original') automate(this.rival, this.mine, true);
  }
  /** Adapt: whether any legal plan other than the revealed one exists (reorders count). */
  get canAdapt() {
    return !!this.mine && revisions(this.mine.v, this.mine.l, 2).length > 1;
  }
  react(r: Reply, plan: string[]) {
    if (!this.mine || this.setup.mode !== 'original' || !valid(this.mine, plan)) return false;
    this.mine.plan = [...plan];
    return respond(this.mine, this.rival, r);
  }
  undoResponse() {
    if (!this.mine) return false;
    let i = this.mine.used.length - 1;
    while (i >= 0 && ['deep_breath', 'arcane_note'].includes(this.mine.used[i]?.id ?? '')) i--;
    if (i < 0) return false;
    this.mine.used.splice(i, 1);
    return true;
  }
  resolve(plan: string[]) {
    if (!this.mine || !valid(this.mine, plan)) throw Error('Invalid plan');
    this.mine.plan = [...plan];
    revise(this.rival, this.mine, this.setup);
    const mine = this.mine;
    const changed = (c: Commit) => c.plan.join() !== c.l.original.join();
    this.adapted = [changed(mine), changed(this.rival)];
    this.lastSeen = [mine.seen ?? [], this.rival.seen ?? []];
    const spare = (c: Commit) => remaining(c.v.hand, [...c.plan, ...c.used.map((r) => r.id)]) ?? [];
    this.eligibleCarry = spare(mine);
    const rivalKeep = this.keepOne
      ? spare(this.rival).sort((a, b) => getCard(b).cost - getCard(a).cost)[0]
      : undefined;
    const result = settle(this.sides, [mine, this.rival], true, [undefined, rivalKeep], this.setup.maxHp);
    this.bonus = [result.sums[0].bonus, result.sums[1].bonus];
    this.ready = true;
    delete this.mine;
    return result;
  }
}
