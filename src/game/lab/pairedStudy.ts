/** npm exec -- tsx src/game/lab/pairedStudy.ts [screen|compare] [samples] */
import { CARDS } from '../../content/cards';
import { nextFloat, nextInt, nextUint32 } from '../../engine';
import { ECONOMY } from '../../meta';
import { basics, choose, prepare, scenario, scenarios, styles, type Style } from './planner';
import {
  deal,
  finished,
  reveal,
  settle,
  standard,
  start,
  visible,
  type Options,
  type Pair,
  type Side,
} from './simultaneous';

function duel(decks: Pair<string[]>, bots: Pair<Style>, seed: number, o: Options, mirror = false) {
  const rng: Pair<number> = [seed, seed ^ 0x9e3779b9];
  const sides: Pair<Side> = [start(decks[0], rng[mirror ? 1 : 0]), start(decks[1], rng[mirror ? 0 : 1])];
  let eligible = 0,
    changes = 0,
    extra = 0,
    full = 0,
    unspent = 0,
    round = 0,
    maxHand = 0,
    all = 0,
    late = 0;
  while (!finished(sides) && round < 60) {
    round++;
    for (const s of sides) deal(s, round, o);
    const [a, b] = sides;
    if (a.energy === 8) late = 1;
    const x = prepare(a, b, bots[0]),
      y = prepare(b, a, bots[1]);
    const l = reveal(x, choose(x, bots[0]), o),
      r = reveal(y, choose(y, bots[1]), o);
    const p = choose(x, bots[0], l, visible(y, r)),
      q = choose(y, bots[1], r, visible(x, l));
    for (const [v, k, f] of [
      [x, l, p],
      [y, r, q],
    ] as const) {
      if (!k.full || (o.reaction === 'move' && k.original.length > 1)) eligible++;
      if (k.original.join() !== f.join()) changes++;
      extra += v.extra;
      full += Number(k.full);
      unspent += v.energy - k.limit;
      maxHand = Math.max(maxHand, v.hand.length + v.draws.length);
      all += Number(f.length === v.hand.length);
    }
    settle(sides, [l, r], [p, q]);
  }
  const [a, b] = sides;
  return {
    win: Number(a.hp > 0 && !b.hp),
    draw: Number(a.hp > 0 === b.hp > 0),
    stall: Number(!finished(sides)),
    round,
    eligible,
    changes,
    extra,
    full,
    unspent,
    maxHand,
    all,
    late,
  };
}
type Result = ReturnType<typeof duel>;
function report(name: string, rows: Result[], control?: Result[]) {
  const sum = (k: keyof Result) => rows.reduce((n, x) => n + x[k], 0);
  const rounds = rows.map((x) => x.round).sort((a, b) => a - b);
  const n = rows.length;
  console.log(
    JSON.stringify({
      name,
      n,
      wins: sum('win'),
      draws: sum('draw'),
      stalls: sum('stall'),
      median: rounds[Math.floor(n / 2)],
      p95: rounds[Math.floor(n * 0.95)],
      reached8: sum('late'),
      rounds: sum('round'),
      eligible: sum('eligible'),
      changed: sum('changes'),
      extra: sum('extra'),
      locked: sum('full'),
      unused: sum('unspent'),
      all: sum('all'),
      largest: Math.max(...rows.map((x) => x.maxHand)),
      outcomesChanged:
        control && rows.filter((x, i) => x.win !== control[i]?.win || x.draw !== control[i].draw).length,
    }),
  );
}
const names = Object.keys(scenarios);
function at<T>(list: T[], i: number): T {
  const v = list[i % list.length];
  if (v === undefined) throw Error('Empty');
  return v;
}
function compare(n: number) {
  function batch(o: Options, draw = false) {
    const rows: Result[] = [];
    for (let i = 0; i < n; i++) {
      const a = draw ? 'Draw' : at(names, i),
        b = at(names, Math.floor(i / names.length));
      const bots: Pair<Style> = [draw ? 'Draw' : 'Adaptive', 'Adaptive'];
      const decks: Pair<string[]> = [scenario(a), scenario(b)];
      rows.push(duel(decks, bots, i + 1, o), duel([decks[1], decks[0]], [bots[1], bots[0]], i + 1, o, true));
    }
    return rows;
  }
  const base = batch({ ...standard, reaction: 'off' });
  report('off', base);
  for (const reaction of ['move', 'fixed'] as const) report(reaction, batch({ ...standard, reaction }), base);
  for (const ramp of ['slow', 'fast'] as const) report(ramp, batch({ ...standard, ramp }));
  for (const exposure of ['none', 'light', 'moderate', 'heavy'] as const)
    report(
      'Draw ' + exposure,
      batch({ ...standard, exposure }, true).filter((_, i) => i % 2 === 0),
    );
  for (const bot of styles)
    report(
      bot,
      Array.from({ length: n }, (_, i) =>
        duel([scenario(at(names, i)), scenario(at(names, i))], [bot, 'Adaptive'], i + 1, standard),
      ),
    );
}
// Both seats grow from 10 to 14 cards. Each pack pick samples a uniform slot.
function schedule(seed: number, n: number) {
  const pool = CARDS.filter((c) => !basics.includes(c.id));
  let rng = seed;
  function next() {
    const [value, state] = nextUint32(rng);
    rng = state;
    return value;
  }
  return Array.from({ length: n }, () => {
    const picks: string[] = [];
    return ['Balanced', 'Fortress', 'Burst', 'Combo', 'Poison'].map((name, i) => {
      const slot = nextInt(next(), 5)[0];
      const rarity =
        slot < 3 ? 'common' : slot === 4 && nextFloat(next())[0] < ECONOMY.rareChance ? 'rare' : 'uncommon';
      const options = pool.filter((c) => c.rarity === rarity);
      picks.push(at(options, nextInt(next(), options.length)[0]).id);
      const rival = scenario(name).slice(0, 10 + i);
      while (rival.length < 10 + i) rival.push(at(pool, nextInt(next(), pool.length)[0]).id);
      return { picks: [...picks], rival, seed: next() };
    });
  }).flat();
}
function screen(n: number) {
  const fixtures = schedule(1, n),
    fresh = schedule(824858, 40);
  function run(trio: string[], list: typeof fixtures) {
    return list.map((f) =>
      duel([[...basics, ...trio, ...f.picks], f.rival], ['Adaptive', 'Adaptive'], f.seed, standard),
    );
  }
  const scores = [];
  for (const [i, a] of CARDS.entries())
    for (const [j, b] of CARDS.entries()) {
      if (j <= i) continue;
      for (const c of CARDS.slice(j + 1)) {
        const trio = [a.id, b.id, c.id],
          rows = run(trio, fixtures);
        scores.push({
          trio,
          wins: rows.reduce((s, x) => s + x.win, 0),
          stalls: rows.reduce((s, x) => s + x.stall, 0),
        });
      }
    }
  scores.sort((a, b) => b.wins - a.wins);
  console.log(JSON.stringify(scores));
  for (const trio of [
    ...scores.slice(0, 5).map((s) => s.trio),
    ['spore_engine', 'iron_memory', 'resonance'],
    ['deep_breath', 'arcane_note', 'echo_pulse'],
    ['spore_engine', 'venom_needle', 'bitter_brew'],
    ['grow', 'haymaker', 'heavy_swing'],
  ])
    report(trio.join(' '), run(trio, fresh));
}
if (process.argv[2] === 'selective') {
  for (const deck of ['Draw', 'Combo'])
    for (const pilot of ['Adaptive', 'Draw'] as const)
      for (const exposure of ['none', 'light', 'moderate', 'heavy'] as const)
        report(
          [deck, pilot, exposure].join(' '),
          Array.from({ length: 720 }, (_, i) =>
            duel(
              [scenario(deck), scenario(at(names, Math.floor(i / names.length)))],
              [pilot, 'Adaptive'],
              i + 1,
              { ...standard, exposure },
            ),
          ),
        );
} else if (process.argv[2] === 'screen') screen(Number(process.argv[3] ?? 3));
else compare(Number(process.argv[3] ?? 360));
