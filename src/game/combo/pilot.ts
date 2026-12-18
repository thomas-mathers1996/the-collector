// Brief 006: a modest, deterministic pilot for the study. One play at a time it tries every legal
// card (and every Rummage target) on a copy, keeps the best-scoring result, and ends the turn when
// nothing improves on stopping. It looks one play ahead, never plans a whole sequence and never
// reads the rival's hidden cards (the rival's plan is public). Not a skill benchmark.
import { card } from './cards';
import { endPlayerTurn, play, whyNot, type Game, type GameEvent } from './rules';

export function score(g: Game): number {
  if (g.over)
    return g.over.reason === 'timeout' ? 0 : g.over.winner === 0 ? 1e6 : g.over.winner === 1 ? -1e6 : -5e5;
  const [me, foe] = g.sides;
  const incoming = 12 + g.round * 2;
  return (
    foe.maxHp -
    foe.hp +
    foe.poison * 2 +
    Math.min(me.shield, incoming) * 0.6 +
    me.hp * 0.8 -
    me.poison * 1.5 +
    me.powers.length * 8 +
    me.hand.length * 1.2 +
    me.energy * 0.4 +
    (g.turn.echo + g.turn.overcharge) * 3
  );
}

export interface Choice {
  uid: number;
  chosen?: number;
}
/** The pilot's next play, or undefined to end the turn. */
export function choose(g: Game): Choice | undefined {
  const base = score(g);
  let best: Choice | undefined;
  let bestScore = base + 0.01;
  const me = g.sides[0];
  for (const c of me.hand) {
    const def = card(c.id);
    const targets = def.target ? me.hand.filter((x) => x.uid !== c.uid).map((x) => x.uid) : [undefined];
    for (const t of targets) {
      if (whyNot(g, 0, c.uid, t)) continue;
      const r = play(g, c.uid, t);
      if (r.error) continue;
      const s = score(r.game);
      if (s > bestScore) {
        bestScore = s;
        best = t === undefined ? { uid: c.uid } : { uid: c.uid, chosen: t };
      }
    }
  }
  return best;
}

export interface TurnLog {
  round: number;
  plays: number;
  /** Distinct Power cards that triggered on the player's side this turn. */
  triggered: number;
  /** No card in the opening hand was playable. */
  dead: boolean;
  /** Energy gained and cards drawn mid-turn by effects. */
  energyGained: number;
  drawn: number;
  /** The most events one play produced. */
  chain: number;
}

/** Play one whole player turn with the pilot, then end it. */
export function pilotTurn(g0: Game): { game: Game; log: TurnLog; events: GameEvent[] } {
  let g = g0;
  const me = g.sides[0];
  const dead = !me.hand.some((c) => !whyNot(g, 0, c.uid, me.hand.find((x) => x.uid !== c.uid)?.uid));
  const log: TurnLog = { round: g.round, plays: 0, triggered: 0, dead, energyGained: 0, drawn: 0, chain: 0 };
  const powers = new Set<string>();
  const all: GameEvent[] = [];
  for (let guard = 0; guard < 500 && !g.over; guard++) {
    const pick = choose(g);
    if (!pick) break;
    const r = play(g, pick.uid, pick.chosen);
    if (r.error) break;
    g = r.game;
    log.plays++;
    log.chain = Math.max(log.chain, r.events.length);
    for (const e of r.events) {
      if (e.kind === 'trigger' && e.actor === 0 && e.source) powers.add(e.source.id);
      if (e.kind === 'energy' && e.actor === 0) log.energyGained += e.amount ?? 0;
      if (e.kind === 'draw' && e.actor === 0) log.drawn++;
    }
    all.push(...r.events);
  }
  log.triggered = powers.size;
  if (!g.over) {
    const r = endPlayerTurn(g);
    g = r.game;
    all.push(...r.events);
  }
  return { game: g, log, events: all };
}
