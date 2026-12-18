import { condition, getCard, legal } from './planning';
import { assertNever, RULES, type Amount } from '../../engine';
import { board, remaining, visible, type Board, type Lock, type Pair, type View } from '../lab/simultaneous';

export const reactions: Record<string, string> = {
  deep_breath: 'Inspect their original plan. Hidden cards may change.',
  arcane_note: 'Reveal and lock a hidden card.',
  counterpoint: 'Copy a locked 1-cost card. Copied draws arrive next round.',
  stonewall: 'Reduce a locked attack by 6 damage.',
  shatter: 'Cancel a locked card that grants shield.',
  antidote: 'Prevent new poison this round.',
};
export interface Reply {
  id: string;
  target: number;
}
export interface Turn {
  cards: string[];
  replies: Reply[];
  /** The opponent's frozen public reveal, read by conditional practice cards (Brief 004). */
  seen?: string[];
  /** Brief 005: how many draw cards the opponent actually activated (Ambush). */
  foeDraws?: number;
}
export const seats = [0, 1] as const;
export function other(a: 0 | 1) {
  return a === 0 ? 1 : 0;
}
export function reserve(v: View, l: Lock, replies: Reply[]) {
  return v.energy - l.limit - replies.reduce((n, r) => n + getCard(r.id).cost, 0);
}
export function accepts(id: string, target: string) {
  if (!target) return id === 'arcane_note';
  const c = getCard(target);
  return id === 'counterpoint'
    ? c.cost === 1
    : id === 'stonewall'
      ? c.type === 'attack'
      : id === 'shatter' && c.effects.some((e) => e.op === 'shield');
}
export function canReact(v: View, l: Lock, plan: string[], used: Reply[], shown: string[], r: Reply) {
  const { id, target } = r;
  if (
    !reactions[id] ||
    reserve(v, l, used) < getCard(id).cost ||
    !remaining(v.hand, [...plan, ...used.map((x) => x.id), id])
  )
    return false;
  if (id === 'deep_breath' || id === 'antidote')
    return target === -1 && !used.some((x) => x.id === id) && (id !== 'deep_breath' || shown.includes(''));
  const card = shown[target];
  return (
    card !== undefined &&
    accepts(id, card) &&
    !(id === 'shatter' && used.some((x) => x.id === id && x.target === target))
  );
}
// Use the same redacted targets and legality check as the targeting controls.
export function reactionBlock(c: Commit, plan: string[], shown: string[], id: string): string {
  if (!reactions[id]) return 'No reaction';
  if (reserve(c.v, c.l, c.used) < getCard(id).cost) return 'No reserve';
  if (!remaining(c.v.hand, [...plan, ...c.used.map((r) => r.id), id])) return 'Already played';
  for (let target = -1; target < shown.length; target++) {
    if (canReact(c.v, c.l, plan, c.used, shown, { id, target })) return '';
  }
  if (id === 'shatter')
    return shown.some((card) => accepts(id, card)) ? 'Already cancelled' : 'No locked shield';
  if (id === 'stonewall') return 'No locked attack';
  if (id === 'counterpoint') return 'No locked 1-cost';
  if (c.used.some((r) => r.id === id) && id !== 'arcane_note') return 'Already used';
  return 'No hidden cards';
}
export interface Commit {
  v: View;
  l: Lock;
  plan: string[];
  used: Reply[];
  /** The opponent's public reveal, frozen at reveal before any purchased information. */
  seen?: string[];
}
/** Freeze both public reveals at the moment of reveal (Brief 004). */
export function freeze(a: Commit, b: Commit) {
  a.seen = revealTo(b);
  b.seen = revealTo(a);
}
export function revealTo(c: Commit) {
  return visible(c.v, c.l);
}
export function valid(c: Commit, plan: string[]) {
  return legal(c.v, plan, c.l) && remaining(c.v.hand, [...plan, ...c.used.map((r) => r.id)]) !== null;
}
// Information is bought against the original snapshot, never against a revised plan.
export function respond(self: Commit, foe: Commit, r: Reply) {
  if (!canReact(self.v, self.l, self.plan, self.used, revealTo(foe), r)) return false;
  if (r.id === 'arcane_note') {
    const i = r.target - foe.v.draws.length;
    if (foe.plan.join() !== foe.l.original.join()) return false;
    foe.l.indices.push(i);
    foe.l.full = foe.l.indices.length === foe.l.original.length;
  }
  self.used.push({ ...r });
  return true;
}
export function turn(c: Commit): Turn {
  if (!valid(c, c.plan)) throw Error('Invalid revised plan');
  return { cards: [...c.v.draws, ...c.plan], replies: c.used, ...(c.seen ? { seen: [...c.seen] } : {}) };
}
export interface Totals {
  attack: number;
  shield: number;
  poison: number;
  heal: number;
  cleanse: number;
  growth: number;
  powers: string[];
  breaks: boolean;
  bonus: number;
  reduced: number;
}
export interface Cue {
  actor: 0 | 1;
  id: string;
  kind: 'react' | 'copy' | 'cancel' | 'play';
  target: string;
  totals: Totals;
  triggers: string[];
  /** A conditional card's bonus and the revealed opponent slots that caused it. */
  bonus?: { text: string; sources: number[] };
}
export function build(s: Board, t: Board, mine: Turn, theirs: Turn, actor: 0 | 1 = 0, events?: Cue[]) {
  const sum: Totals = {
    attack: 0,
    shield: s.shield,
    poison: t.poison,
    heal: 0,
    cleanse: 0,
    growth: 0,
    powers: [...s.powers],
    breaks: false,
    bonus: 0,
    reduced: 0,
  };
  const immune = theirs.replies.some((r) => r.id === 'antidote');
  let count = 0;
  function notify(id: string, kind: Cue['kind'], target = '', triggers: string[] = [], bonus?: Cue['bonus']) {
    if (events)
      events.push({
        actor,
        id,
        kind,
        target,
        totals: { ...sum, powers: [...sum.powers] },
        triggers,
        ...(bonus ? { bonus } : {}),
      });
  }
  function play(id: string, index: number) {
    if (index >= 0 && theirs.replies.some((r) => r.id === 'shatter' && r.target === index)) {
      notify(id, 'cancel');
      return;
    }
    const card = getCard(id);
    const amount = (x: Amount) => {
      if (typeof x === 'number') return x;
      const value = x.stat === 'shield' ? sum.shield : x.stat === 'poison' ? sum.poison : count;
      return Math.min(x.cap ?? Infinity, Math.floor((value + (x.plus ?? 0)) * (x.times ?? 1)));
    };
    count++;
    const triggers: string[] = [];
    let damage = 0;
    for (const e of card.effects) {
      switch (e.op) {
        case 'damage':
          damage += amount(e.amount);
          break;
        case 'shield':
          sum.shield += amount(e.amount);
          break;
        case 'poison':
          if (!immune) sum.poison += amount(e.amount);
          break;
        case 'heal':
          sum.heal += amount(e.amount);
          break;
        case 'cleanse':
          sum.cleanse += amount(e.amount);
          break;
        case 'break_shield':
          sum.breaks = true;
          break;
        case 'ramp':
          sum.growth += amount(e.amount);
          break;
        case 'draw':
          if (index < 0) sum.bonus += amount(e.amount);
          break;
        case 'conditional':
        case 'energy':
          break; // Flicker has already funded its sequence.
        default:
          assertNever(e);
      }
    }
    // Conditional practice cards add their bonus at their own place in the sequence.
    const extra = condition(id, mine.seen, mine.foeDraws);
    damage += extra.damage;
    sum.shield += extra.shield;
    for (const r of theirs.replies)
      if (r.id === 'stonewall' && r.target === index) {
        sum.reduced += Math.min(6, damage);
        damage = Math.max(0, damage - 6);
      }
    sum.attack += damage;
    for (const p of sum.powers) {
      if (p === 'resonance' && count % 3 === 0) {
        sum.attack += 2;
        triggers.push(p);
      }
      if (p === 'spore_engine' && card.type === 'attack' && !immune) {
        sum.poison++;
        triggers.push(p);
      }
    }
    if (card.type === 'power') sum.powers.push(id);
    const gained = extra.damage
      ? '+' + String(extra.damage) + ' damage'
      : extra.shield
        ? '+' + String(extra.shield) + ' shield'
        : '';
    notify(
      id,
      index < 0 ? 'copy' : 'play',
      '',
      triggers,
      gained ? { text: gained, sources: extra.sources } : undefined,
    );
  }
  for (const r of mine.replies) {
    const target = theirs.cards[r.target] ?? '';
    notify(r.id, 'react', target);
    if (r.id === 'counterpoint' && target) play(target, -1);
  }
  mine.cards.forEach(play);
  return sum;
}
export function resolveRound(
  before: Pair<Board>,
  turns: Pair<Turn>,
  animate = true,
  maxHp: number = RULES.startingHealth,
) {
  const cues: Cue[] = [];
  const sums: Pair<Totals> = [
    build(before[0], before[1], turns[0], turns[1], 0, animate ? cues : undefined),
    build(before[1], before[0], turns[1], turns[0], 1, animate ? cues : undefined),
  ];
  const after: Pair<Board> = [board(before[0]), board(before[1])];
  const healed: Pair<number> = [0, 0];
  const blocked: Pair<number> = [0, 0],
    tick: Pair<number> = [0, 0],
    hits: Pair<number> = [0, 0];
  for (const a of seats) {
    const me = after[a],
      own = sums[a],
      incoming = sums[other(a)];
    me.growth += own.growth;
    me.powers = own.powers;
    const shield = incoming.breaks ? 0 : own.shield;
    blocked[a] = Math.min(shield, incoming.attack);
    hits[a] = incoming.attack - blocked[a];
    me.shield = shield - blocked[a];
    me.poison = Math.max(0, incoming.poison - own.cleanse);
    tick[a] = me.poison;
    healed[a] = Math.min(maxHp - me.hp, own.heal);
    me.hp = Math.max(0, me.hp + healed[a] - hits[a] - tick[a]);
    me.poison = Math.max(0, me.poison - 1);
  }
  return { after, sums, blocked, hits, tick, cues, healed };
}
export type Result = ReturnType<typeof resolveRound>;
