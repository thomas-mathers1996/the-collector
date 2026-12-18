// Brief 006: the Combo Playground's rules. Pure, seeded and Phaser-free: the screen, the tests and
// the study all drive the same functions and read the same events.
//
// Turn order each round: the rival draws five and commits an ordered plan (shown in full), the
// player plays cards one at a time and ends the turn, then the rival plays its surviving plan.
// Resolution uses an explicit task stack (depth first, no recursion): each hit or gain finishes
// its own consequences before the next one starts. See resolveAction.
import {
  card,
  RIVALS,
  STARTERS,
  type Amount,
  type ComboCard,
  type Kind,
  type Op,
  type TriggerOn,
} from './cards';

export type Seat = 0 | 1;
export type EnergyMode = 'fixed' | 'ramp';

export interface Card {
  uid: number;
  id: string;
  /** A Mirror Ink copy: vanishes when played or when it leaves the hand. */
  temp?: true;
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
  | 'turn_end'
  | 'ko'
  | 'timeout';

export interface Snapshot {
  hp: [number, number];
  shield: [number, number];
  poison: [number, number];
  energy: [number, number];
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
  };
}
function cards(g: Game, ids: readonly string[]) {
  return ids.map((id) => ({ uid: g.nextUid++, id }));
}

/** A new match: both decks shuffled from the seed, round 1 dealt and the rival's plan committed. */
export function newGame(config: Config): { game: Game; events: GameEvent[] } {
  const hp = config.maxHp ?? MAX_HP;
  const rival = RIVALS[config.rival];
  if (!rival) throw new Error(`Unknown rival "${config.rival}".`);
  const g: Game = {
    seed: config.seed,
    round: 0,
    mode: config.mode,
    rival: config.rival,
    sides: [side('You', hp, config.seed * 7919 + 1), side(config.rival, hp, config.seed * 104729 + 2)],
    turn: freshTurn(0),
    plan: [],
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
  | { t: 'finish'; ctx: Ctx; card: Card };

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
  for (const p of r.g.sides[seat].powers) {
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
        // Additive bonuses first, then the multiplier (Aftershock, then Overcharge).
        for (const p of me.powers) dmg += card(p.id).hitBonus ?? 0;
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
      return;
    }
    case 'shield': {
      let gain = task.amount;
      for (const p of me.powers) gain *= card(p.id).shieldTimes ?? 1;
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
    case 'enter':
      me.powers.push(task.card);
      r.emit({ ...base, kind: 'power_enter', target: ctx.actor, card: task.card });
      return;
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
      if (c.temp) r.emit({ ...base, kind: 'vanish', target: ctx.actor, card: c, reason: 'played' });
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
  if (def.target) {
    if (s.hand.length < 2) return 'Needs another card in hand to discard.';
    if (chosen === undefined) return 'Choose a card to discard.';
    if (chosen === uid || !s.hand.some((x) => x.uid === chosen)) return 'Choose another card in your hand.';
  }
  return undefined;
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
function startTurn(r: Run, seat: Seat) {
  const g = r.g;
  const s = g.sides[seat];
  g.turn = freshTurn(seat);
  const keep = s.powers.reduce((k, p) => Math.max(k, card(p.id).keepShield ?? 0), 0);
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
  r.emit({
    kind: 'turn_start',
    actor: seat,
    target: seat,
    source: undefined,
    parent: undefined,
    amount: s.energy,
  });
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
  g.plan = planRival(g);
  g.planDone = 0;
  r.emit({ kind: 'plan', actor: 1, target: 1, source: undefined, parent: undefined, amount: g.plan.length });
  startTurn(r, 0);
  deal(r, 0);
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

/** The rival plays its committed plan in order. No peeking, no replanning. */
function rivalTurn(r: Run) {
  const g = r.g;
  startTurn(r, 1);
  const s = g.sides[1];
  for (const c of g.plan) {
    if (g.over) return;
    g.planDone++;
    const inHand = s.hand.some((x) => x.uid === c.uid);
    const why = !inHand ? 'gone' : card(c.id).cost > s.energy ? 'energy' : undefined;
    if (why) {
      r.emit({ kind: 'skip', actor: 1, target: 1, source: src(c), parent: undefined, card: c, reason: why });
      continue;
    }
    playCard(r, 1, c.uid);
    r.drain();
  }
}

// ---- The rival's plan -----------------------------------------------------------------------
/** Every legal ordering of the rival's hand within its energy, duplicates collapsed. */
function orderings(hand: Card[], energy: number): Card[][] {
  const out: Card[][] = [[]];
  const seen = new Set<string>(['']);
  const walk = (left: Card[], chosen: Card[], spent: number) => {
    const ids = new Set<string>();
    for (const c of left) {
      if (ids.has(c.id)) continue;
      ids.add(c.id);
      const cost = card(c.id).cost;
      if (spent + cost > energy) continue;
      const nextChosen = [...chosen, c];
      const key = nextChosen.map((x) => x.id).join();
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
  };
  walk(hand, [], 0);
  return out;
}

/**
 * The rival's ordered plan: every legal ordering is played out on a copy of the public board
 * (the player's hand and piles are never read) and scored on its own consequences. Ties keep the
 * first found. A modest, deterministic opponent on ordinary card rules.
 */
export function planRival(g: Game): Card[] {
  const energy = allocation(g.mode, g.round);
  let best: Card[] = [];
  let bestScore = -Infinity;
  for (const plan of orderings(g.sides[1].hand, energy)) {
    const copy: Game = structuredClone({ ...g, plan, planDone: 0, over: false as const });
    // Only public numbers matter to the rival's own turn; blank the player's private cards.
    copy.sides[0].hand = [];
    copy.sides[0].draw = [];
    copy.sides[0].discard = [];
    const r = new Run(copy);
    rivalTurn(r);
    const score = rivalScore(g, copy);
    if (score > bestScore + 1e-9) {
      bestScore = score;
      best = plan;
    }
  }
  return best;
}
function rivalScore(before: Game, after: Game) {
  const [p0, r0] = before.sides;
  const [p1, r1] = after.sides;
  if (p1.hp <= 0) return 10_000;
  const dealt = p0.hp - p1.hp + (p0.shield - p1.shield) * 0.3;
  const poison = (p1.poison - p0.poison) * 2.2;
  const shield = Math.min(r1.shield, 24) * 0.7;
  const healed = r1.hp - r0.hp;
  const cleanse = (r0.poison - r1.poison) * 1.5;
  const powers = (r1.powers.length - r0.powers.length) * 7;
  return dealt + poison + shield + healed + cleanse + powers + after.turn.plays * 0.01;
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
