// Brief 005 study harness: Enemy Intent with Whole or Sequence resolution. Pure and seeded
// (no Phaser, no Math.random). Seat 0 is the player (sees the intent), seat 1 the enemy
// (commits first, sees nothing of the player). Both use the same planner from intent.ts.
import { finished, remaining, start, type Board, type Pair, type Side, type View } from '../lab/simultaneous';
import { drawCount, getCard } from '../reinvention/planning';
import { begin, deck, energyFor } from '../reinvention/duel';
import {
  clash,
  cleanup,
  drawPolicy,
  enemyCommit,
  enemyStack,
  expose,
  knownDraws,
  plan,
  playerStack,
  readIntent,
  value,
  INFOS,
  type Commitment,
  type Info,
  type IntentSetup,
} from '../reinvention/intent';
import { resolveSequence, type Stack } from '../reinvention/sequence';
import { seats } from '../reinvention/whole';

export interface Options {
  keepOne?: boolean;
  /** Plan the same decision state under all three redactions (choice vs order counts). */
  compare?: boolean;
  /** Replay both chosen stacks under the other resolution (timing alone). */
  replay?: boolean;
}
export interface RoundLog {
  round: number;
  plan: string[];
  enemy: string[];
  /** Same state planned under Hidden, Partial and Full (only with `compare`). */
  byInfo?: Record<Info, string[]>;
  /** Cards and committed energy that never resolved because combat ended first. */
  skipped: Pair<number>;
  skippedEnergy: Pair<number>;
  /** Fixed-stack replay under the other resolution: did the round end differently? */
  replay?: { same: boolean; ko: boolean; swing: number };
  /** The player's plan holds an attack and a defence card; which came first. */
  first?: 'attack' | 'defence';
  /** Same cards, attacks first vs defences first, against the real enemy stack (Sequence). */
  order?: 'attack' | 'defence' | 'equal';
}
export interface GameLog {
  names: Pair<string>;
  seed: number;
  outcome: 'win' | 'draw' | 'loss';
  /** How a mutual knockout happened: in a pair (direct) or at the poison tick. */
  doubleKo?: 'direct' | 'poison';
  safetyStop: boolean;
  rounds: number;
  peak: number;
  meteor: { drawn: boolean; affordable: boolean; committed: boolean; executed: boolean };
  log: RoundLog[];
}

const defence = (id: string) => getCard(id).effects.some((e) => e.op === 'shield');
const attack = (id: string) => getCard(id).type === 'attack' && !defence(id);
const cost = (ids: string[]) => ids.reduce((n, id) => n + getCard(id).cost, 0);

/** The player's decision: plan against the shown intent, under the given redaction. */
export function decide(v: View, enemy: Commitment, info: Info, setup: IntentSetup) {
  const shown = expose(enemy.stack, info);
  return plan(v, readIntent(shown), { seen: shown, foeDraws: knownDraws(shown).known }, setup);
}
function classify(a: string[], b: string[]) {
  if (a.join() === b.join()) return 'same';
  return [...a].sort().join() === [...b].sort().join() ? 'order' : 'cards';
}
export { classify };

export function play(names: Pair<string>, seed: number, setup: IntentSetup, o: Options = {}): GameLog {
  const sides: Pair<Side> = [start(deck(names[0]), seed), start(deck(names[1]), seed ^ 0x9e3779b9)];
  for (const s of sides) s.hp = setup.maxHp;
  const log: RoundLog[] = [];
  const meteor = { drawn: false, affordable: false, committed: false, executed: false };
  let round = 0,
    peak = 0,
    doubleKo: GameLog['doubleKo'];
  while (!finished(sides) && round < 60) {
    begin(sides, ++round, [0, 0], 'standard');
    const enemy = enemyCommit(sides[1], sides[0], round, setup);
    const v = drawPolicy(sides[0], sides[1]);
    peak = Math.max(peak, v.energy + cost(v.draws));
    const p = decide(v, enemy, setup.info, setup);
    const entry: RoundLog = {
      round,
      plan: p,
      enemy: [...enemy.stack],
      skipped: [0, 0],
      skippedEnergy: [0, 0],
    };
    if (o.compare) {
      const byInfo = {} as Record<Info, string[]>;
      for (const info of INFOS) byInfo[info] = info === setup.info ? p : decide(v, enemy, info, setup);
      entry.byInfo = byInfo;
    }
    if (v.hand.includes('meteor_strike')) {
      meteor.drawn = true;
      if (v.energy >= getCard('meteor_strike').cost) meteor.affordable = true;
      if (p.includes('meteor_strike')) meteor.committed = true;
    }
    const shown = expose(enemy.stack, setup.info);
    const stacks: Pair<Stack> = [playerStack(v, p, shown, enemy), enemyStack(enemy, v)];
    const before: Pair<Board> = [
      { ...sides[0], powers: [...sides[0].powers] },
      { ...sides[1], powers: [...sides[1].powers] },
    ];
    const r = clash(before, stacks, setup, false);
    for (const a of seats) {
      entry.skipped[a] = r.skipped[a].length;
      entry.skippedEnergy[a] = cost(r.skipped[a].filter((id) => !drawCount(id)));
    }
    if (p.includes('meteor_strike') && !r.skipped[0].includes('meteor_strike')) meteor.executed = true;
    if (o.replay) {
      const otherRes = clash(
        before,
        stacks,
        { ...setup, resolution: setup.resolution === 'whole' ? 'sequence' : 'whole' },
        false,
      );
      const ko = (b: Pair<Board>) => (b[0].hp <= 0 ? 1 : 0) + (b[1].hp <= 0 ? 2 : 0);
      const swing = (b: Pair<Board>) => b[0].hp - b[1].hp;
      entry.replay = {
        same: seats.every(
          (a) => r.after[a].hp === otherRes.after[a].hp && r.after[a].shield === otherRes.after[a].shield,
        ),
        ko: ko(r.after) !== ko(otherRes.after),
        swing: swing(otherRes.after) - swing(r.after),
      };
    }
    const atk = p.filter(attack),
      def = p.filter((id) => defence(id));
    if (atk.length && def.length) {
      entry.first = attack(p.find((id) => attack(id) || defence(id)) ?? '') ? 'attack' : 'defence';
      if (setup.resolution === 'sequence') {
        const rest = p.filter((id) => !attack(id) && !defence(id));
        const score = (q: string[]) =>
          value(
            before,
            resolveSequence(before, [{ ...stacks[0], cards: [...v.draws, ...q] }, stacks[1]], setup.maxHp)
              .after,
            v.energy,
            q.length,
          );
        const a = score([...atk, ...def, ...rest]),
          d = score([...def, ...atk, ...rest]);
        entry.order = a > d ? 'attack' : d > a ? 'defence' : 'equal';
      }
    }
    log.push(entry);
    const eligible = remaining(v.hand, p) ?? [];
    const keep = (ids: string[]) =>
      o.keepOne ? [...ids].sort((x, y) => getCard(y).cost - getCard(x).cost)[0] : undefined;
    const enemySpare = remaining(enemy.v.hand, enemy.stack.slice(enemy.v.draws.length)) ?? [];
    cleanup(sides, r.after, [keep(eligible), keep(enemySpare)]);
    if (r.after[0].hp <= 0 && r.after[1].hp <= 0)
      doubleKo =
        r.kind === 'sequence'
          ? r.result.ended === 'ko'
            ? 'direct'
            : 'poison'
          : seats.every((a) => before[a].hp + r.result.healed[a] - r.result.hits[a] <= 0)
            ? 'direct'
            : 'poison';
  }
  const [me, foe] = sides;
  return {
    names,
    seed,
    outcome: me.hp > 0 && foe.hp <= 0 ? 'win' : foe.hp > 0 && me.hp <= 0 ? 'loss' : 'draw',
    ...(doubleKo ? { doubleKo } : {}),
    safetyStop: !finished(sides),
    rounds: round,
    peak,
    meteor,
    log,
  };
}

const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? 0;
};
export function summary(games: GameLog[]) {
  const rounds = games.flatMap((g) => g.log);
  const count = (f: (x: RoundLog) => boolean) => rounds.filter(f).length;
  return {
    n: games.length,
    win: games.filter((g) => g.outcome === 'win').length,
    draw: games.filter((g) => g.outcome === 'draw').length,
    loss: games.filter((g) => g.outcome === 'loss').length,
    direct: games.filter((g) => g.doubleKo === 'direct').length,
    poison: games.filter((g) => g.doubleKo === 'poison').length,
    safety: games.filter((g) => g.safetyStop).length,
    median: quantile(
      games.map((g) => g.rounds),
      0.5,
    ),
    p90: quantile(
      games.map((g) => g.rounds),
      0.9,
    ),
    reach6: games.filter((g) => g.peak >= 6).length,
    reach8: games.filter((g) => g.peak >= 8).length,
    rounds: rounds.length,
    skippedRounds: count((x) => x.skipped[0] + x.skipped[1] > 0),
    skippedCards: rounds.reduce((n, x) => n + x.skipped[0] + x.skipped[1], 0),
    skippedEnergy: rounds.reduce((n, x) => n + x.skippedEnergy[0] + x.skippedEnergy[1], 0),
    mixed: count((x) => !!x.first),
    attackFirst: count((x) => x.first === 'attack'),
    orderAttack: count((x) => x.order === 'attack'),
    orderDefence: count((x) => x.order === 'defence'),
    orderEqual: count((x) => x.order === 'equal'),
    replayed: count((x) => !!x.replay),
    replayDiffer: count((x) => !!x.replay && !x.replay.same),
    replayKo: count((x) => !!x.replay?.ko),
    replaySwing: rounds.reduce((n, x) => n + (x.replay?.swing ?? 0), 0),
    meteor: {
      drawn: games.filter((g) => g.meteor.drawn).length,
      affordable: games.filter((g) => g.meteor.affordable).length,
      committed: games.filter((g) => g.meteor.committed).length,
      executed: games.filter((g) => g.meteor.executed).length,
    },
  };
}
/** How often the redaction changed the plan from the same decision state. */
export function infoEffect(games: GameLog[], a: Info, b: Info) {
  const states = games.flatMap((g) => g.log).filter((x) => x.byInfo);
  const tally = { states: states.length, same: 0, order: 0, cards: 0 };
  for (const x of states) tally[classify(x.byInfo?.[a] ?? [], x.byInfo?.[b] ?? [])]++;
  return tally;
}
export { energyFor };
