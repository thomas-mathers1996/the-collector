// Brief 007: a modest deterministic pilot for the Engine Battles study. Separate from the brief 006
// pilot (pilot.ts), which keeps its own baseline.
//
// It looks two plays ahead (every legal play and target, then every follow-up) and judges the board
// with a fixed heuristic that weighs setup across turns: what each side's engine will produce over
// the turns likely left (forecast start effects, other Powers), the damage the rival's start and
// committed plan will deal next, racing lethal (a winning line beats everything; a losing threat is
// costly). Hidden information is respected: the player's own draw pile is put in a fixed order on
// every copy it searches, and the rival's hand and piles are only seen through its public plan.
// The same policy plays every energy arm.
import { card } from './cards';
import {
  endPlayerTurn,
  forecast,
  live,
  play,
  powerValue,
  targetsFor,
  whyNot,
  type Card,
  type Game,
  type GameEvent,
  type Side,
} from './rules';

export interface Choice {
  uid: number;
  chosen?: number;
}

/** The damage the rival's committed plan would deal, as printed (a rough public estimate). */
function planDamage(g: Game): number {
  const rival = g.sides[1];
  const chargeAt = forecast(g, 1).chargeAfter;
  let total = 0;
  for (const c of g.plan.slice(g.planDone)) {
    const def = card(c.id);
    for (const o of def.ops) {
      const times = 'times' in o ? (o.times ?? 1) : 1;
      if (o.op !== 'hit' && o.op !== 'discharge') continue;
      const per = o.op === 'discharge' ? chargeAt * 2 : typeof o.amount === 'number' ? o.amount : 0;
      const bonus =
        def.kind === 'attack'
          ? rival.strength + live(rival).reduce((a, p) => a + (card(p.id).hitBonus ?? 0), 0)
          : 0;
      total += Math.max(0, per + bonus - rival.weakness) * times;
    }
  }
  return total;
}

/** What one side's engine produces each turn, in rough damage-equivalent points. */
function income(g: Game, seat: 0 | 1): number {
  const f = forecast(g, seat);
  const s = g.sides[seat];
  const turrets = live(s).filter((p) => card(p.id).start?.kind === 'turret').length;
  const others = live(s).filter((p) => !card(p.id).start && !card(p.id).chargeTimes);
  return (
    f.generators * 3 +
    f.chargeGain * (0.5 + turrets) +
    f.shots.reduce((a, x) => a + x.amount, 0) * 0.5 +
    others.reduce((a, p) => a + powerValue(p.id) * 0.5, 0)
  );
}

export function value(g: Game): number {
  if (g.over)
    return g.over.reason === 'timeout' ? 0 : g.over.winner === 0 ? 1e6 : g.over.winner === 1 ? -1e6 : -5e5;
  const [me, foe] = g.sides;
  // Turns likely left in the race: engines are worth more when the duel will last.
  const horizon = Math.max(0.5, Math.min(3, Math.min(me.hp, foe.hp) / 18));
  const threat =
    forecast(g, 1).incoming +
    Math.max(
      0,
      planDamage(g) - Math.max(0, me.shield - forecast(g, 1).shots.reduce((a, x) => a + x.amount, 0)),
    );
  const shieldUse = Math.min(me.shield, threat);
  const unblocked = Math.max(0, threat - me.shield);
  const turrets = (s: Side) => live(s).filter((p) => card(p.id).start?.kind === 'turret').length;
  return (
    foe.maxHp -
    foe.hp +
    me.hp * 0.9 +
    shieldUse * 0.9 -
    unblocked * 0.3 -
    (unblocked >= me.hp ? 250 : 0) +
    foe.poison * 2.2 -
    me.poison * 1.5 +
    horizon * (income(g, 0) - income(g, 1)) +
    me.charge * (0.3 + 0.7 * turrets(me)) -
    foe.charge * (0.3 + turrets(foe)) +
    me.strength * 3 * horizon +
    foe.weakness * 2 +
    me.hand.length * 0.6 +
    me.energy * 0.3 +
    (g.turn.echo + g.turn.overcharge) * 3
  );
}

/** A copy whose own draw order is hidden from the search. */
function hidden(g: Game): Game {
  const c = structuredClone(g);
  c.sides[0].draw.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return c;
}

function options(g: Game, forbid: ReadonlySet<string>): Choice[] {
  const me = g.sides[0];
  const out: Choice[] = [];
  const seen = new Set<string>();
  for (const c of me.hand) {
    if (forbid.has(c.id)) continue;
    const def = card(c.id);
    const targets: (number | undefined)[] =
      def.target === 'hand'
        ? me.hand.filter((x) => x.uid !== c.uid).map((x) => x.uid)
        : def.target
          ? targetsFor(g, 0, c.id)
          : [undefined];
    for (const t of targets) {
      const key = `${c.id}>${t === undefined ? '' : (me.hand.find((x) => x.uid === t)?.id ?? String(t))}`;
      if (seen.has(key) || whyNot(g, 0, c.uid, t)) continue;
      seen.add(key);
      out.push(t === undefined ? { uid: c.uid } : { uid: c.uid, chosen: t });
    }
  }
  return out;
}

/** The pilot's next play, or undefined to end the turn. `forbid` keeps some cards in hand. */
export function choose(g: Game, forbid: ReadonlySet<string> = new Set()): Choice | undefined {
  const root = hidden(g);
  const base = value(root);
  let best: Choice | undefined;
  let bestScore = base + 0.01;
  for (const a of options(root, forbid)) {
    const r1 = play(root, a.uid, a.chosen);
    if (r1.error) continue;
    let s = value(r1.game);
    if (!r1.game.over)
      for (const b of options(r1.game, forbid)) {
        const r2 = play(r1.game, b.uid, b.chosen);
        if (!r2.error) s = Math.max(s, value(r2.game) - 0.01);
      }
    if (s > bestScore) {
      bestScore = s;
      best = a;
    }
  }
  return best;
}

export interface PlayLog {
  game: Game;
  events: GameEvent[];
}
/** Play one whole player turn with the pilot, then end it. `first` forces the opening play. */
export function pilotTurn(g0: Game, opts: { forbid?: ReadonlySet<string>; first?: Choice } = {}): PlayLog {
  let g = g0;
  const all: GameEvent[] = [];
  let first = opts.first;
  for (let guard = 0; guard < 60 && !g.over; guard++) {
    const pick = first ?? choose(g, opts.forbid);
    first = undefined;
    if (!pick) break;
    const r = play(g, pick.uid, pick.chosen);
    if (r.error) break;
    g = r.game;
    all.push(...r.events);
  }
  if (!g.over) {
    const r = endPlayerTurn(g);
    g = r.game;
    all.push(...r.events);
  }
  return { game: g, events: all };
}

/** Play a duel to the end with the pilot. */
export function playOut(g0: Game): Game {
  let g = g0;
  while (!g.over) g = pilotTurn(g).game;
  return g;
}

export type { Card };
