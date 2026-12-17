import { getCard } from '../../content/cards';
import { shuffle, RULES, assertNever, type Amount } from '../../engine';

export type Options = {
  reaction: 'off' | 'move' | 'fixed';
  exposure: 'none' | 'light' | 'moderate' | 'heavy';
  ramp: 'slow' | 'normal' | 'fast';
};
export const standard: Options = { reaction: 'fixed', exposure: 'moderate', ramp: 'normal' };
export type Pair<T> = [T, T];
export interface Board {
  hp: number;
  shield: number;
  poison: number;
  powers: string[];
  growth: number;
}
export interface Side extends Board {
  pile: string[];
  discard: string[];
  rng: number;
  hand: string[];
  draws: string[];
  extra: number;
  energy: number;
}
export function board(s: Board): Board {
  return { hp: s.hp, shield: s.shield, poison: s.poison, powers: [...s.powers], growth: s.growth };
}
export function start(deck: readonly string[], seed: number): Side {
  const [pile, rng] = shuffle(deck, seed);
  return {
    hp: RULES.startingHealth,
    shield: 0,
    poison: 0,
    powers: [],
    growth: 0,
    pile,
    rng,
    discard: [],
    hand: [],
    draws: [],
    extra: 0,
    energy: 0,
  };
}
function take(s: Side, n: number) {
  let count = 0;
  while (count < n) {
    if (!s.pile.length) {
      if (!s.discard.length) break;
      [s.pile, s.rng] = shuffle(s.discard, s.rng);
      s.discard = [];
    }
    const id = s.pile.pop();
    if (!id) throw Error('Empty pile');
    s.hand.push(id);
    count++;
  }
  return count;
}
export function deal(s: Side, round: number, o: Options) {
  s.shield = s.powers.includes('iron_memory') ? Math.floor(s.shield / 2) : 0;
  s.energy = Math.min(
    8,
    3 + s.growth + Math.floor((round - 1) * (o.ramp === 'slow' ? 0.5 : o.ramp === 'fast' ? 2 : 1)),
  );
  take(s, 5);
}
export function drawCount(id: string) {
  const effect = getCard(id).effects.find((e) => e.op === 'draw');
  return typeof effect?.amount === 'number' ? effect.amount : 0;
}
export function activate(s: Side, id: string) {
  const i = s.hand.indexOf(id);
  const n = drawCount(id);
  if (i < 0 || !n || getCard(id).cost > s.energy || !(s.pile.length + s.discard.length)) return false;
  s.hand.splice(i, 1);
  s.energy -= getCard(id).cost;
  s.draws.push(id);
  s.extra += take(s, n);
  return true;
}
export interface View {
  self: Board;
  foe: Board;
  energy: number;
  hand: string[];
  draws: string[];
  extra: number;
  available: number;
}
export function view(s: Side, foe: Board): View {
  return {
    self: board(s),
    foe: board(foe),
    energy: s.energy,
    hand: [...s.hand],
    draws: [...s.draws],
    extra: s.extra,
    available: s.pile.length + s.discard.length,
  };
}
// Minimum starting energy, including the upfront cost of a refunding Flicker.
export function budget(plan: string[], prefix: number) {
  let peak = 0,
    spent = 0;
  for (const [i, id] of plan.entries()) {
    spent += getCard(id).cost;
    peak = Math.max(peak, spent);
    if (id === 'flicker' && i + prefix >= 2) spent--;
  }
  return peak;
}
export function remaining(hand: string[], plan: string[]) {
  const rest = [...hand];
  for (const id of plan) {
    const i = rest.indexOf(id);
    if (i < 0) return null;
    rest.splice(i, 1);
  }
  return rest;
}
export interface Lock {
  original: string[];
  indices: number[];
  cap: number;
  limit: number;
  mode: Options['reaction'];
  full: boolean;
}
export function reveal(v: View, plan: string[], o: Options, priority: number[] = []): Lock {
  if (!legal(v, plan)) throw Error('Illegal plan');
  const extra = { none: 0, light: Math.floor(v.extra / 2), moderate: Math.ceil(v.extra / 2), heavy: v.extra }[
    o.exposure
  ];
  const rank = (i: number) => (priority.includes(i) ? priority.indexOf(i) : priority.length + i);
  const cost = (i: number) => getCard(plan[i] as string).cost;
  const indices = plan
    .map((_, i) => i)
    .sort((a, b) => cost(b) - cost(a) || rank(a) - rank(b))
    .slice(0, 1 + extra);
  return {
    original: [...plan],
    indices,
    cap: indices.length ? cost(indices[0] as number) : 0,
    limit: budget(plan, v.draws.length),
    mode: o.reaction,
    full: plan.length <= 1 + extra,
  };
}
export function visible(v: View, l: Lock) {
  return [...v.draws, ...l.original.map((id, i) => (l.indices.includes(i) ? id : ''))];
}
export function legal(v: View, plan: string[], l?: Lock) {
  if (
    plan.some((id) => !id || drawCount(id)) ||
    !remaining(v.hand, plan) ||
    budget(plan, v.draws.length) > (l?.limit ?? v.energy)
  )
    return false;
  if (!l) return true;
  if (l.mode === 'off' || (l.full && l.mode === 'fixed')) return plan.join() === l.original.join();
  if (plan.some((id) => getCard(id).cost > l.cap) || (l.full && plan.length !== l.original.length))
    return false;
  if (l.mode === 'fixed') return l.indices.every((i) => plan[i] === l.original[i]);
  return (
    remaining(
      plan,
      l.indices.map((i) => l.original[i] as string),
    ) !== null
  );
}
export interface Frame {
  cards: Pair<string>;
  sides: Pair<Board>;
  tick: boolean;
  notes: string[];
}
export function finished(pair: Pair<Board>) {
  return pair[0].hp <= 0 || pair[1].hp <= 0;
}
function hit(s: Board, n: number) {
  s.hp = Math.max(0, s.hp - Math.max(0, n - s.shield));
  s.shield = Math.max(0, s.shield - n);
}
// Compute each stage for both seats before advancing either seat to the next stage.
export function resolve(initial: Pair<Board>, plans: Pair<string[]>, frames?: Frame[]): Pair<Board> {
  const pair: Pair<Board> = [board(initial[0]), board(initial[1])];
  const seats = [0, 1] as const;
  for (let i = 0; i < Math.max(plans[0].length, plans[1].length); i++) {
    const cards: Pair<string> = [plans[0][i] ?? '', plans[1][i] ?? ''];
    const damage: Pair<number> = [0, 0];
    const notes: string[] = [];
    for (const phase of ['defend', 'status', 'cleanse', 'attack'] as const) {
      for (const a of seats) {
        const id = cards[a];
        if (!id) continue;
        const s = pair[a],
          t = pair[a === 0 ? 1 : 0];
        const amount = (x: Amount) => {
          if (typeof x === 'number') return x;
          const who = x.of === 'self' ? s : t;
          const value = x.stat === 'shield' ? who.shield : x.stat === 'poison' ? who.poison : i + 1;
          return Math.min(x.cap ?? Infinity, Math.floor((value + (x.plus ?? 0)) * (x.times ?? 1)));
        };
        for (const e of getCard(id).effects) {
          switch (e.op) {
            case 'shield':
              if (phase === 'defend') s.shield += amount(e.amount);
              break;
            case 'heal':
              if (phase === 'defend') s.hp = Math.min(RULES.startingHealth, s.hp + amount(e.amount));
              break;
            case 'ramp':
              if (phase === 'defend') s.growth += amount(e.amount);
              break;
            case 'break_shield':
              if (phase === 'status') t.shield = 0;
              break;
            case 'poison':
              if (phase === 'status') t.poison += amount(e.amount);
              break;
            case 'cleanse':
              if (phase === 'cleanse') s.poison = Math.max(0, s.poison - amount(e.amount));
              break;
            case 'damage':
              if (phase === 'attack') damage[a] += amount(e.amount);
              break;
            // Draw and Flicker's conditional refund are accounted for in planning.
            case 'draw':
            case 'energy':
            case 'conditional':
              break;
            default:
              assertNever(e);
          }
        }
      }
    }
    for (const a of seats) {
      const id = cards[a];
      if (!id) continue;
      const s = pair[a],
        t = pair[a === 0 ? 1 : 0];
      for (const power of s.powers) {
        if (power === 'spore_engine' && getCard(id).type === 'attack') {
          t.poison++;
          notes.push((a ? 'Rival' : 'You') + ' · Spore +1 poison');
        }
        if (power === 'resonance' && (i + 1) % 3 === 0) {
          damage[a] += 2;
          notes.push((a ? 'Rival' : 'You') + ' · Resonance +2 damage');
        }
      }
      if (getCard(id).type === 'power') s.powers.push(id);
    }
    if (frames) {
      for (const a of seats) {
        const blocked = Math.min(pair[a].shield, damage[a === 0 ? 1 : 0]);
        if (blocked) notes.push((a ? 'Rival blocked ' : 'You blocked ') + String(blocked) + ' damage');
      }
    }
    hit(pair[0], damage[1]);
    hit(pair[1], damage[0]);
    frames?.push({ cards, sides: [board(pair[0]), board(pair[1])], tick: false, notes });
    if (finished(pair)) return pair;
  }
  if (pair.some((s) => s.poison)) {
    for (const s of pair) {
      s.hp = Math.max(0, s.hp - s.poison);
      s.poison = Math.max(0, s.poison - 1);
    }
    frames?.push({ cards: ['', ''], sides: pair, tick: true, notes: [] });
  }
  return pair;
}
export function settle(sides: Pair<Side>, locks: Pair<Lock>, plans: Pair<string[]>, frames?: Frame[]) {
  for (const a of [0, 1] as const) {
    if (!legal(view(sides[a], sides[a === 0 ? 1 : 0]), plans[a], locks[a])) throw Error('Illegal reaction');
  }
  const result = resolve(
    sides,
    [
      [...sides[0].draws, ...plans[0]],
      [...sides[1].draws, ...plans[1]],
    ],
    frames,
  );
  for (const a of [0, 1] as const) {
    const s = sides[a],
      b = result[a];
    const hand = [...s.hand];
    for (const id of b.powers.slice(s.powers.length)) hand.splice(hand.indexOf(id), 1);
    s.discard.push(...hand, ...s.draws);
    Object.assign(s, b, { hand: [], draws: [], extra: 0 });
  }
}
