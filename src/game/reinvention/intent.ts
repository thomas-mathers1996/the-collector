// Brief 005: Enemy Intent. The enemy commits an ordered stack first; the player sees all, one or
// none of it, plans once and clashes. Pure: no Phaser. Shared by the practice screen and the study.
import { getCard, budget, drawCount, legal } from './planning';
import {
  activate,
  finished,
  remaining,
  start,
  view,
  type Board,
  type Pair,
  type Side,
  type View,
} from '../lab/simultaneous';
import { begin, deck, energyFor } from './duel';
import { resolveRound, seats, type Result } from './whole';
import { resolveSequence, type SequenceResult, type Stack } from './sequence';

export type Info = 'hidden' | 'partial' | 'full';
export type Resolution = 'whole' | 'sequence';
export interface IntentSetup {
  info: Info;
  resolution: Resolution;
  /** Starting and maximum health for both sides. */
  maxHp: number;
}
export const INTENT: IntentSetup = { info: 'partial', resolution: 'sequence', maxHp: 80 };
export const INFOS: Info[] = ['hidden', 'partial', 'full'];
export const RESOLUTIONS: Resolution[] = ['whole', 'sequence'];

/**
 * What the player sees of a committed stack. Hidden: occupied card backs only. Partial: exactly
 * one card, the highest printed cost, earliest on a tie, activated draws included. Full: all of it.
 * '' marks a concealed slot.
 */
export function expose(stack: readonly string[], info: Info): string[] {
  if (info === 'full') return [...stack];
  if (info === 'hidden' || !stack.length) return stack.map(() => '');
  let top = 0;
  stack.forEach((id, i) => {
    if (getCard(id).cost > getCard(stack[top] ?? id).cost) top = i;
  });
  return stack.map((id, i) => (i === top ? id : ''));
}
/** Draw cards known to be in a shown intent, and whether a concealed slot could hide more. */
export function knownDraws(shown: readonly string[]) {
  const known = shown.filter((id) => id && drawCount(id)).length;
  // Draws sit at the front: a concealed slot before the first shown ordinary card might be one.
  const firstPlain = shown.findIndex((id) => id && !drawCount(id));
  const unsure = shown.some((id, i) => !id && (firstPlain < 0 || i < firstPlain));
  return { known, unsure };
}

/**
 * The planners' stand-in for cards they cannot see: a concealed slot is a Quick Jab. When even
 * the number of slots is unknown (the enemy planning before the player), it assumes one Jab
 * per two energy the opponent will have. An approximation, the same for both seats.
 */
export function guess(shown: readonly string[] | undefined, energy: number): string[] {
  if (shown) return shown.map((id) => id || 'quick_jab');
  return Array.from({ length: Math.max(1, Math.floor(energy / 2)) }, () => 'quick_jab');
}

/** Every legal plan: all subsets of ordinary hand cards in every distinct order, within energy. */
export const PLAN_CAP = 40000;
export const planStats = { searches: 0, capped: 0, plans: 0 };
export function orderedPlans(v: View, limit = PLAN_CAP): string[][] {
  const out: string[][] = [[]];
  const pool = v.hand.filter((id) => !drawCount(id));
  planStats.searches++;
  const walk = (plan: string[], left: string[]) => {
    const tried = new Set<string>();
    left.forEach((id, i) => {
      if (out.length >= limit || tried.has(id)) return;
      tried.add(id);
      const next = [...plan, id];
      if (budget(next, v.draws.length) > v.energy) return;
      out.push(next);
      walk(
        next,
        left.filter((_, j) => j !== i),
      );
    });
  };
  walk([], pool);
  planStats.plans += out.length;
  if (out.length >= limit) planStats.capped++;
  return out;
}

export interface Outcome {
  after: Pair<Board>;
  /** Sequence only: cards that never resolved. */
  skipped: Pair<string[]>;
}
/** Resolve a round under either rule, seat 0 and seat 1 in order. */
export function clash(before: Pair<Board>, stacks: Pair<Stack>, setup: IntentSetup, animate = true) {
  if (setup.resolution === 'sequence') {
    const r = resolveSequence(before, stacks, setup.maxHp);
    return { kind: 'sequence' as const, result: r, after: r.after, skipped: r.skipped };
  }
  const r = resolveRound(
    before,
    [
      { cards: stacks[0].cards, replies: [], seen: stacks[0].seen, foeDraws: stacks[0].foeDraws },
      { cards: stacks[1].cards, replies: [], seen: stacks[1].seen, foeDraws: stacks[1].foeDraws },
    ],
    animate,
    setup.maxHp,
  );
  return { kind: 'whole' as const, result: r, after: r.after, skipped: [[], []] as Pair<string[]> };
}
export type Clash = ReturnType<typeof clash>;
export type { Result, SequenceResult };

/**
 * Score a round's outcome from seat 0's side: winning, surviving, then health swing, poison,
 * new Powers and growth. One round ahead only.
 */
export function value(before: Pair<Board>, after: Pair<Board>, energy: number, length: number) {
  const [me, foe] = after;
  if (foe.hp <= 0 && me.hp > 0) return 1000 + me.hp;
  if (me.hp <= 0 && foe.hp > 0) return -1000 - foe.hp;
  if (me.hp <= 0) return -300;
  return (
    me.hp -
    before[0].hp -
    (foe.hp - before[1].hp) +
    1.5 * (foe.poison - me.poison) +
    (me.powers.includes('iron_memory') ? 0.5 * me.shield : 0.05 * me.shield) +
    6 * (me.powers.length - before[0].powers.length) +
    (me.growth - before[0].growth) * Math.max(0, 7 - energy) +
    0.01 * length
  );
}

/**
 * The study and practice planner (both seats). It tries every legal order of every legal set of
 * cards and resolves each against `foe`, its consistent guess of the opponent's stack, with the
 * real rule (Whole or Sequence). It never sees concealed cards. Ties keep the first plan found.
 */
export function plan(v: View, foe: Stack, mine: Omit<Stack, 'cards'>, setup: IntentSetup): string[] {
  const before: Pair<Board> = [v.self, v.foe];
  let best: string[] = [],
    top = -Infinity;
  for (const p of orderedPlans(v)) {
    const r = clash(before, [{ ...mine, cards: [...v.draws, ...p] }, foe], setup, false);
    const n = value(before, r.after, v.energy, p.length);
    if (n > top) {
      top = n;
      best = p;
    }
  }
  return best;
}

/** Activate draw cards the way the 004 bots do: while energy is left over after the rest of the hand. */
export function drawPolicy(s: Side, foe: Board) {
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

/** The enemy's committed stack: draws first, then its plan. Immutable once made. */
export interface Commitment {
  readonly v: View;
  readonly stack: readonly string[];
}
/** The enemy plans from its own cards and the public board only (no player hand, draws or plan). */
export function enemyCommit(s: Side, foe: Side, round: number, setup: IntentSetup): Commitment {
  const v = drawPolicy(s, foe);
  const p = plan(
    v,
    { cards: guess(undefined, energyFor(round, foe.growth)), seen: [], foeDraws: 0 },
    { seen: [], foeDraws: 0 },
    setup,
  );
  return Object.freeze({ v, stack: Object.freeze([...v.draws, ...p]) });
}
/** The player's stack, with what it saw (the frozen exposure) and the enemy's real draws. */
export function playerStack(v: View, p: string[], shown: string[], enemy: Commitment): Stack {
  return { cards: [...v.draws, ...p], seen: [...shown], foeDraws: enemy.v.draws.length };
}
/** The enemy's stack: it saw nothing of the player, so no revealed-card bonus; Ambush counts real draws. */
export function enemyStack(enemy: Commitment, player: View): Stack {
  return { cards: [...enemy.stack], seen: [], foeDraws: player.draws.length };
}
/** The player planner's view of the enemy stack: shown cards, Jabs for the rest. */
export function readIntent(shown: string[]): Stack {
  return { cards: guess(shown, 0), seen: [], foeDraws: 0 };
}

/** End of round: Powers that resolved stay in play, the rest goes to the discard (Keep one aside). */
export function cleanup(sides: Pair<Side>, after: Pair<Board>, keep: Pair<string | undefined>) {
  for (const a of seats) {
    const s = sides[a],
      next = after[a];
    const hand = remaining(s.hand, next.powers.slice(s.powers.length));
    if (!hand) throw Error('Missing Power');
    const retained = keep[a];
    const rest = retained ? remaining(hand, [retained]) : hand;
    if (!rest) throw Error('Missing retained card');
    s.discard.push(...rest, ...s.draws);
    Object.assign(s, board(next), { hand: retained ? [retained] : [], draws: [], extra: 0 });
  }
}
function board(b: Board): Board {
  return { hp: b.hp, shield: b.shield, poison: b.poison, powers: [...b.powers], growth: b.growth };
}

/**
 * A labelled teaching fixture for the practice screen (never used by the study): a set round,
 * health, player hand and energy, and the enemy's committed stack. Later rounds deal normally.
 */
export interface Fixture {
  names: Pair<string>;
  seed: number;
  round: number;
  hp: Pair<number>;
  hand: string[];
  energy: number;
  enemy: string[];
}
/** One practice duel under Enemy Intent. Seat 0 is the player, seat 1 the enemy. */
export class IntentDuel {
  private sides: Pair<Side>;
  private enemy!: Commitment;
  private ready = true;
  private eligible: string[] = [];
  round = 0;
  /** The last clash, for the result screen. */
  last?: { clash: Clash; stacks: Pair<string[]>; shown: string[] };
  constructor(
    readonly names: Pair<string>,
    readonly seed: number,
    readonly keepOne: boolean,
    readonly setup: IntentSetup,
  ) {
    this.sides = [start(deck(names[0]), seed), start(deck(names[1]), seed ^ 0x9e3779b9)];
    for (const s of this.sides) s.hp = setup.maxHp;
    this.next();
  }
  static fixture(f: Fixture, keepOne: boolean, setup: IntentSetup) {
    const d = new IntentDuel(f.names, f.seed, keepOne, setup);
    const [me, foe] = d.sides;
    d.round = f.round;
    me.hp = f.hp[0];
    foe.hp = f.hp[1];
    me.hand = [...f.hand];
    me.energy = f.energy;
    foe.hand = [...f.enemy];
    foe.energy = budget(f.enemy, 0);
    const v = view(foe, me);
    d.enemy = Object.freeze({ v, stack: Object.freeze([...f.enemy]) });
    return d;
  }
  next() {
    if (!this.ready || this.done) throw Error('Invalid round');
    this.ready = false;
    this.eligible = [];
    begin(this.sides, ++this.round, [0, 0], 'standard');
    // Before any player action: the enemy plans once and commits.
    this.enemy = enemyCommit(this.sides[1], this.sides[0], this.round, this.setup);
  }
  get done() {
    return finished(this.sides) || this.round >= 60;
  }
  get state() {
    return view(this.sides[0], this.sides[1]);
  }
  /** The enemy's intent as the player sees it ('' for a concealed slot). */
  get intent() {
    return expose(this.enemy.stack, this.setup.info);
  }
  get enemyEnergy() {
    return energyFor(this.round, this.sides[1].growth);
  }
  get carryOptions() {
    return this.keepOne ? [...new Set(this.eligible)] : [];
  }
  carry(id: string) {
    if (!this.ready || !this.carryOptions.includes(id)) throw Error('Invalid retained card');
    const side = this.sides[0];
    const index = side.discard.lastIndexOf(id);
    if (index < 0) throw Error('Missing retained card');
    side.discard.splice(index, 1);
    side.hand.push(id);
    this.eligible = [];
  }
  draw(id: string, p: string[]) {
    if (this.ready) return false;
    const copy = structuredClone(this.sides[0]);
    if (!activate(copy, id) || !legal(view(copy, this.sides[1]), p)) return false;
    this.sides[0] = copy;
    return true;
  }
  clash(p: string[]) {
    const v = this.state;
    if (this.ready || !legal(v, p)) throw Error('Invalid plan');
    const shown = this.intent;
    const before: Pair<Board> = [board(this.sides[0]), board(this.sides[1])];
    const stacks: Pair<Stack> = [playerStack(v, p, shown, this.enemy), enemyStack(this.enemy, v)];
    const result = clash(before, stacks, this.setup);
    this.eligible = remaining(v.hand, p) ?? [];
    const enemySpare = remaining(this.enemy.v.hand, this.enemy.stack.slice(this.enemy.v.draws.length)) ?? [];
    const enemyKeep = this.keepOne
      ? enemySpare.sort((a, b) => getCard(b).cost - getCard(a).cost)[0]
      : undefined;
    cleanup(this.sides, result.after, [undefined, enemyKeep]);
    this.last = { clash: result, stacks: [stacks[0].cards, stacks[1].cards], shown };
    this.ready = true;
    return { result, before, stacks };
  }
}
