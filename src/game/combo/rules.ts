// Brief 006: the Combo Playground's rules. Pure, seeded and Phaser-free: the screen, the tests and
// the study all drive the same functions and read the same events.
//
// Turn order each round: the rival draws five and commits an ordered plan (shown in full), the
// player plays cards one at a time and ends the turn, then the rival plays its surviving plan.
// Resolution uses an explicit task stack (depth first, no recursion): each hit or gain finishes
// its own consequences before the next one starts. See resolveAction.
import {
  card,
  rivalDef,
  STARTERS,
  type Amount,
  type ComboCard,
  type Kind,
  type Op,
  type PlanTerm,
  type StartEffect,
  type TriggerOn,
} from './cards';

export type Seat = 0 | 1;
export type EnergyMode = 'fixed' | 'ramp';

export interface Card {
  uid: number;
  id: string;
  /** A Mirror Ink copy: vanishes when played or when it leaves the hand. */
  temp?: true;
  /** An active Power silenced by Jam until the end of its owner's turn number N (brief 007). */
  silencedUntil?: number;
}
export interface Side {
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  poison: number;
  energy: number;
  hand: Card[];
  /** The top of the pile is the end of the array. */
  draw: Card[];
  discard: Card[];
  /** Active Powers, in activation order. */
  powers: Card[];
  /** This side's own shuffle stream. */
  rng: number;
  /** Brief 007. Charge persists until spent or drained. */
  charge: number;
  /** Persists: +1 per stack to each printed Attack hit. */
  strength: number;
  /** -1 per stack to each printed Attack hit, through the end of turn number `weakUntil`. */
  weakness: number;
  weakUntil: number;
  /** Turns this side has started (silence and Weakness count in these). */
  turns: number;
}
/** Counters and pending modifiers for the side whose turn it is. Reset each turn. */
export interface TurnState {
  seat: Seat;
  plays: number;
  /** Unblocked (health-damaging) hits dealt this turn, per side. */
  hits: [number, number];
  echo: number;
  overcharge: number;
  lastAttack: string | undefined;
}
export interface Game {
  seed: number;
  round: number;
  mode: EnergyMode;
  rival: string;
  sides: [Side, Side];
  turn: TurnState;
  /** The rival's committed plan for this round, in order. */
  plan: Card[];
  /** Brief 007: the enemy Power each targeted plan card will hit (plan card uid to Power uid). */
  planTargets: Record<number, number>;
  /** How many plan cards have been dealt with (played or skipped) this rival turn. */
  planDone: number;
  over: false | { winner: Seat | 'draw'; reason: 'ko' | 'timeout' };
  nextUid: number;
  nextEvent: number;
  /** A label for preloaded teaching setups; undefined in real matches. */
  demo: string | undefined;
}

export type EventKind =
  | 'round'
  | 'turn_start'
  | 'shield_expire'
  | 'plan'
  | 'draw'
  | 'draw_empty'
  | 'reshuffle'
  | 'play'
  | 'pay'
  | 'power_enter'
  | 'repeat'
  | 'trigger'
  | 'hit'
  | 'shield_gain'
  | 'shield_spend'
  | 'break_shield'
  | 'poison'
  | 'poison_remove'
  | 'poison_tick'
  | 'heal'
  | 'cleanse'
  | 'energy'
  | 'lose_hp'
  | 'echo_charge'
  | 'overcharge_charge'
  | 'copy'
  | 'discard'
  | 'vanish'
  | 'skip'
  | 'charge'
  | 'charge_spend'
  | 'charge_drain'
  | 'strength'
  | 'weakness'
  | 'weakness_end'
  | 'silence'
  | 'restore'
  | 'sabotage'
  | 'wires'
  | 'exhaust'
  | 'fizzle'
  | 'turn_end'
  | 'ko'
  | 'timeout';

export interface Snapshot {
  hp: [number, number];
  shield: [number, number];
  poison: [number, number];
  energy: [number, number];
  charge: [number, number];
  strength: [number, number];
  weakness: [number, number];
}
/**
 * One thing that happened. `actor` caused it, `target` is the side it changed (owner and target
 * stay distinct for later ally triggers). `source` is the card instance responsible, `parent` the
 * event that caused it (a play, a hit, a gain). `after` is both sides' numbers right after it.
 */
export interface GameEvent {
  id: number;
  kind: EventKind;
  actor: Seat;
  target: Seat;
  source: { uid: number; id: string } | undefined;
  parent: number | undefined;
  /** The card a play, draw, discard or copy is about. */
  card?: Card;
  amount?: number;
  blocked?: number;
  /** discard: 'chosen' (deliberate) or 'cleanup'; skip: why. */
  reason?: string;
  after: Snapshot;
}

export interface Config {
  seed: number;
  deck: readonly string[];
  rival: string;
  mode: EnergyMode;
  maxHp?: number;
}
export const MAX_HP = 80;
export const HAND = 5;
/** Rounds before a match is called a timeout (not a draw). */
export const ROUND_CAP = 40;
/** The pathological-execution guard. Far above any finite combo the cards can build. */
export const STEP_LIMIT = 1_000_000;
const REPEAT_CHECK_AFTER = 20_000;

export function allocation(mode: EnergyMode, round: number) {
  return mode === 'fixed' ? 3 : Math.min(8, 2 + round);
}

// ---- Seeded randomness (mulberry32, state kept as a plain number) ---------------------------
function next(side: Side) {
  side.rng = (side.rng + 0x6d2b79f5) | 0;
  let t = side.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(side: Side, cards: Card[]) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(next(side) * (i + 1));
    [cards[i], cards[j]] = [cards[j] as Card, cards[i] as Card];
  }
}

// ---- Setup ------------------------------------------------------------------------------------
function side(name: string, hp: number, rng: number): Side {
  return {
    name,
    hp,
    maxHp: hp,
    shield: 0,
    poison: 0,
    energy: 0,
    hand: [],
    draw: [],
    discard: [],
    powers: [],
    rng,
    charge: 0,
    strength: 0,
    weakness: 0,
    weakUntil: 0,
    turns: 0,
  };
}
function cards(g: Game, ids: readonly string[]) {
  return ids.map((id) => ({ uid: g.nextUid++, id }));
}

/** A new match: both decks shuffled from the seed, round 1 dealt and the rival's plan committed. */
export function newGame(config: Config): { game: Game; events: GameEvent[] } {
  const hp = config.maxHp ?? MAX_HP;
  const rival = rivalDef(config.rival);
  if (!rival) throw new Error(`Unknown rival "${config.rival}".`);
  const g: Game = {
    seed: config.seed,
    round: 0,
    mode: config.mode,
    rival: config.rival,
    sides: [side('You', hp, config.seed * 7919 + 1), side(config.rival, hp, config.seed * 104729 + 2)],
    turn: freshTurn(0),
    plan: [],
    planTargets: {},
    planDone: 0,
    over: false,
    nextUid: 1,
    nextEvent: 1,
    demo: undefined,
  };
  const r = new Run(g);
  for (const s of [0, 1] as const) {
    g.sides[s].draw = cards(g, s === 0 ? config.deck : rival.cards);
    shuffle(g.sides[s], g.sides[s].draw);
  }
  startRound(r);
  return { game: g, events: r.events };
}
function freshTurn(seat: Seat): TurnState {
  return { seat, plays: 0, hits: [0, 0], echo: 0, overcharge: 0, lastAttack: undefined };
}

// ---- Event recording and the task stack ----------------------------------------------------
interface Ctx {
  actor: Seat;
  source: Card | undefined;
  parent: number | undefined;
  /** The card being played (for printed ops): its kind decides attack hits. */
  kind?: Kind;
  /** Attack hit multiplier fixed when the Attack was played (Overcharge). */
  mult?: number;
  /** Rummage's chosen card. */
  chosen?: number;
}
type Task =
  | { t: 'op'; op: Op; ctx: Ctx }
  | { t: 'hit'; amount: number; printed: boolean; ctx: Ctx }
  | { t: 'shield'; amount: number; ctx: Ctx }
  | { t: 'poison'; amount: number; ctx: Ctx }
  | { t: 'draw'; ctx: Ctx }
  | { t: 'repeat'; ctx: Ctx; ops: Op[] }
  | { t: 'enter'; ctx: Ctx; card: Card }
  | { t: 'after_play'; ctx: Ctx; card: Card; kind: Kind }
  | { t: 'finish'; ctx: Ctx; card: Card }
  /** A Power's start-of-turn effect (Generator, Dynamo, Auto Turret). */
  | { t: 'start'; ctx: Ctx; effect: StartEffect };

export class LoopError extends Error {
  constructor(
    message: string,
    readonly steps: number,
  ) {
    super(message);
  }
}

class Run {
  readonly events: GameEvent[] = [];
  private stack: Task[] = [];
  steps = 0;
  private seen = new Set<string>();
  constructor(readonly g: Game) {}
  emit(e: Omit<GameEvent, 'id' | 'after'>): GameEvent {
    const [a, b] = this.g.sides;
    const ev: GameEvent = {
      ...e,
      id: this.g.nextEvent++,
      after: {
        hp: [a.hp, b.hp],
        shield: [a.shield, b.shield],
        poison: [a.poison, b.poison],
        energy: [a.energy, b.energy],
        charge: [a.charge, b.charge],
        strength: [a.strength, b.strength],
        weakness: [a.weakness, b.weakness],
      },
    };
    this.events.push(ev);
    return ev;
  }
  /** Push tasks so they run in the given order, before anything already waiting. */
  push(tasks: Task[]) {
    for (let i = tasks.length - 1; i >= 0; i--) this.stack.push(tasks[i] as Task);
  }
  drain() {
    while (this.stack.length && !this.g.over) {
      this.steps++;
      if (this.steps > STEP_LIMIT)
        throw new LoopError(`Stopped after ${STEP_LIMIT} automatic steps.`, this.steps);
      if (this.steps > REPEAT_CHECK_AFTER && this.steps % 64 === 0) {
        // Event ids (parent) always grow, so they are left out of the comparison.
        const key = JSON.stringify([this.g.sides, this.g.turn, this.stack], (k, v: unknown) =>
          k === 'parent' ? undefined : v,
        );
        if (this.seen.has(key))
          throw new LoopError('The same automatic state came back: a trigger loop.', this.steps);
        this.seen.add(key);
      }
      run(this, this.stack.pop() as Task);
    }
    if (this.g.over) this.stack = [];
  }
}

const foe = (s: Seat): Seat => (s === 0 ? 1 : 0);
/** Active Powers that are not silenced: only these have continuous, triggered or start effects. */
export function live(s: Side): Card[] {
  return s.powers.filter((p) => p.silencedUntil === undefined);
}
export function thorns(s: Side): number {
  return live(s).reduce((t, p) => t + (card(p.id).thorns ?? 0), 0);
}
/** Shuffle cards into a pile at seeded random places, with the pile owner's own stream. */
function insertRandom(s: Side, cards: Card[]) {
  for (const c of cards) s.draw.splice(Math.floor(next(s) * (s.draw.length + 1)), 0, c);
}
const src = (c: Card | undefined) => (c ? { uid: c.uid, id: c.id } : undefined);

function amount(g: Game, a: Amount, actor: Seat): number {
  if (typeof a === 'number') return a;
  const who = g.sides[a.of === 'self' ? actor : foe(actor)];
  const base = a.stat === 'hand' ? who.hand.length : a.stat === 'shield' ? who.shield : who.poison;
  const v = Math.floor(base * (a.times ?? 1));
  return a.cap === undefined ? v : Math.min(a.cap, v);
}

/** Every active Power of `seat` that reacts to `on`, in activation order, as trigger tasks. */
function triggers(
  r: Run,
  seat: Seat,
  on: TriggerOn,
  cause: GameEvent,
  info: { amount: number; count?: number; kind?: Kind },
  except?: number,
) {
  const out: Task[] = [];
  for (const p of live(r.g.sides[seat])) {
    if (p.uid === except) continue;
    for (const t of card(p.id).triggers ?? []) {
      if (t.on !== on) continue;
      const ops = t.ops({
        amount: info.amount,
        count: info.count ?? 0,
        ...(info.kind ? { kind: info.kind } : {}),
      });
      if (!ops.length) continue;
      const ev = r.emit({
        kind: 'trigger',
        actor: seat,
        target: seat,
        source: src(p),
        parent: cause.id,
        amount: info.amount,
      });
      const ctx: Ctx = { actor: seat, source: p, parent: ev.id };
      out.push(...ops.map((op): Task => ({ t: 'op', op, ctx })));
    }
  }
  r.push(out);
}

function ko(r: Run) {
  const [a, b] = r.g.sides;
  if (a.hp > 0 && b.hp > 0) return;
  const winner: Seat | 'draw' = a.hp <= 0 && b.hp <= 0 ? 'draw' : a.hp <= 0 ? 1 : 0;
  r.g.over = { winner, reason: 'ko' };
  r.emit({
    kind: 'ko',
    actor: winner === 'draw' ? 0 : winner,
    target: winner === 1 ? 0 : 1,
    source: undefined,
    parent: undefined,
  });
}

function run(r: Run, task: Task) {
  const g = r.g;
  const { ctx } = task;
  const me = g.sides[ctx.actor];
  const them = foe(ctx.actor);
  const base = { actor: ctx.actor, source: src(ctx.source), parent: ctx.parent };
  switch (task.t) {
    case 'op': {
      op(r, task.op, ctx);
      return;
    }
    case 'hit': {
      const target = g.sides[them];
      let dmg = task.amount;
      if (task.printed) {
        // Additive bonuses first (Aftershock, Strength), then Weakness (never below 0), then the
        // multiplier (Overcharge). Triggered and Power damage is never modified.
        for (const p of live(me)) dmg += card(p.id).hitBonus ?? 0;
        dmg += me.strength;
        dmg = Math.max(0, dmg - me.weakness);
        dmg *= ctx.mult ?? 1;
      }
      if (dmg <= 0) return;
      const blocked = Math.min(target.shield, dmg);
      target.shield -= blocked;
      target.hp -= dmg - blocked;
      const ev = r.emit({ ...base, kind: 'hit', target: them, amount: dmg, blocked });
      ko(r);
      if (g.over || dmg === blocked) return;
      const count = ++g.turn.hits[ctx.actor];
      triggers(r, ctx.actor, 'unblocked_hit', ev, { amount: dmg - blocked, count });
      // Thorns answer each printed Attack hit that cost health, before the next hit, never other
      // Thorns or Power damage. Pushed last, so it resolves first.
      const spikes = task.printed ? thorns(target) : 0;
      if (spikes > 0) {
        const barb = live(target).find((p) => card(p.id).thorns) as Card;
        const tev = r.emit({
          kind: 'trigger',
          actor: them,
          target: them,
          source: src(barb),
          parent: ev.id,
          amount: spikes,
        });
        r.push([
          { t: 'hit', amount: spikes, printed: false, ctx: { actor: them, source: barb, parent: tev.id } },
        ]);
      }
      return;
    }
    case 'shield': {
      let gain = task.amount;
      for (const p of live(me)) gain *= card(p.id).shieldTimes ?? 1;
      if (gain <= 0) return;
      me.shield += gain;
      const ev = r.emit({ ...base, kind: 'shield_gain', target: ctx.actor, amount: gain });
      triggers(r, ctx.actor, 'shield_gain', ev, { amount: gain });
      return;
    }
    case 'poison': {
      if (task.amount <= 0) return;
      g.sides[them].poison += task.amount;
      const ev = r.emit({ ...base, kind: 'poison', target: them, amount: task.amount });
      triggers(r, ctx.actor, 'poison_applied', ev, { amount: task.amount });
      return;
    }
    case 'draw':
      drawOne(r, ctx.actor, ctx);
      return;
    case 'repeat':
      r.emit({ ...base, kind: 'repeat', target: them });
      r.push(task.ops.map((o): Task => ({ t: 'op', op: o, ctx })));
      return;
    case 'enter': {
      me.powers.push(task.card);
      const ev = r.emit({ ...base, kind: 'power_enter', target: ctx.actor, card: task.card });
      // Only an actual play makes Wires; start triggers and restored Powers never do.
      if (card(task.card.id).onEnter === 'wires') {
        const wires: Card[] = [0, 1].map(() => ({ uid: g.nextUid++, id: 'loose_wire' }));
        insertRandom(g.sides[them], wires);
        r.emit({ ...base, kind: 'wires', target: them, amount: wires.length, parent: ev.id });
      }
      return;
    }
    case 'start': {
      const e = task.effect;
      // Each start effect announces itself as its Power's trigger.
      const tev = r.emit({ ...base, kind: 'trigger', target: ctx.actor, amount: e.amount });
      const at = { ...base, parent: tev.id };
      if (e.kind === 'energy') {
        me.energy += e.amount;
        r.emit({ ...at, kind: 'energy', target: ctx.actor, amount: e.amount });
      } else if (e.kind === 'charge') {
        let gain = e.amount;
        for (const p of live(me)) gain *= card(p.id).chargeTimes ?? 1;
        me.charge += gain;
        r.emit({ ...at, kind: 'charge', target: ctx.actor, amount: gain });
      } else r.push([{ t: 'hit', amount: me.charge, printed: false, ctx: { ...ctx, parent: tev.id } }]);
      return;
    }
    case 'after_play': {
      const ev = r.events.find((e) => e.kind === 'play' && e.id === ctx.parent);
      if (ev)
        triggers(
          r,
          ctx.actor,
          'after_play',
          ev,
          { amount: 1, count: g.turn.plays, kind: task.kind },
          task.card.uid,
        );
      return;
    }
    case 'finish': {
      const c = task.card;
      if (card(c.id).kind === 'power') return;
      if (card(c.id).exhaust) r.emit({ ...base, kind: 'exhaust', target: ctx.actor, card: c });
      else if (c.temp) r.emit({ ...base, kind: 'vanish', target: ctx.actor, card: c, reason: 'played' });
      else me.discard.push(c);
      return;
    }
    default:
      return task satisfies never;
  }
}

function op(r: Run, o: Op, ctx: Ctx) {
  const g = r.g;
  const me = g.sides[ctx.actor];
  const them = foe(ctx.actor);
  const base = { actor: ctx.actor, source: src(ctx.source), parent: ctx.parent };
  const times = 'times' in o ? (o.times ?? 1) : 1;
  const printed = ctx.kind === 'attack';
  switch (o.op) {
    case 'hit':
      // Each repeat reads its amount as it resolves.
      if (times > 1) {
        r.push(Array.from({ length: times }, (): Task => ({ t: 'op', op: { ...o, times: 1 }, ctx })));
        return;
      }
      {
        r.push([{ t: 'hit', amount: amount(g, o.amount, ctx.actor), printed, ctx }]);
        return;
      }
    case 'shield':
      if (times > 1) {
        r.push(Array.from({ length: times }, (): Task => ({ t: 'op', op: { ...o, times: 1 }, ctx })));
        return;
      }
      {
        r.push([{ t: 'shield', amount: amount(g, o.amount, ctx.actor), ctx }]);
        return;
      }
    case 'poison':
      if (times > 1) {
        r.push(Array.from({ length: times }, (): Task => ({ t: 'op', op: { ...o, times: 1 }, ctx })));
        return;
      }
      {
        r.push([{ t: 'poison', amount: amount(g, o.amount, ctx.actor), ctx }]);
        return;
      }
    case 'heal': {
      const healed = Math.min(o.amount, me.maxHp - me.hp);
      me.hp += healed;
      const ev = r.emit({ ...base, kind: 'heal', target: ctx.actor, amount: healed });
      if (healed > 0) triggers(r, ctx.actor, 'healed', ev, { amount: healed });
      return;
    }
    case 'cleanse': {
      const removed = Math.min(o.amount, me.poison);
      me.poison -= removed;
      r.emit({ ...base, kind: 'cleanse', target: ctx.actor, amount: removed });
      return;
    }
    case 'draw': {
      r.push(Array.from({ length: o.amount }, (): Task => ({ t: 'draw', ctx })));
      return;
    }
    case 'energy':
      me.energy += o.amount;
      r.emit({ ...base, kind: 'energy', target: ctx.actor, amount: o.amount });
      return;
    case 'lose_hp': {
      me.hp -= o.amount;
      const ev = r.emit({ ...base, kind: 'lose_hp', target: ctx.actor, amount: o.amount });
      ko(r);
      if (!g.over) triggers(r, ctx.actor, 'hp_cost', ev, { amount: o.amount });
      return;
    }
    case 'break_shield': {
      const had = g.sides[them].shield;
      g.sides[them].shield = 0;
      r.emit({ ...base, kind: 'break_shield', target: them, amount: had });
      return;
    }
    case 'spend_shield_hit': {
      const spent = me.shield;
      me.shield = 0;
      r.emit({ ...base, kind: 'shield_spend', target: ctx.actor, amount: spent });
      r.push([{ t: 'hit', amount: spent, printed, ctx }]);
      return;
    }
    case 'remove_foe_poison': {
      const removed = g.sides[them].poison;
      g.sides[them].poison = 0;
      r.emit({ ...base, kind: 'poison_remove', target: them, amount: removed });
      return;
    }
    case 'echo':
      g.turn.echo++;
      r.emit({ ...base, kind: 'echo_charge', target: ctx.actor, amount: g.turn.echo });
      return;
    case 'overcharge':
      g.turn.overcharge++;
      r.emit({ ...base, kind: 'overcharge_charge', target: ctx.actor, amount: g.turn.overcharge });
      return;
    case 'mirror': {
      const last = g.turn.lastAttack;
      if (!last) return;
      const copy: Card = { uid: g.nextUid++, id: last, temp: true };
      me.hand.push(copy);
      r.emit({ ...base, kind: 'copy', target: ctx.actor, card: copy });
      return;
    }
    case 'discard_chosen': {
      const i = me.hand.findIndex((c) => c.uid === ctx.chosen);
      if (i < 0) return;
      const [c] = me.hand.splice(i, 1) as [Card];
      if (!c.temp) me.discard.push(c);
      const ev = r.emit({ ...base, kind: 'discard', target: ctx.actor, card: c, reason: 'chosen' });
      if (c.temp)
        r.emit({ ...base, kind: 'vanish', target: ctx.actor, card: c, reason: 'discarded', parent: ev.id });
      triggers(r, ctx.actor, 'deliberate_discard', ev, { amount: 1 });
      return;
    }
    case 'discharge': {
      const spent = me.charge;
      me.charge = 0;
      r.emit({ ...base, kind: 'charge_spend', target: ctx.actor, amount: spent });
      r.push([{ t: 'hit', amount: spent * 2, printed, ctx }]);
      return;
    }
    case 'drain_charge': {
      const removed = Math.min(o.amount, g.sides[them].charge);
      g.sides[them].charge -= removed;
      r.emit({ ...base, kind: 'charge_drain', target: them, amount: removed });
      return;
    }
    case 'strength':
      me.strength += o.amount;
      r.emit({ ...base, kind: 'strength', target: ctx.actor, amount: o.amount });
      return;
    case 'weaken': {
      const t = g.sides[them];
      t.weakness += o.amount;
      // Through the end of the affected side's next turn; new stacks share one expiry.
      t.weakUntil = t.turns + 1;
      r.emit({ ...base, kind: 'weakness', target: them, amount: o.amount });
      return;
    }
    case 'jam':
    case 'sabotage': {
      const t = g.sides[them];
      const p = t.powers.find((x) => x.uid === ctx.chosen);
      if (!p || (o.op === 'jam' && p.silencedUntil !== undefined)) {
        r.emit({ ...base, kind: 'fizzle', target: them });
        return;
      }
      if (o.op === 'jam') {
        p.silencedUntil = t.turns + 1;
        r.emit({ ...base, kind: 'silence', target: them, card: p });
      } else {
        t.powers = t.powers.filter((x) => x !== p);
        const back: Card = { uid: p.uid, id: p.id };
        insertRandom(t, [back]);
        r.emit({ ...base, kind: 'sabotage', target: them, card: back });
      }
      return;
    }
    default:
      return o satisfies never;
  }
}

function drawOne(r: Run, seat: Seat, ctx: Pick<Ctx, 'source' | 'parent'>) {
  const s = r.g.sides[seat];
  const base = { actor: seat, target: seat, source: src(ctx.source), parent: ctx.parent };
  if (!s.draw.length) {
    if (!s.discard.length) {
      r.emit({ ...base, kind: 'draw_empty' });
      return;
    }
    s.draw = s.discard;
    s.discard = [];
    shuffle(s, s.draw);
    r.emit({ ...base, kind: 'reshuffle', amount: s.draw.length });
  }
  const c = s.draw.pop() as Card;
  s.hand.push(c);
  r.emit({ ...base, kind: 'draw', card: c });
}

// ---- Playing a card -------------------------------------------------------------------------
export type Refusal = { error: string };

/** Why `seat` cannot play this card now, or undefined if it can. */
export function whyNot(g: Game, seat: Seat, uid: number, chosen?: number): string | undefined {
  if (g.over) return 'The match is over.';
  if (g.turn.seat !== seat) return 'Not your turn.';
  const s = g.sides[seat];
  const c = s.hand.find((x) => x.uid === uid);
  if (!c) return 'That card is not in your hand.';
  const def = card(c.id);
  if (def.cost > s.energy) return `Needs ${def.cost} energy (you have ${s.energy}).`;
  if (def.id === 'mirror_ink' && !g.turn.lastAttack) return 'Play an Attack first this turn.';
  if (def.target === 'hand') {
    if (s.hand.length < 2) return 'Needs another card in hand to discard.';
    if (chosen === undefined) return 'Choose a card to discard.';
    if (chosen === uid || !s.hand.some((x) => x.uid === chosen)) return 'Choose another card in your hand.';
  } else if (def.target) {
    const ok = targetsFor(g, seat, def.id);
    if (!ok.length)
      return def.target === 'foe_power_live'
        ? 'Needs an active, unsilenced enemy Power.'
        : 'Needs an active enemy Power.';
    if (chosen === undefined) return 'Choose an enemy Power.';
    if (!ok.includes(chosen))
      return g.sides[foe(seat)].powers.some((p) => p.uid === chosen)
        ? 'That Power is already silenced.'
        : 'Choose an active enemy Power.';
  }
  return undefined;
}

/** The enemy Powers a Jam or Sabotage played by `seat` may target now. */
export function targetsFor(g: Game, seat: Seat, id: string): number[] {
  const t = card(id).target;
  const ps = g.sides[foe(seat)].powers;
  if (t === 'foe_power') return ps.map((p) => p.uid);
  if (t === 'foe_power_live') return live(g.sides[foe(seat)]).map((p) => p.uid);
  return [];
}

export interface Result {
  game: Game;
  events: GameEvent[];
  /** Set when the action was refused or rolled back; the game is then unchanged. */
  error?: string;
  /** Set when a pathological chain was stopped and rolled back to before the play. */
  loop?: { steps: number; message: string };
  steps: number;
}

/** Play a card from the hand. Returns a new game; the input is never changed. */
export function play(g0: Game, uid: number, chosen?: number, seat: Seat = 0): Result {
  const why = whyNot(g0, seat, uid, chosen);
  if (why) return { game: g0, events: [], error: why, steps: 0 };
  const g = structuredClone(g0);
  const r = new Run(g);
  try {
    playCard(r, seat, uid, chosen);
    r.drain();
  } catch (e) {
    if (e instanceof LoopError)
      return {
        game: g0,
        events: [],
        error: e.message,
        loop: { steps: e.steps, message: e.message },
        steps: e.steps,
      };
    throw e;
  }
  return { game: g, events: r.events, steps: r.steps };
}

function playCard(r: Run, seat: Seat, uid: number, chosen?: number) {
  const g = r.g;
  const s = g.sides[seat];
  const i = s.hand.findIndex((x) => x.uid === uid);
  const [c] = s.hand.splice(i, 1) as [Card];
  const def: ComboCard = card(c.id);
  g.turn.plays++;
  const playEv = r.emit({
    kind: 'play',
    actor: seat,
    target: seat,
    source: src(c),
    parent: undefined,
    card: c,
    amount: g.turn.plays,
  });
  // Pay once, then any payment triggers.
  const before = s.energy;
  s.energy -= def.cost;
  const payEv = r.emit({
    kind: 'pay',
    actor: seat,
    target: seat,
    source: src(c),
    parent: playEv.id,
    amount: def.cost,
  });
  const ctx: Ctx = { actor: seat, source: c, parent: playEv.id, kind: def.kind };
  if (chosen !== undefined) ctx.chosen = chosen;
  const tasks: Task[] = [];
  // A Power becomes active as its play resolves: it never sees its own payment or play.
  if (def.kind === 'power') tasks.push({ t: 'enter', ctx, card: c });
  else if (def.kind === 'attack') {
    ctx.mult = 2 ** g.turn.overcharge;
    g.turn.overcharge = 0;
    const repeats = g.turn.echo;
    g.turn.echo = 0;
    g.turn.lastAttack = c.id;
    tasks.push(...def.ops.map((o): Task => ({ t: 'op', op: o, ctx })));
    for (let k = 0; k < repeats; k++) tasks.push({ t: 'repeat', ctx, ops: def.ops });
  } else tasks.push(...def.ops.map((o): Task => ({ t: 'op', op: o, ctx })));
  tasks.push({ t: 'after_play', ctx, card: c, kind: def.kind }, { t: 'finish', ctx, card: c });
  r.push(tasks);
  // Payment triggers go on top, so they resolve before the printed effects.
  if (before > 0 && s.energy === 0) triggers(r, seat, 'paid_to_zero', payEv, { amount: def.cost });
}

// ---- Turns ----------------------------------------------------------------------------------
/**
 * The start of a side's turn, once, in this order (brief 007): shield resets (Iron Memory keeps
 * half), energy is allocated plus each active Generator, each active Dynamo grants Charge (through
 * active Amplifiers), then each active Auto Turret fires the current Charge. Activation order within
 * each group. Lethal stops the rest. Nothing fires on the turn a Power is installed.
 */
function startTurn(r: Run, seat: Seat) {
  const g = r.g;
  const s = g.sides[seat];
  g.turn = freshTurn(seat);
  s.turns++;
  const keep = live(s).reduce((k, p) => Math.max(k, card(p.id).keepShield ?? 0), 0);
  const kept = Math.floor(s.shield * keep);
  if (s.shield !== kept) {
    const lost = s.shield - kept;
    s.shield = kept;
    r.emit({
      kind: 'shield_expire',
      actor: seat,
      target: seat,
      source: undefined,
      parent: undefined,
      amount: lost,
    });
  }
  s.energy = allocation(g.mode, g.round);
  const ev = r.emit({
    kind: 'turn_start',
    actor: seat,
    target: seat,
    source: undefined,
    parent: undefined,
    amount: s.energy,
  });
  const tasks: Task[] = [];
  for (const kind of ['energy', 'charge', 'turret'] as const)
    for (const p of live(s)) {
      const effect = card(p.id).start;
      if (effect?.kind !== kind) continue;
      tasks.push({ t: 'start', effect, ctx: { actor: seat, source: p, parent: ev.id } });
    }
  r.push(tasks);
  r.drain();
}

function endTurn(r: Run, seat: Seat) {
  const g = r.g;
  const s = g.sides[seat];
  for (const c of s.hand.splice(0)) {
    if (c.temp)
      r.emit({
        kind: 'vanish',
        actor: seat,
        target: seat,
        source: undefined,
        parent: undefined,
        card: c,
        reason: 'cleanup',
      });
    else {
      s.discard.push(c);
      r.emit({
        kind: 'discard',
        actor: seat,
        target: seat,
        source: undefined,
        parent: undefined,
        card: c,
        reason: 'cleanup',
      });
    }
  }
  if (s.poison > 0) {
    s.hp -= s.poison;
    const dealt = s.poison;
    s.poison -= 1;
    r.emit({
      kind: 'poison_tick',
      actor: foe(seat),
      target: seat,
      source: undefined,
      parent: undefined,
      amount: dealt,
    });
    ko(r);
  }
  // Jam and Weakness last through the end of the affected side's next turn.
  if (s.weakness > 0 && s.turns >= s.weakUntil) {
    const had = s.weakness;
    s.weakness = 0;
    r.emit({
      kind: 'weakness_end',
      actor: seat,
      target: seat,
      source: undefined,
      parent: undefined,
      amount: had,
    });
  }
  for (const p of s.powers)
    if (p.silencedUntil !== undefined && s.turns >= p.silencedUntil) {
      delete p.silencedUntil;
      r.emit({ kind: 'restore', actor: seat, target: seat, source: src(p), parent: undefined, card: p });
    }
  s.energy = 0;
  r.emit({ kind: 'turn_end', actor: seat, target: seat, source: undefined, parent: undefined });
  g.turn = freshTurn(foe(seat));
}

function deal(r: Run, seat: Seat) {
  for (let k = 0; k < HAND; k++) drawOne(r, seat, { source: undefined, parent: undefined });
}

function startRound(r: Run) {
  const g = r.g;
  if (g.round >= ROUND_CAP) {
    g.over = { winner: 'draw', reason: 'timeout' };
    r.emit({ kind: 'timeout', actor: 0, target: 0, source: undefined, parent: undefined });
    return;
  }
  g.round++;
  r.emit({ kind: 'round', actor: 0, target: 0, source: undefined, parent: undefined, amount: g.round });
  // The rival draws and commits first, from its own cards and the public board.
  deal(r, 1);
  const plan = planRival(g);
  g.plan = plan.cards;
  g.planTargets = plan.targets;
  g.planDone = 0;
  r.emit({ kind: 'plan', actor: 1, target: 1, source: undefined, parent: undefined, amount: g.plan.length });
  startTurn(r, 0);
  if (!g.over) deal(r, 0);
}

/** End the player's turn: cleanup and poison, the rival's whole turn, then the next round. */
export function endPlayerTurn(g0: Game): Result {
  if (g0.over) return { game: g0, events: [], error: 'The match is over.', steps: 0 };
  if (g0.turn.seat !== 0) return { game: g0, events: [], error: 'Not your turn.', steps: 0 };
  const g = structuredClone(g0);
  const r = new Run(g);
  endTurn(r, 0);
  if (!g.over) rivalTurn(r);
  if (!g.over) endTurn(r, 1);
  if (!g.over) startRound(r);
  return { game: g, events: r.events, steps: r.steps };
}

/**
 * The rival plays its committed plan in order. No peeking, no replanning: a card it can no longer
 * pay for is skipped (later affordable cards still play), and a card whose announced target is gone
 * fizzles without spending anything.
 */
function rivalTurn(r: Run) {
  const g = r.g;
  startTurn(r, 1);
  const s = g.sides[1];
  for (const c of g.plan) {
    if (g.over) return;
    g.planDone++;
    const inHand = s.hand.some((x) => x.uid === c.uid);
    const target = g.planTargets[c.uid];
    const why = !inHand
      ? 'gone'
      : card(c.id).cost > s.energy
        ? 'energy'
        : card(c.id).target && (target === undefined || !targetsFor(g, 1, c.id).includes(target))
          ? 'fizzle'
          : undefined;
    if (why) {
      r.emit({ kind: 'skip', actor: 1, target: 1, source: src(c), parent: undefined, card: c, reason: why });
      continue;
    }
    playCard(r, 1, c.uid, target);
    r.drain();
  }
}

// ---- The rival's plan -----------------------------------------------------------------------
interface Step {
  card: Card;
  target?: number;
}
/** Every legal ordering of the rival's hand within its energy, duplicates collapsed. */
function orderings(g: Game, hand: Card[], energy: number): Step[][] {
  const out: Step[][] = [[]];
  const seen = new Set<string>(['']);
  // Jam and Sabotage choose among distinct enemy Powers (the first eligible copy of each).
  const choices = (c: Card): (number | undefined)[] => {
    if (!card(c.id).target) return [undefined];
    const byId = new Map<string, number>();
    for (const uid of targetsFor(g, 1, c.id)) {
      const id = g.sides[0].powers.find((p) => p.uid === uid)?.id ?? '';
      if (!byId.has(id)) byId.set(id, uid);
    }
    return [...byId.values()];
  };
  const walk = (left: Card[], chosen: Step[], spent: number) => {
    const ids = new Set<string>();
    for (const c of left) {
      if (ids.has(c.id)) continue;
      ids.add(c.id);
      const cost = card(c.id).cost;
      if (spent + cost > energy) continue;
      for (const target of choices(c)) {
        const step: Step = target === undefined ? { card: c } : { card: c, target };
        const nextChosen = [...chosen, step];
        const key = nextChosen.map((x) => `${x.card.id}>${String(x.target ?? '')}`).join();
        if (!seen.has(key)) {
          seen.add(key);
          out.push(nextChosen);
        }
        walk(
          left.filter((x) => x !== c),
          nextChosen,
          spent + cost,
        );
      }
    }
  };
  walk(hand, [], 0);
  return out;
}

/** A copy for forecasting: hidden cards blanked (the player's) or put in a fixed order (the rival's). */
function publicCopy(g: Game): Game {
  const copy = structuredClone(g);
  copy.sides[0].hand = [];
  copy.sides[0].draw = [];
  copy.sides[0].discard = [];
  copy.sides[1].draw.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return copy;
}

/**
 * The rival's ordered plan: every legal ordering is played out on a copy of the public board
 * (the player's hand and piles are never read, its own draw order is hidden) and scored on its
 * consequences. Its energy is what the start of its turn will give it now (Generators included).
 * Ties keep the first found. A modest, deterministic opponent on ordinary card rules.
 */
export function planRival(g: Game): { cards: Card[]; targets: Record<number, number> } {
  const base = publicCopy({ ...g, plan: [], planTargets: {}, planDone: 0, over: false });
  const probe = structuredClone(base);
  startTurn(new Run(probe), 1);
  const energy = probe.over ? 0 : probe.sides[1].energy;
  const weights = rivalDef(g.rival)?.weights ?? {};
  let best: Step[] = [];
  let bestScore = -Infinity;
  for (const plan of orderings(g, g.sides[1].hand, energy)) {
    const copy = structuredClone(base);
    copy.plan = plan.map((x) => x.card);
    copy.planTargets = targetsOf(plan);
    const r = new Run(copy);
    rivalTurn(r);
    const score = rivalScore(base, copy, weights);
    if (score > bestScore + 1e-9) {
      bestScore = score;
      best = plan;
    }
  }
  return { cards: best.map((x) => x.card), targets: targetsOf(best) };
}
function targetsOf(plan: Step[]): Record<number, number> {
  const out: Record<number, number> = {};
  for (const x of plan) if (x.target !== undefined) out[x.card.uid] = x.target;
  return out;
}

/** How much a Power is worth keeping (rival planning and the study pilot). */
export function powerValue(id: string): number {
  const v: Record<string, number> = {
    auto_turret: 9,
    dynamo: 8,
    amplifier: 6,
    generator: 6,
    living_armour: 7,
    fortress: 7,
    aftershock: 6,
    barbed_guard: 5,
  };
  return v[id] ?? 5;
}
const liveValue = (s: Side) => live(s).reduce((a, p) => a + powerValue(p.id), 0);

function rivalScore(before: Game, after: Game, weights: Partial<Record<PlanTerm, number>>) {
  const [p0, r0] = before.sides;
  const [p1, r1] = after.sides;
  if (p1.hp <= 0) return 10_000;
  const w = (k: PlanTerm) => weights[k] ?? 1;
  const dealt = (p0.hp - p1.hp + (p0.shield - p1.shield) * 0.3) * w('damage');
  const poison = (p1.poison - p0.poison) * 2.2 * w('poison');
  const shield = Math.min(r1.shield, 24) * 0.7 * w('shield');
  const healed = r1.hp - r0.hp;
  const cleanse = (r0.poison - r1.poison) * 1.5;
  const powers = (r1.powers.length - r0.powers.length) * 7 * w('powers');
  // Brief 007 terms; all zero against the brief 006 rivals.
  const turrets = (s: Side) => live(s).filter((p) => card(p.id).start?.kind === 'turret').length;
  const charge = (r1.charge - r0.charge) * (0.5 + 0.5 * turrets(r1)) * w('charge');
  const drain = (p0.charge - p1.charge) * (1 + turrets(p1)) * w('drain');
  const disrupt = (liveValue(p0) - liveValue(p1)) * w('disrupt');
  const status = ((r1.strength - r0.strength) * 4 + (p1.weakness - p0.weakness) * 2.5) * w('status');
  return (
    dealt +
    poison +
    shield +
    healed +
    cleanse +
    powers +
    charge +
    drain +
    disrupt +
    status +
    after.turn.plays * 0.01
  );
}

// ---- Forecasts ----------------------------------------------------------------------------------
export interface Forecast {
  /** Energy the side will have when its next turn starts, Generators included. */
  energy: number;
  generators: number;
  chargeGain: number;
  chargeAfter: number;
  /** Each Turret shot: its uid and damage, then how much the current shield would block. */
  shots: { uid: number; amount: number; blocked: number }[];
  /** Health it would cost the other side, on today's shield. */
  incoming: number;
  /** The start alone would end the match. */
  lethal: boolean;
}
/**
 * What the start of \`seat\`'s next turn will do if nothing changes, from public state only. Runs on
 * a copy: the real game and its randomness never move.
 */
export function forecast(g: Game, seat: Seat): Forecast {
  const copy = publicCopy(g);
  const s = copy.sides[seat];
  const before = s.charge;
  const r = new Run(copy);
  // The round number the start will use.
  if (seat === 0 && g.turn.seat === 0) copy.round++;
  startTurn(r, seat);
  const shots = r.events
    .filter((e) => e.kind === 'hit' && e.actor === seat && e.source)
    .map((e) => ({ uid: e.source?.uid ?? 0, amount: e.amount ?? 0, blocked: e.blocked ?? 0 }));
  const gens = r.events.filter((e) => e.kind === 'energy' && e.actor === seat);
  return {
    energy: s.energy,
    generators: gens.reduce((a, e) => a + (e.amount ?? 0), 0),
    chargeGain: r.events
      .filter((e) => e.kind === 'charge' && e.actor === seat)
      .reduce((a, e) => a + (e.amount ?? 0), 0),
    chargeAfter:
      before +
      r.events
        .filter((e) => e.kind === 'charge' && e.actor === seat)
        .reduce((a, e) => a + (e.amount ?? 0), 0),
    shots,
    incoming: shots.reduce((a, x) => a + x.amount - x.blocked, 0),
    lethal: copy.over !== false,
  };
}

// ---- Views and helpers for the screen --------------------------------------------------------
export function hand(g: Game, seat: Seat = 0) {
  return g.sides[seat].hand;
}
/** What a rival plan card will do, in words with today's numbers where they are known. */
export function planText(g: Game, c: Card): string {
  const def = card(c.id);
  const parts: string[] = [];
  for (const o of def.ops) {
    const amt = (a: Amount) => {
      if (typeof a === 'number') return String(a);
      const now = amount(g, a, 1);
      return a.stat === 'shield'
        ? `${now}+ (its shield)`
        : a.stat === 'poison'
          ? `${now}+ (your poison)`
          : String(now);
    };
    if (o.op === 'hit') parts.push(`${amt(o.amount)} damage`);
    else if (o.op === 'shield') parts.push(`${amt(o.amount)} shield`);
    else if (o.op === 'poison') parts.push(`${amt(o.amount)} poison`);
    else if (o.op === 'heal') parts.push(`heal ${o.amount}`);
    else if (o.op === 'cleanse') parts.push(`cleanse ${o.amount}`);
    else if (o.op === 'draw') parts.push(`draw ${o.amount}`);
    else if (o.op === 'break_shield') parts.push('breaks your shield');
    else if (o.op === 'discharge')
      parts.push(`${String(forecast(g, 1).chargeAfter * 2)}+ damage (2 × its Charge)`);
    else if (o.op === 'drain_charge') parts.push(`removes up to ${String(o.amount)} of your Charge`);
    else if (o.op === 'strength') parts.push(`+${String(o.amount)} Strength`);
    else if (o.op === 'weaken') parts.push(`${String(o.amount)} Weakness`);
    else if (o.op === 'jam' || o.op === 'sabotage') {
      const t = g.sides[0].powers.find((p) => p.uid === g.planTargets[c.uid]);
      parts.push(`${o.op === 'jam' ? 'silences' : 'shuffles away'} your ${t ? card(t.id).name : '(gone)'}`);
    }
  }
  if (def.kind === 'power') parts.push(def.text);
  return parts.join(' · ');
}

// ---- Teaching hands -----------------------------------------------------------------------
export interface Demo {
  title: string;
  setup: string;
  powers: string[];
  hand: string[];
  /** Cards placed on top of the draw pile, the last one drawn first. */
  top: string[];
  deck: string;
  goal: string;
}
export const DEMOS: readonly Demo[] = [
  {
    title: 'Living Armour + Fortress',
    setup: 'Preloaded: Living Armour and Fortress are already active. 3 energy, rival at 80 with no shield.',
    powers: ['living_armour', 'fortress'],
    hand: ['rapid_guard', 'shield_bash', 'quick_jab', 'guard_up', 'heavy_swing'],
    top: [],
    deck: 'Bulwark',
    goal: 'Rapid Guard: 4 gains of 3, doubled to 6, each deals 3. Then Shield Bash spends it all.',
  },
  {
    title: 'Echo · Overcharge · Flurry',
    setup:
      'Preloaded: Aftershock and Blood Battery are already active. 3 energy, rival at 80 with no shield.',
    powers: ['aftershock', 'blood_battery'],
    hand: ['echo', 'overcharge', 'flurry', 'heavy_swing', 'quick_jab'],
    top: [],
    deck: 'Barrage',
    goal: 'Echo, Overcharge, then Flurry: ten hits of 6. Every fifth hit refunds 1 energy for a follow-up.',
  },
  {
    title: 'Rummage into Red Ink',
    setup:
      'Preloaded: Recycling, Fortress and Living Armour are already active. Desperate Bargain and Red Ink are on top of your draw pile. 3 energy, rival at 80.',
    powers: ['recycling', 'fortress', 'living_armour'],
    hand: ['rummage', 'heavy_swing', 'quick_jab', 'guard_up', 'shield_bash'],
    top: ['red_ink', 'desperate_bargain'],
    deck: 'Bulwark',
    goal: 'Rummage a spare: Recycling, Fortress and Living Armour fire. Then Red Ink and Bargain: 3 health becomes 8 shield and 4 damage.',
  },
];

/** A teaching setup: ordinary rules, labelled preloaded Powers, a fixed hand and an unshielded rival. */
export function demoGame(index: number, seed = 1, rival = 'Fortress'): { game: Game; events: GameEvent[] } {
  const d = DEMOS[index];
  if (!d) throw new Error(`No demo ${index}.`);
  const { game: g } = newGame({ seed, deck: [], rival, mode: 'fixed' });
  const me = g.sides[0];
  const pool = [...(STARTERS[d.deck] ?? [])];
  for (const id of [...d.powers, ...d.hand, ...d.top]) {
    const i = pool.indexOf(id);
    if (i >= 0) pool.splice(i, 1);
  }
  me.powers = d.powers.map((id) => ({ uid: g.nextUid++, id }));
  me.hand = d.hand.map((id) => ({ uid: g.nextUid++, id }));
  me.draw = pool.map((id) => ({ uid: g.nextUid++, id }));
  shuffle(me, me.draw);
  me.draw.push(...d.top.map((id) => ({ uid: g.nextUid++, id })));
  me.discard = [];
  me.energy = 3;
  me.shield = 0;
  g.sides[1].shield = 0;
  g.demo = d.title;
  return { game: g, events: [] };
}
