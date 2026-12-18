// Brief 005: Sequence resolution. Position 1 meets position 1, then 2 meets 2, and so on.
// Pure: no Phaser. The simulation and the playback both read these frames, so the screen never
// works out a number for itself.
import { assertNever, type Amount, type EffectOp } from '../../engine';
import { board, type Board, type Pair } from '../lab/simultaneous';
import { condition, getCard } from './planning';
import { other, seats } from './whole';

/** One side's stack for the round: activated draws first, then the plan, plus what it saw. */
export interface Stack {
  cards: string[];
  /** The opponent's cards this side saw while planning ('' for a concealed slot). */
  seen: string[];
  /** How many draw cards the opponent actually activated (Ambush). */
  foeDraws: number;
}
/** What one card did at its position, before shields and health are applied. */
export interface Effect {
  id: string;
  damage: number;
  shield: number;
  poison: number;
  heal: number;
  cleanse: number;
  breaks: boolean;
  growth: number;
  /** Powers that added to this card (Resonance, Spore Engine). */
  triggers: string[];
  /** A Tactics card's bonus and the seen opponent slots that caused it. */
  bonus?: { text: string; sources: number[] };
}
/** One side in one pair, with the numbers that actually happened. */
export interface PairSide {
  /** '' when this side has no card at this position (it passes). */
  id: string;
  effect: Effect;
  /** Health actually restored (capped at the maximum). */
  healed: number;
  /** Poison actually removed from this side. */
  cleansed: number;
  /** This side's shield removed by the opponent's Shatter. */
  shattered: number;
  /** The opponent's damage that this side's shield absorbed. */
  blocked: number;
  /** Health this side lost to the opponent's attack. */
  hit: number;
}
export interface PairFrame {
  /** Position, from 0. */
  index: number;
  before: Pair<Board>;
  after: Pair<Board>;
  sides: Pair<PairSide>;
}
export interface Tick {
  before: Pair<Board>;
  after: Pair<Board>;
  damage: Pair<number>;
}
export interface SequenceResult {
  frames: PairFrame[];
  /** The end-of-round poison tick, when both sides lived through every position. */
  tick?: Tick | undefined;
  after: Pair<Board>;
  /** 'ko': a direct knockout stopped the round; 'poison': the tick ended it. */
  ended: 'none' | 'ko' | 'poison';
  /** Cards that never resolved because combat ended first. */
  skipped: Pair<string[]>;
  /** Cards that resolved, in order. */
  played: Pair<string[]>;
}

const empty = (id: string): Effect => ({
  id,
  damage: 0,
  shield: 0,
  poison: 0,
  heal: 0,
  cleanse: 0,
  breaks: false,
  growth: 0,
  triggers: [],
});

/**
 * What a card does, read against the snapshot taken before its pair. Its own earlier effects
 * count for its later ones (printed order), the opponent's card in the same pair does not.
 * `count` is this side's play count including this card; `powers` are the Powers in play
 * before the pair, so a Power played now only affects later positions.
 */
export function evaluate(id: string, self: Board, foe: Board, count: number, stack: Stack): Effect {
  const e = empty(id);
  if (!id) return e;
  const card = getCard(id);
  const amount = (x: Amount) => {
    if (typeof x === 'number') return x;
    const value =
      x.stat === 'shield'
        ? x.of === 'self'
          ? self.shield + e.shield
          : foe.shield
        : x.stat === 'poison'
          ? x.of === 'self'
            ? self.poison
            : foe.poison + e.poison
          : count;
    return Math.min(x.cap ?? Infinity, Math.floor((value + (x.plus ?? 0)) * (x.times ?? 1)));
  };
  const run = (op: EffectOp) => {
    switch (op.op) {
      case 'damage':
        e.damage += amount(op.amount);
        break;
      case 'shield':
        e.shield += amount(op.amount);
        break;
      case 'poison':
        e.poison += amount(op.amount);
        break;
      case 'heal':
        e.heal += amount(op.amount);
        break;
      case 'cleanse':
        e.cleanse += amount(op.amount);
        break;
      case 'break_shield':
        e.breaks = true;
        break;
      case 'ramp':
        e.growth += amount(op.amount);
        break;
      case 'draw':
      case 'energy':
        break; // Draws were paid and drawn during planning; Flicker funded the plan up front.
      case 'conditional':
        break; // Flicker's refund only; it was counted in the plan's budget.
      default:
        assertNever(op);
    }
  };
  card.effects.forEach(run);
  const extra = condition(id, stack.seen, stack.foeDraws);
  e.damage += extra.damage;
  e.shield += extra.shield;
  if (extra.damage || extra.shield)
    e.bonus = {
      text: extra.damage ? '+' + String(extra.damage) + ' damage' : '+' + String(extra.shield) + ' shield',
      sources: extra.sources,
    };
  for (const p of self.powers) {
    if (p === 'resonance' && count % 3 === 0) {
      e.damage += 2;
      e.triggers.push(p);
    }
    if (p === 'spore_engine' && card.type === 'attack') {
      e.poison++;
      e.triggers.push(p);
    }
  }
  return e;
}

/**
 * Resolve a round position by position (Brief 005). Both cards of a pair read the same
 * snapshot. Order inside a pair: new poison, then cleanse; healing (capped) and shield gains;
 * Shatter clears the target's shield, same-pair gains included; both attacks hit at once; both
 * health changes land before anyone is checked. A knockout ends combat after its pair, with no
 * later positions and no poison tick. Otherwise poison ticks once on both at the end.
 */
export function resolveSequence(before: Pair<Board>, stacks: Pair<Stack>, maxHp: number): SequenceResult {
  const now: Pair<Board> = [board(before[0]), board(before[1])];
  const frames: PairFrame[] = [];
  const played: Pair<string[]> = [[], []];
  const count: Pair<number> = [0, 0];
  const length = Math.max(stacks[0].cards.length, stacks[1].cards.length);
  let index = 0;
  for (; index < length; index++) {
    const ids: Pair<string> = [stacks[0].cards[index] ?? '', stacks[1].cards[index] ?? ''];
    const snap: Pair<Board> = [board(now[0]), board(now[1])];
    const effects = seats.map((a) => {
      if (ids[a]) count[a]++;
      return evaluate(ids[a], snap[a], snap[other(a)], count[a], stacks[a]);
    }) as Pair<Effect>;
    const sides = seats.map((a) => ({
      id: ids[a],
      effect: effects[a],
      healed: 0,
      cleansed: 0,
      shattered: 0,
      blocked: 0,
      hit: 0,
    })) as Pair<PairSide>;
    for (const a of seats) now[other(a)].poison += effects[a].poison;
    for (const a of seats) {
      sides[a].cleansed = Math.min(now[a].poison, effects[a].cleanse);
      now[a].poison -= sides[a].cleansed;
    }
    for (const a of seats) {
      sides[a].healed = Math.max(0, Math.min(maxHp - now[a].hp, effects[a].heal));
      now[a].hp += sides[a].healed;
      now[a].shield += effects[a].shield;
    }
    for (const a of seats)
      if (effects[a].breaks) {
        sides[other(a)].shattered = now[other(a)].shield;
        now[other(a)].shield = 0;
      }
    for (const a of seats) {
      const incoming = effects[other(a)].damage;
      sides[a].blocked = Math.min(now[a].shield, incoming);
      now[a].shield -= sides[a].blocked;
      sides[a].hit = incoming - sides[a].blocked;
    }
    for (const a of seats) {
      now[a].hp = Math.max(0, now[a].hp - sides[a].hit);
      now[a].growth += effects[a].growth;
      if (ids[a]) {
        played[a].push(ids[a]);
        if (getCard(ids[a]).type === 'power') now[a].powers.push(ids[a]);
      }
    }
    frames.push({ index, before: snap, after: [board(now[0]), board(now[1])], sides });
    if (now[0].hp <= 0 || now[1].hp <= 0) {
      index++;
      break;
    }
  }
  const skipped: Pair<string[]> = [stacks[0].cards.slice(index), stacks[1].cards.slice(index)];
  if (now[0].hp <= 0 || now[1].hp <= 0) return { frames, after: now, ended: 'ko', skipped, played };
  const was: Pair<Board> = [board(now[0]), board(now[1])];
  const damage: Pair<number> = [now[0].poison, now[1].poison];
  for (const a of seats) {
    now[a].hp = Math.max(0, now[a].hp - damage[a]);
    now[a].poison = Math.max(0, now[a].poison - 1);
  }
  return {
    frames,
    tick: damage[0] || damage[1] ? { before: was, after: [board(now[0]), board(now[1])], damage } : undefined,
    after: now,
    ended: now[0].hp <= 0 || now[1].hp <= 0 ? 'poison' : 'none',
    skipped,
    played,
  };
}
