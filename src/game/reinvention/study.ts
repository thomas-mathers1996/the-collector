import { CARDS } from '../../content/cards';
import { nextFloat, nextInt, nextUint32 } from '../../engine';
import { ECONOMY } from '../../meta';
import { basics, scenario, scenarios, choose, prepare } from '../lab/planner';
import {
  start,
  finished,
  deal,
  settle as paired,
  reveal,
  visible,
  standard,
  type Pair,
  type Side,
} from '../lab/simultaneous';
import { begin, botPlan, automate, revise, settle, type Policy, deck, decks } from './duel';
import { other, seats } from './whole';
function duel(
  lists: Pair<string[]>,
  seed: number,
  mode: Policy | 'paired' | 'off' = 'flex',
  reverse = false,
) {
  const rng = [seed, seed ^ 0x9e3779b9] as const;
  const s: Pair<Side> = [start(lists[0], rng[reverse ? 1 : 0]), start(lists[1], rng[reverse ? 0 : 1])];
  let rounds = 0,
    used = 0,
    saved = 0,
    late = 0,
    cancel = 0,
    peak = 0,
    draws = 0,
    full = 0;
  let bonus: Pair<number> = [0, 0];
  while (!finished(s) && rounds < 60) {
    rounds++;
    if (mode === 'paired') {
      for (const a of seats) deal(s[a], rounds, standard);
      const x = prepare(s[0], s[1], 'Adaptive'),
        y = prepare(s[1], s[0], 'Adaptive');
      const l = reveal(x, choose(x, 'Adaptive'), standard),
        r = reveal(y, choose(y, 'Adaptive'), standard);
      paired(s, [l, r], [choose(x, 'Adaptive', l, visible(y, r)), choose(y, 'Adaptive', r, visible(x, l))]);
      continue;
    }
    begin(s, rounds, bonus);
    if (s[0].energy === 8) late = 1;
    const c = [botPlan(s[0], s[1], mode === 'off' ? 'flex' : mode), botPlan(s[1], s[0], 'flex')] as const;
    if (mode !== 'off') {
      for (const a of seats) automate(c[a], c[other(a)], true);
      for (const a of seats) revise(c[a], c[other(a)]);
    }
    saved += Number(c[0].v.energy > c[0].l.limit);
    used += Number(c[0].used.length > 0);
    cancel += Number(c[0].used.some((r) => r.id === 'shatter'));
    draws += c[0].v.extra;
    full += Number(c[0].plan.length + c[0].used.length === c[0].v.hand.length);
    const result = settle(s, [c[0], c[1]], false);
    peak = Math.max(peak, ...result.hits);
    bonus = [result.sums[0].bonus, result.sums[1].bonus];
  }
  return {
    win: Number(s[0].hp > 0 && !s[1].hp),
    draw: Number((s[0].hp === 0) === (s[1].hp === 0)),
    stall: Number(!finished(s)),
    rounds,
    used,
    saved,
    late,
    cancel,
    peak,
    draws,
    full,
  };
}
type Row = ReturnType<typeof duel>;
function report(name: string, rows: Row[], base?: Row[]) {
  const sum = (k: keyof Row) => rows.reduce((n, x) => n + x[k], 0);
  const sorted = rows.map((x) => x.rounds).sort((a, b) => a - b);
  console.log(
    JSON.stringify({
      name,
      n: rows.length,
      wins: sum('win'),
      draw: sum('draw'),
      stall: sum('stall'),
      rounds: sum('rounds'),
      median: sorted[Math.floor(rows.length / 2)],
      p95: sorted[Math.floor(rows.length * 0.95)],
      used: sum('used'),
      saved: sum('saved'),
      late: sum('late'),
      cancel: sum('cancel'),
      peak: Math.max(...rows.map((x) => x.peak)),
      draws: sum('draws'),
      full: sum('full'),
      changed: base && rows.filter((x, i) => x.win !== base[i]?.win || x.draw !== base[i].draw).length,
    }),
  );
}
function at<T>(list: T[], i: number): T {
  const v = list[i % list.length];
  if (v === undefined) throw Error('Empty');
  return v;
}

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
    return list.map((f) => duel([[...basics, ...trio, ...f.picks], f.rival], f.seed));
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

if (process.argv[2] === 'screen') screen(3);
else {
  const names = Object.keys(decks);
  const fixtures = Array.from(
    { length: 720 },
    (_, i) => [deck(at(names, i)), deck(at(names, Math.floor(i / 4)))] as Pair<string[]>,
  );
  const baseline = fixtures.map((d, i) => duel(d, i + 1));
  report('flex', baseline);
  for (const variant of ['off', 'commit', 'save', 'paired'] as const)
    report(
      variant,
      fixtures.map((d, i) => duel(d, i + 1, variant)),
      baseline,
    );
  const flipped = fixtures.map(([a, b], i) => duel([b, a], i + 1, 'flex', true));
  if (flipped.some((x, i) => x.win + x.draw + Number(baseline[i]?.win) !== 1 || x.draw !== baseline[i]?.draw))
    throw Error('Seat mismatch');
  report('reverse', flipped);
  for (const name of Object.keys(scenarios))
    report(
      name,
      fixtures.map((d, i) => duel([scenario(name), d[1]], i + 1)),
    );
}
