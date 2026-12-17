import { scenario } from '../lab/planner';
import { shuffle } from '../../engine';
import { budget, drawCount, getCard, legal, reveal } from './planning';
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
export function decide(v: View, policy: Policy, c?: Commit, shown: string[] = []) {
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
    const m = build(v.self, v.foe, { cards: [...v.draws, ...p], replies: c?.used ?? [] }, forecast);
    const free = v.energy - budget(p, v.draws.length);
    const reserveValue =
      !c && free && policy !== 'commit' && remaining(v.hand, p)?.some((id) => reactions[id])
        ? policy === 'save'
          ? 10
          : 3.6
        : 0;
    // An estimate only. Unrevealed slots are modelled as Jabs.
    const danger =
      Math.max(0, pressure - (incoming?.breaks ? 0 : m.shield)) +
      Math.max(0, (incoming?.poison ?? v.self.poison) - m.cleanse);
    const safe = Math.min(40, v.self.hp + m.heal) > danger;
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
      Math.min(m.heal, 40 - v.self.hp) +
      Math.min(m.cleanse, v.self.poison) * 2 +
      (m.powers.length - v.self.powers.length) * 6 +
      (m.breaks ? 2 : 0) +
      m.growth * Math.max(0, 7 - v.energy) +
      reserveValue +
      p.length * 0.01
    );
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
export function botPlan(s: Side, foe: Side, policy: Policy) {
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
  return commit(v, decide(v, policy));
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
export function revise(c: Commit, foe: Commit) {
  automate(c, foe, false);
  c.plan = decide(c.v, 'flex', c, inspect(c, foe));
}
export function settle(
  sides: Pair<Side>,
  commits: Pair<Commit>,
  animated = true,
  keep: Pair<string | undefined> = [undefined, undefined],
) {
  const result = resolveRound(sides, [turn(commits[0]), turn(commits[1])], animated);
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
export function begin(sides: Pair<Side>, round: number, bonus: Pair<number>) {
  for (const a of seats) {
    const s = sides[a];
    s.shield = s.powers.includes('iron_memory') ? Math.floor(s.shield / 2) : 0;
    s.energy = Math.min(8, 2 + s.growth + round);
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
export function deck(name: string) {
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
  constructor(
    names: Pair<string>,
    seed: number,
    readonly keepOne = false,
  ) {
    this.sides = [start(deck(names[0]), seed), start(deck(names[1]), seed ^ 0x9e3779b9)];
    this.next();
  }
  next() {
    if (!this.ready || this.done) throw Error('Invalid round');
    this.ready = false;
    this.eligibleCarry = [];
    delete this.mine;
    begin(this.sides, ++this.round, this.bonus);
    this.rival = botPlan(this.sides[1], this.sides[0], 'flex');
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
    automate(this.rival, this.mine, true);
  }
  react(r: Reply, plan: string[]) {
    if (!this.mine || !valid(this.mine, plan)) return false;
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
    revise(this.rival, this.mine);
    const mine = this.mine;
    const spare = (c: Commit) => remaining(c.v.hand, [...c.plan, ...c.used.map((r) => r.id)]) ?? [];
    this.eligibleCarry = spare(mine);
    const rivalKeep = this.keepOne
      ? spare(this.rival).sort((a, b) => getCard(b).cost - getCard(a).cost)[0]
      : undefined;
    const result = settle(this.sides, [mine, this.rival], true, [undefined, rivalKeep]);
    this.bonus = [result.sums[0].bonus, result.sums[1].bonus];
    this.ready = true;
    delete this.mine;
    return result;
  }
}
