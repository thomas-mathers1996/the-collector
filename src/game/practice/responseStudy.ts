// Brief 003 study harness: is holding a response worth it? Study only. It reads
// the practice rules (whole.ts, duel.ts, planning.ts) and never changes them.
// Pure and seeded: no Phaser, no Math.random, no timers.
import { RULES } from '../../engine';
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
import { budget, drawCount, getCard, legal } from '../reinvention/planning';
import {
  accepts,
  build,
  canReact,
  other,
  reactions,
  reserve,
  resolveRound,
  revealTo,
  seats,
  turn,
  type Commit,
  type Turn,
} from '../reinvention/whole';
import { automate, begin, botPlan, commit, deck, revise, settle } from '../reinvention/duel';

export const DECKS = ['Workshop', 'Fortress', 'Venom', 'Storm'] as const;
/** Responses that answer a revealed card. Deep Breath and Arcane Note buy information instead. */
export const ANSWERS = ['stonewall', 'shatter', 'counterpoint', 'antidote'] as const;
export const RESPONSES = Object.keys(reactions);

export type Arm = 'spend' | 'flex' | 'matched' | 'hold';
export const ARMS: Arm[] = ['spend', 'flex', 'matched', 'hold'];

// ---- Planning -----------------------------------------------------------

/**
 * Copy of decide()'s pre-reveal score in duel.ts (no commit, nothing shown yet),
 * so the study-only search ranks plans exactly as the flexible pilot does.
 * `reserveWeight` is 3.6 for the flexible pilot and 0 for a pure spend score.
 */
export function planScore(v: View, p: string[], reserveWeight: number) {
  const m = build(v.self, v.foe, { cards: [...v.draws, ...p], replies: [] }, { cards: [], replies: [] });
  const pressure = v.energy * 2;
  const free = v.energy - budget(p, v.draws.length);
  const reserveValue = free && remaining(v.hand, p)?.some((id) => reactions[id]) ? reserveWeight : 0;
  const danger = Math.max(0, pressure - m.shield) + Math.max(0, v.self.poison - m.cleanse);
  const safe = Math.min(40, v.self.hp + m.heal) > danger;
  const lethal = Math.max(0, m.attack - (m.breaks ? 0 : v.foe.shield)) + Math.max(0, m.poison) >= v.foe.hp;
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

/** Every legal plan of ordinary (non-draw) cards: all subsets, and all orders where order can matter. */
export function candidates(v: View): string[][] {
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

function best(list: string[][], rank: (p: string[]) => number) {
  let top = list[0] ?? [];
  let value = -Infinity;
  for (const p of list) {
    const s = rank(p);
    if (s > value) {
      value = s;
      top = p;
    }
  }
  return { plan: top, value };
}

/** Spend-first: the most ordinary energy committed, ties broken by the flexible score. */
export function spendFirst(v: View) {
  return best(candidates(v), (p) => budget(p, v.draws.length) * 1000 + planScore(v, p, 3.6)).plan;
}
/** Matched flexible: the same score as decide(), but searched exhaustively. */
export function matchedFlex(v: View) {
  return best(candidates(v), (p) => planScore(v, p, 3.6)).plan;
}

/** Per opponent deck and answer: how often a target shows after reveal, and its average size. */
export type Prior = Record<string, Record<string, { chance: number; value: number }>>;

/** Rough size of an answer against one revealed card, from printed numbers only. */
export function answerValue(id: string, target: string, foe: Pick<View['foe'], 'powers'>) {
  const c = getCard(target);
  const sum = (op: string) =>
    c.effects.reduce(
      (n, e) => n + (e.op === op && 'amount' in e && typeof e.amount === 'number' ? e.amount : 0),
      0,
    );
  switch (id) {
    case 'stonewall':
      return c.type === 'attack' ? Math.min(6, Math.max(sum('damage'), 4)) : 0;
    case 'shatter':
      return sum('shield') * 0.92;
    case 'counterpoint':
      return c.cost === 1 ? sum('damage') + sum('shield') * 0.92 + sum('poison') * 2 : 0;
    case 'antidote':
      return (sum('poison') + (foe.powers.includes('spore_engine') && c.type === 'attack' ? 1 : 0)) * 2;
    default:
      return 0;
  }
}
/** The best target an answer would have among revealed cards, or undefined. */
export function bestAnswer(id: string, shown: string[], foe: Pick<View['foe'], 'powers'>) {
  let value = 0;
  for (const card of shown) {
    if (!card) continue;
    if (id === 'antidote' || accepts(id, card)) value = Math.max(value, answerValue(id, card, foe));
  }
  return value > 0 ? value : undefined;
}

/**
 * Selective hold. Compares a strong spend plan with plans that keep one
 * physical answer and the energy to pay for it, valued by `prior` for the
 * rival's deck (public in practice). Uses only the player's own view.
 */
export function selectiveHold(v: View, prior: Prior, foeDeck: string) {
  const list = candidates(v);
  const spend = best(list, (p) => planScore(v, p, 0));
  let choice = { plan: spend.plan, value: spend.value, held: '' };
  for (const id of ANSWERS) {
    if (!v.hand.includes(id)) continue;
    const cost = getCard(id).cost;
    const keeps = list.filter(
      (p) => remaining(v.hand, p)?.includes(id) && v.energy - budget(p, v.draws.length) >= cost,
    );
    if (!keeps.length) continue;
    const hold = best(keeps, (p) => planScore(v, p, 0));
    const p = prior[foeDeck]?.[id];
    const value = hold.value + (p ? p.chance * p.value : 0);
    if (value > choice.value) choice = { plan: hold.plan, value, held: id };
  }
  return choice;
}

/** The same draw rule as botPlan(): activate draws while the ordinary hand cannot use the energy. */
export function draws(s: Side, foe: Side) {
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
  return v;
}

export function planFor(
  arm: Arm,
  s: Side,
  foe: Side,
  prior: Prior,
  foeDeck: string,
): { c: Commit; held: string } {
  if (arm === 'flex') return { c: botPlan(s, foe, 'flex'), held: '' };
  const v = draws(s, foe);
  if (arm === 'spend') return { c: commit(v, spendFirst(v)), held: '' };
  if (arm === 'matched') return { c: commit(v, matchedFlex(v)), held: '' };
  const h = selectiveHold(v, prior, foeDeck);
  return { c: commit(v, h.plan), held: h.held };
}

// ---- Measuring one round -----------------------------------------------

export interface CardCount {
  available: number;
  heldEnough: number;
  legal: number;
  activated: number;
  meaningful: number;
}
export interface Tally {
  rounds: number;
  emptyHand: number;
  zeroEnergy: number;
  bothSpent: number;
  reserveLeft: number;
  noResponse: number;
  noTarget: number;
  legalPass: number;
  voluntary: number;
  forced: number;
  revised: number;
  drawResponse: number;
  heldPlanned: number;
  heldTargetFound: number;
  cards: Record<string, CardCount>;
}
export function tally(): Tally {
  return {
    rounds: 0,
    emptyHand: 0,
    zeroEnergy: 0,
    bothSpent: 0,
    reserveLeft: 0,
    noResponse: 0,
    noTarget: 0,
    legalPass: 0,
    voluntary: 0,
    forced: 0,
    revised: 0,
    drawResponse: 0,
    heldPlanned: 0,
    heldTargetFound: 0,
    cards: Object.fromEntries(
      RESPONSES.map((id) => [id, { available: 0, heldEnough: 0, legal: 0, activated: 0, meaningful: 0 }]),
    ),
  };
}
function anyTarget(c: Commit, foe: Commit, id: string) {
  const shown = revealTo(foe);
  for (let t = -1; t < shown.length; t++)
    if (canReact(c.v, c.l, c.plan, c.used, shown, { id, target: t })) return true;
  return false;
}

/** Played one round for both sides from the same rules as the practice. Mutates `s`. */
export function playRound(
  s: Pair<Side>,
  round: number,
  bonus: Pair<number>,
  arm: Arm,
  prior: Prior,
  foeDeck: string,
  t?: Tally,
) {
  begin(s, round, bonus);
  const energy = s[0].energy;
  const handAtDeal = [...s[0].hand];
  const mine = planFor(arm, s[0], s[1], prior, foeDeck);
  const rival = botPlan(s[1], s[0], 'flex');
  const c: Pair<Commit> = [mine.c, rival];
  for (const a of seats) automate(c[a], c[other(a)], true);
  const legalNow = RESPONSES.filter((id) => c[0].v.hand.includes(id) && anyTarget(c[0], c[1], id));
  const original = [...c[0].plan];
  for (const a of seats) revise(c[a], c[other(a)]);
  const me = c[0];
  if (t) {
    t.rounds++;
    // Draw-capable responses activated as draws during planning cannot answer later.
    t.drawResponse += me.v.draws.filter((id) => reactions[id]).length;
    const left = remaining(me.v.hand, [...me.plan, ...me.used.map((r) => r.id)]) ?? [];
    const spare = reserve(me.v, me.l, me.used);
    const initialReserve = me.v.energy - me.l.limit;
    if (!left.length) t.emptyHand++;
    if (!spare) t.zeroEnergy++;
    if (!left.length && !spare) t.bothSpent++;
    if (original.join() !== me.plan.join()) t.revised++;
    if (initialReserve > 0) {
      const couldSpend = left.some((id) => !drawCount(id) && legal(me.v, [...me.l.original, id]));
      if (couldSpend) t.voluntary++;
      else t.forced++;
    }
    if (spare > 0) {
      t.reserveLeft++;
      const affordable = left.filter((id) => reactions[id] && getCard(id).cost <= spare);
      if (!affordable.length) t.noResponse++;
      else if (affordable.some((id) => anyTarget(me, rival, id))) t.legalPass++;
      else t.noTarget++;
    }
    if (mine.held) {
      t.heldPlanned++;
      if (bestAnswer(mine.held, revealTo(rival), rival.v.self)) t.heldTargetFound++;
    }
    for (const id of RESPONSES) {
      const k = t.cards[id];
      if (!k || !(handAtDeal.includes(id) || me.v.hand.includes(id))) continue;
      k.available++;
      // Kept out of the final ordinary plan with enough reserve to pay for it (after any revision).
      if (remaining(me.v.hand, me.plan)?.includes(id) && reserve(me.v, me.l, []) >= getCard(id).cost)
        k.heldEnough++;
      if (legalNow.includes(id) || me.used.some((r) => r.id === id)) k.legal++;
    }
  }
  const before: Pair<Board> = [boardOf(s[0]), boardOf(s[1])];
  const turns: Pair<Turn> = [turn(c[0]), turn(c[1])];
  const result = settle(s, c, true);
  if (t)
    for (const r of me.used) {
      const k = t.cards[r.id];
      if (!k) continue;
      k.activated++;
      if (meaningful(r.id, r.target, before, turns, result)) k.meaningful++;
    }
  return { result, energy, commits: c, held: mine.held };
}
type Board = ReturnType<typeof boardOf>;
function boardOf(s: Side) {
  return { hp: s.hp, shield: s.shield, poison: s.poison, powers: [...s.powers], growth: s.growth };
}

/** Did a used response change anything at impact? Measured by resolving again without it. */
export function meaningful(
  id: string,
  target: number,
  before: Pair<Board>,
  turns: Pair<Turn>,
  result: ReturnType<typeof resolveRound>,
) {
  const without: Pair<Turn> = [
    { cards: turns[0].cards, replies: turns[0].replies.filter((r) => !(r.id === id && r.target === target)) },
    turns[1],
  ];
  const alt = resolveRound(before, without, false);
  // Information responses change no totals by themselves; count them as meaningful only if a
  // later answer targets the card they exposed (Arcane Note) or the plan was revised (Deep Breath).
  if (id === 'arcane_note') return turns[0].replies.some((r) => r.target === target && r.id !== id);
  if (id === 'deep_breath') return false;
  return (
    alt.after[0].hp !== result.after[0].hp ||
    alt.after[1].hp !== result.after[1].hp ||
    alt.after[0].shield !== result.after[0].shield ||
    alt.after[1].poison !== result.after[1].poison ||
    alt.after[0].poison !== result.after[0].poison
  );
}

// ---- Whole duels -------------------------------------------------------

export interface Game {
  mine: string;
  foe: string;
  seed: number;
  outcome: 'win' | 'draw' | 'loss';
  doubleKo: boolean;
  safetyStop: boolean;
  rounds: number;
  reached6: boolean;
  reached8: boolean;
}

export function duel(names: Pair<string>, seed: number, arm: Arm, prior: Prior, t?: Tally): Game {
  const s: Pair<Side> = [start(deck(names[0]), seed), start(deck(names[1]), seed ^ 0x9e3779b9)];
  let bonus: Pair<number> = [0, 0];
  let rounds = 0;
  let peak = 0;
  while (!finished(s) && rounds < 60) {
    rounds++;
    const { result, energy } = playRound(s, rounds, bonus, arm, prior, names[1], t);
    peak = Math.max(peak, energy);
    bonus = [result.sums[0].bonus, result.sums[1].bonus];
  }
  const [a, b] = [s[0].hp, s[1].hp];
  return {
    mine: names[0],
    foe: names[1],
    seed,
    outcome: a > 0 && !b ? 'win' : !a && b > 0 ? 'loss' : 'draw',
    doubleKo: !a && !b,
    safetyStop: !finished(s),
    rounds,
    reached6: peak >= 6,
    reached8: peak >= 8,
  };
}

/** The 16 ordered matchups × seeds, seat one first. */
export function fixtures(seeds: number[]): { names: Pair<string>; seed: number }[] {
  const out: { names: Pair<string>; seed: number }[] = [];
  for (const a of DECKS) for (const b of DECKS) for (const seed of seeds) out.push({ names: [a, b], seed });
  return out;
}

/**
 * Training prior from separate seeds: for each rival deck and answer, how often the
 * rival's revealed cards include a target, and the mean printed value of the best one.
 * Collected from flexible-pilot duels, looking only at what reveal shows.
 */
export function trainPrior(seeds: number[]): Prior {
  const counts: Record<string, Record<string, { rounds: number; hits: number; total: number }>> = {};
  for (const f of fixtures(seeds)) {
    const s: Pair<Side> = [start(deck(f.names[0]), f.seed), start(deck(f.names[1]), f.seed ^ 0x9e3779b9)];
    let bonus: Pair<number> = [0, 0];
    let round = 0;
    while (!finished(s) && round < 60) {
      round++;
      begin(s, round, bonus);
      const c: Pair<Commit> = [botPlan(s[0], s[1], 'flex'), botPlan(s[1], s[0], 'flex')];
      for (const a of seats) automate(c[a], c[other(a)], true);
      const shown = revealTo(c[1]);
      const deckRow = (counts[f.names[1]] ??= {});
      for (const id of ANSWERS) {
        const row = (deckRow[id] ??= { rounds: 0, hits: 0, total: 0 });
        row.rounds++;
        const value = bestAnswer(id, shown, c[1].v.self);
        if (value) {
          row.hits++;
          row.total += value;
        }
      }
      for (const a of seats) revise(c[a], c[other(a)]);
      const result = settle(s, c, false);
      bonus = [result.sums[0].bonus, result.sums[1].bonus];
    }
  }
  const prior: Prior = {};
  for (const [name, row] of Object.entries(counts)) {
    prior[name] = {};
    for (const [id, x] of Object.entries(row))
      prior[name][id] = { chance: x.rounds ? x.hits / x.rounds : 0, value: x.hits ? x.total / x.hits : 0 };
  }
  return prior;
}

export const MAX_HP = RULES.startingHealth;
