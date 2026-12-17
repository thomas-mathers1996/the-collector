// Brief 003 study runner. Prints Markdown tables. Run:
//   npx tsx src/game/practice/responseStudyRun.ts
// Study only: it reads the practice rules and changes nothing in the game.
import { finished, start, view, type Pair, type Side } from '../lab/simultaneous';
import { getCard, legal } from '../reinvention/planning';
import { automate, begin, botPlan, commit, deck, decks, revise, settle } from '../reinvention/duel';
import { other, resolveRound, seats, turn, type Commit } from '../reinvention/whole';
import {
  ANSWERS,
  ARMS,
  DECKS,
  RESPONSES,
  candidates,
  draws,
  duel,
  fixtures,
  playRound,
  tally,
  trainPrior,
  type Arm,
  type Game,
  type Prior,
  type Tally,
} from './responseStudy';

const out: string[] = [];
const say = (line = '') => out.push(line);
const row = (cells: (string | number)[]) => say('| ' + cells.join(' | ') + ' |');
const head = (cells: string[]) => {
  row(cells);
  row(cells.map(() => '---'));
};
const pct = (a: number, b: number) => (b ? `${a} / ${b} (${Math.round((100 * a) / b)}%)` : `0 / 0`);
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const SEEDS = Array.from({ length: 45 }, (_, i) => i + 1);
const TRAIN = Array.from({ length: 45 }, (_, i) => i + 101);
const name = (id: string) => getCard(id).name;

// ---- 0. Reproduce the published flexible baseline (study.ts fixtures) --------
{
  const prior: Prior = {};
  const order = Object.keys(decks);
  const games = Array.from({ length: 720 }, (_, i) =>
    duel([order[i % 4] ?? 'Workshop', order[Math.floor(i / 4) % 4] ?? 'Workshop'], i + 1, 'flex', prior),
  );
  const wins = games.filter((g) => g.outcome === 'win').length;
  const draws = games.filter((g) => g.outcome === 'draw').length;
  say('## 0 · Baseline reproduction');
  say();
  say(
    `study.ts fixtures (seat-one deck i mod 4, rival floor(i/4) mod 4, seed i+1, 720 games), flexible pilot: ` +
      `${wins} wins, ${draws} draws, ${games.reduce((n, g) => n + g.rounds, 0)} rounds. Published: 184 wins, 352 draws, 3,009 rounds.`,
  );
  say();
}

// ---- B. Arms ---------------------------------------------------------------
const prior = trainPrior(TRAIN);
say('## B · Prior from training seeds 101–145 (flexible pilots, revealed cards only)');
say();
head(['Rival deck', ...ANSWERS.map(name)]);
for (const d of DECKS)
  row([
    d,
    ...ANSWERS.map((id) => {
      const p = prior[d]?.[id];
      return p ? `${Math.round(p.chance * 100)}% × ${p.value.toFixed(1)}` : '–';
    }),
  ]);
say();
say(
  'Chance a revealed target exists × mean printed value of the best one (damage stopped, shield cancelled ×0.92, copied value, poison ×2).',
);
say();

const games: Record<Arm, Game[]> = { spend: [], flex: [], matched: [], hold: [] };
const tallies: Record<Arm, Tally> = { spend: tally(), flex: tally(), matched: tally(), hold: tally() };
const list = fixtures(SEEDS);
for (const arm of ARMS)
  for (const f of list) games[arm].push(duel(f.names, f.seed, arm, prior, tallies[arm]));

const label: Record<Arm, string> = {
  spend: '1 Spend-first (study search)',
  flex: '2 Flexible pilot (existing decide, contextual)',
  matched: '2b Flexible score, study search',
  hold: '3 Selective hold (study search)',
};
say('## B · Arms, seat one vs the flexible rival, 16 matchups × seeds 1–45 (720 games each)');
say();
head([
  'Arm',
  'W / D / L',
  'Double KO',
  'Safety stops',
  'Median rounds',
  'Reached 6 / 8 energy',
  'Changed vs arm 2',
]);
for (const arm of ARMS) {
  const g = games[arm];
  const count = (o: string) => g.filter((x) => x.outcome === o).length;
  const changed = g.filter((x, i) => x.outcome !== games.flex[i]?.outcome);
  const moves = ['win', 'draw', 'loss']
    .flatMap((a) => ['win', 'draw', 'loss'].map((b) => [a, b] as const))
    .filter(([a, b]) => a !== b)
    .map(
      ([a, b]) =>
        [
          a,
          b,
          changed.filter((x, i) => games.flex[g.indexOf(x)]?.outcome === a && x.outcome === b && i >= 0)
            .length,
        ] as const,
    )
    .filter(([, , n]) => n)
    .map(([a, b, n]) => `${a}→${b} ${n}`)
    .join(', ');
  row([
    label[arm],
    `${count('win')} / ${count('draw')} / ${count('loss')}`,
    g.filter((x) => x.doubleKo).length,
    g.filter((x) => x.safetyStop).length,
    median(g.map((x) => x.rounds)),
    `${g.filter((x) => x.reached6).length} / ${g.filter((x) => x.reached8).length}`,
    arm === 'flex' ? '—' : `${changed.length}${moves ? ` (${moves})` : ''}`,
  ]);
}
say();
say(
  'Outcome changes are listed as flexible-pilot result → this arm. Draws are double knockouts unless a safety stop is listed.',
);
say();

say("### Where seat one's energy and cards went (rounds)");
say();
head([
  'Arm',
  'Rounds',
  'Hand emptied',
  'Energy exhausted',
  'Both',
  'Reserve left',
  '… no affordable response',
  '… response, no target',
  '… legal pass',
  'Reserve chosen (could spend)',
  'Reserve forced (nothing fit)',
  'Ordinary revisions',
  'Draw responses spent as draws',
]);
for (const arm of ARMS) {
  const t = tallies[arm];
  row([
    label[arm],
    t.rounds,
    pct(t.emptyHand, t.rounds),
    pct(t.zeroEnergy, t.rounds),
    t.bothSpent,
    pct(t.reserveLeft, t.rounds),
    t.noResponse,
    t.noTarget,
    t.legalPass,
    t.voluntary,
    t.forced,
    t.revised,
    t.drawResponse,
  ]);
}
say();
const h = tallies.hold;
say(
  `Selective hold planned a hold in ${pct(h.heldPlanned, h.rounds)} rounds; a target for the held answer then showed in ${pct(h.heldTargetFound, h.heldPlanned)}.`,
);
say();

for (const arm of ['flex', 'hold', 'spend'] as const) {
  say(`### Per response, ${label[arm]}`);
  say();
  head([
    'Card',
    'In hand (rounds)',
    'Held with energy',
    'Legal target after reveal',
    'Activated',
    'Changed the impact',
  ]);
  for (const id of RESPONSES) {
    const k = tallies[arm].cards[id];
    if (!k) continue;
    row([name(id), k.available, k.heldEnough, k.legal, k.activated, k.meaningful]);
  }
  say();
}

// ---- C. Forks: spend the card or hold it, same pre-reveal state ------------
type Snapshot = { s: Pair<Side>; round: number; bonus: Pair<number> };
function trace(names: Pair<string>, seed: number): { snaps: Snapshot[]; game: Game } {
  const s: Pair<Side> = [start(deck(names[0]), seed), start(deck(names[1]), seed ^ 0x9e3779b9)];
  const snaps: Snapshot[] = [];
  let bonus: Pair<number> = [0, 0];
  let round = 0;
  while (!finished(s) && round < 60) {
    round++;
    snaps.push({ s: structuredClone(s), round, bonus: [...bonus] as Pair<number> });
    const { result } = playRound(s, round, bonus, 'flex', {}, names[1]);
    bonus = [result.sums[0].bonus, result.sums[1].bonus];
  }
  const a = s[0].hp,
    b = s[1].hp;
  return {
    snaps,
    game: {
      mine: names[0],
      foe: names[1],
      seed,
      outcome: a > 0 && !b ? 'win' : !a && b > 0 ? 'loss' : 'draw',
      doubleKo: !a && !b,
      safetyStop: !finished(s),
      rounds: round,
      reached6: false,
      reached8: false,
    },
  };
}
/** One round with a fixed seat-one plan, then both flexible pilots to the end. */
function fork(snap: Snapshot, plan: (v: ReturnType<typeof view>) => string[] | undefined) {
  const s = structuredClone(snap.s);
  begin(s, snap.round, snap.bonus);
  const v = draws(s[0], s[1]);
  const p = plan(v);
  if (!p || !legal(v, p)) return undefined;
  const c: Pair<Commit> = [commit(v, p), botPlan(s[1], s[0], 'flex')];
  for (const a of seats) automate(c[a], c[other(a)], true);
  for (const a of seats) revise(c[a], c[other(a)]);
  const used = c[0].used.map((r) => r.id);
  const shown = c[1].l.original;
  const r = settle(s, c, true);
  const roundHp: Pair<number> = [s[0].hp, s[1].hp];
  let bonus: Pair<number> = [r.sums[0].bonus, r.sums[1].bonus];
  let round = snap.round;
  while (!finished(s) && round < 60) {
    round++;
    const { result } = playRound(s, round, bonus, 'flex', {}, '');
    bonus = [result.sums[0].bonus, result.sums[1].bonus];
  }
  const outcome = s[0].hp > 0 && !s[1].hp ? 'win' : !s[0].hp && s[1].hp > 0 ? 'loss' : 'draw';
  return { plan: p, used, shown, roundHp, outcome, finalHp: [s[0].hp, s[1].hp] };
}
const rank: Record<string, number> = { loss: 0, draw: 1, win: 2 };
const bestWith = (v: ReturnType<typeof view>, keep: (p: string[]) => boolean) => {
  const scored = candidates(v)
    .filter(keep)
    .map((p) => ({ p, e: p.reduce((n, id) => n + getCard(id).cost, 0) }));
  // Strongest spend among the allowed plans: most energy, then most cards.
  scored.sort((a, b) => b.e - a.e || b.p.length - a.p.length);
  return scored[0]?.p;
};

say('## C · Forks: play the answer as an ordinary card, or hold it (hindsight, not a policy)');
say();
say(
  'Every flexible-pilot round where seat one held an answer card in hand at planning: the strongest plan that plays it ' +
    'versus the strongest plan that keeps it with enough energy. Both sides then revise from their own view; the rest of the duel uses the flexible pilots on the same random streams.',
);
say();
const forkStats: Record<
  string,
  {
    forks: number;
    better: number;
    worse: number;
    same: number;
    roundBetter: number;
    roundWorse: number;
    targetFound: number;
  }
> = {};
const examples: string[] = [];
for (const f of list) {
  const { snaps } = trace(f.names, f.seed);
  for (const snap of snaps) {
    const probe = structuredClone(snap.s);
    begin(probe, snap.round, snap.bonus);
    const v0 = draws(probe[0], probe[1]);
    for (const id of ANSWERS) {
      if (!v0.hand.includes(id)) continue;
      const cost = getCard(id).cost;
      const play = fork(snap, (v) => bestWith(v, (p) => p.includes(id)));
      const hold = fork(snap, (v) =>
        bestWith(v, (p) => !p.includes(id) && v.energy - p.reduce((n, x) => n + getCard(x).cost, 0) >= cost),
      );
      if (!play || !hold) continue;
      const k = (forkStats[id] ??= {
        forks: 0,
        better: 0,
        worse: 0,
        same: 0,
        roundBetter: 0,
        roundWorse: 0,
        targetFound: 0,
      });
      k.forks++;
      if (hold.used.includes(id)) k.targetFound++;
      const swing = (x: typeof play) => x.roundHp[0] - x.roundHp[1];
      if (swing(hold) > swing(play)) k.roundBetter++;
      if (swing(hold) < swing(play)) k.roundWorse++;
      const d = (rank[hold.outcome] ?? 0) - (rank[play.outcome] ?? 0);
      if (d > 0) k.better++;
      else if (d < 0) k.worse++;
      else k.same++;
      if (d !== 0 && examples.length < 6)
        examples.push(
          `${f.names[0]} vs ${f.names[1]}, seed ${f.seed}, round ${snap.round}, ${name(id)}: play [${play.plan.map(name).join(', ')}] → ${play.outcome}; ` +
            `hold [${hold.plan.map(name).join(', ')}]${hold.used.includes(id) ? ' and used it' : ', no target'} → ${hold.outcome}.`,
        );
    }
  }
}
head([
  'Answer',
  'Forks',
  'Held answer found a target',
  'Round swing better / worse',
  'Duel better / same / worse when held',
]);
for (const id of ANSWERS) {
  const k = forkStats[id];
  if (!k) continue;
  row([
    name(id),
    k.forks,
    pct(k.targetFound, k.forks),
    `${k.roundBetter} / ${k.roundWorse}`,
    `${k.better} / ${k.same} / ${k.worse}`,
  ]);
}
say();
say(
  'Round swing is (my HP − rival HP) after that round. Selection bias: forks only exist where both plans were legal, and the rest of each duel is played by the same imperfect pilots.',
);
say();
say('Examples where holding changed the duel:');
say();
for (const e of examples) say('- ' + e);
say();

// Guided seed 37, round 1.
{
  const { snaps } = trace(['Workshop', 'Fortress'], 37);
  const snap = snaps[0];
  if (snap) {
    const a = fork(snap, () => ['heavy_swing', 'stonewall']);
    const b = fork(snap, () => ['heavy_swing']);
    say('### Guided seed 37, round 1 (Workshop vs Fortress)');
    say();
    head(['Plan', 'Responses used', 'HP after round 1 (me / Oliver)', 'Duel']);
    if (a)
      row([
        'Heavy Swing + Stonewall as shield',
        a.used.map(name).join(', ') || '–',
        a.roundHp.join(' / '),
        a.outcome,
      ]);
    if (b)
      row([
        'Heavy Swing, hold Stonewall',
        b.used.map(name).join(', ') || '–',
        b.roundHp.join(' / '),
        b.outcome,
      ]);
    say();
  }
}

// Shatter against an ordinary shield and a shield combo, built directly.
{
  const empty = () => start([], 1);
  const cases: { label: string; rival: string[] }[] = [
    { label: 'Guard Up', rival: ['guard_up'] },
    { label: 'Guard Up + Ramplate (combo)', rival: ['guard_up', 'ramplate'] },
    { label: 'Stonewall + Ramplate (combo)', rival: ['stonewall', 'ramplate'] },
  ];
  say('### Shatter against shields (my Heavy Swing; rival plays the listed cards)');
  say();
  head([
    'Rival plays',
    'No answer: HP lost me / rival',
    'Shatter react on first shield',
    'Shatter played as an ordinary card',
    'Guard Up as my own shield',
  ]);
  for (const c of cases) {
    const run = (mine: string[], replies: { id: string; target: number }[]) => {
      const r = resolveRound(
        [empty(), empty()],
        [
          { cards: mine, replies },
          { cards: c.rival, replies: [] },
        ],
        false,
      );
      return `${40 - r.after[0].hp} / ${40 - r.after[1].hp}`;
    };
    row([
      c.label,
      run(['heavy_swing'], []),
      run(['heavy_swing'], [{ id: 'shatter', target: 0 }]),
      run(['heavy_swing', 'shatter'], []),
      run(['heavy_swing', 'guard_up'], []),
    ]);
  }
  say();
}

// ---- Double knockouts: was any sampled final-round alternative survivable? --
{
  let doubles = 0,
    survivable = 0,
    byAnswer = 0,
    alternatives = 0;
  for (const f of list) {
    const { snaps, game } = trace(f.names, f.seed);
    if (!game.doubleKo) continue;
    doubles++;
    const snap = snaps[snaps.length - 1];
    if (!snap) continue;
    const probe = structuredClone(snap.s);
    begin(probe, snap.round, snap.bonus);
    const plans = candidates(draws(probe[0], probe[1]));
    let alive = false,
      viaAnswer = false;
    for (const p of plans) {
      alternatives++;
      const s = structuredClone(snap.s);
      begin(s, snap.round, snap.bonus);
      const v = draws(s[0], s[1]);
      const c: Pair<Commit> = [commit(v, p), botPlan(s[1], s[0], 'flex')];
      for (const a of seats) automate(c[a], c[other(a)], true);
      for (const a of seats) revise(c[a], c[other(a)]);
      const answered = c[0].used.some((r) => (ANSWERS as readonly string[]).includes(r.id));
      settle(s, c, false);
      if (s[0].hp > 0) {
        alive = true;
        if (answered) viaAnswer = true;
      }
    }
    if (alive) survivable++;
    if (viaAnswer) byAnswer++;
  }
  say('## Double knockouts in the flexible arm');
  say();
  say(
    `${doubles} double knockouts. In ${pct(survivable, doubles)} at least one legal final-round plan (of ${alternatives} sampled, every legal plan) left seat one alive; ` +
      `in ${pct(byAnswer, doubles)} a surviving plan also used an answer (Stonewall, Shatter, Counterpoint or Antidote). Survival here means seat one still had health; the rival may also survive.`,
  );
  say();
}

// ---- Secondary: Burst vs Finisher against Fortress ---------------------------
{
  say('## Secondary · Burst vs Finisher against Fortress, seeds 1–45, flexible pilots');
  say();
  let drawn = 0,
    affordable = 0,
    used = 0,
    changed = 0;
  const results: Record<string, number> = {};
  for (const seed of SEEDS) {
    const burst = duel(['Burst', 'Fortress'], seed, 'flex', {});
    const s: Pair<Side> = [start(deck('Finisher'), seed), start(deck('Fortress'), seed ^ 0x9e3779b9)];
    let bonus: Pair<number> = [0, 0];
    let round = 0,
      seen = false,
      could = false,
      played = false;
    while (!finished(s) && round < 60) {
      round++;
      const before = structuredClone(s);
      begin(before, round, bonus);
      const v = view(before[0], before[1]);
      if (v.hand.includes('meteor_strike')) {
        seen = true;
        if (legal(v, ['meteor_strike'])) could = true;
      }
      const { result, commits } = playRound(s, round, bonus, 'flex', {}, 'Fortress');
      if (turn(commits[0]).cards.includes('meteor_strike')) played = true;
      bonus = [result.sums[0].bonus, result.sums[1].bonus];
    }
    const outcome = s[0].hp > 0 && !s[1].hp ? 'win' : !s[0].hp && s[1].hp > 0 ? 'loss' : 'draw';
    drawn += Number(seen);
    affordable += Number(could);
    used += Number(played);
    if (outcome !== burst.outcome) {
      changed++;
      const key = `${burst.outcome}→${outcome}`;
      results[key] = (results[key] ?? 0) + 1;
    }
  }
  say(
    `Meteor Strike drawn in ${drawn} of 45 duels, affordable when in hand in ${affordable}, played in ${used}. ` +
      `Result differs from the Burst duel on the same seed in ${changed} (${
        Object.entries(results)
          .map(([k, n]) => `${k} ${n}`)
          .join(', ') || 'none'
      }). No tuning conclusions.`,
  );
  say();
}

console.log(out.join('\n'));
