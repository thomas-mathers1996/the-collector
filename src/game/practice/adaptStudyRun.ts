// Brief 004 study runner. Prints Markdown tables.
//   npx tsx src/game/practice/adaptStudyRun.ts [seeds]   (default 45 seeds per matchup)
import { ADAPT, ORIGINAL, decks, revisionStats, type Setup } from '../reinvention/duel';
import type { Pair } from '../lab/simultaneous';
import { play, summary, type GameLog } from './adaptStudy';

const SEEDS = Number(process.argv[2] ?? 45);
const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);
const FOUR = ['Workshop', 'Fortress', 'Venom', 'Storm'];
const full = (s: Setup): Setup => ({ ...s, search: 'full' });
const out: string[] = [];
const say = (line = '') => out.push(line);
const row = (cells: (string | number)[]) => say('| ' + cells.join(' | ') + ' |');
const head = (cells: string[]) => {
  row(cells);
  row(cells.map(() => '---'));
};
const pct = (a: number, b: number) => (b ? `${a} (${Math.round((100 * a) / b)}%)` : '0');
const t0 = Date.now();

function fixtures(mine: string[], rivals: string[]) {
  const list: { names: Pair<string>; seed: number }[] = [];
  for (const a of mine) for (const b of rivals) for (const seed of seeds) list.push({ names: [a, b], seed });
  return list;
}
function run(list: ReturnType<typeof fixtures>, setup: Setup, keepOne = false) {
  return list.map((f) => play(f.names, f.seed, setup, keepOne));
}
function outcomeRow(label: string, g: GameLog[]) {
  const s = summary(g);
  row([
    label,
    s.n,
    `${s.win} / ${s.draw} / ${s.loss}`,
    s.doubleKo,
    s.safety,
    `${s.median} / ${s.p90}`,
    `${pct(s.reach6, s.n)} / ${pct(s.reach8, s.n)}`,
  ]);
}
const OUTCOME = [
  'Arm',
  'Games',
  'W / D / L (seat one)',
  'Double KO',
  'Safety stops',
  'Median / p90 rounds',
  'Seat one reached 6 / 8 energy',
];
function changeRow(label: string, g: GameLog[]) {
  const s = summary(g);
  row([
    label,
    s.playerRounds,
    pct(s.could, s.playerRounds),
    pct(s.changed, s.playerRounds),
    `${s.reorder} / ${s.replace}`,
    s.cosmetic,
    `${s.helped} / ${s.hurt} / ${s.mixed}`,
    s.survival,
    `${s.hpChanged} / ${s.foeHpChanged} / ${s.shieldChanged} / ${s.poisonChanged} / ${s.powersChanged}`,
    `${s.placeholder} / ${s.placeholderChanged}`,
  ]);
}
const CHANGES = [
  'Arm',
  'Player-rounds',
  'Could change',
  'Changed',
  'Reorder / replace',
  'Cosmetic',
  'Mattered: helped / hurt / mixed',
  'Survival flipped',
  'Changed: own HP / rival HP / shield / poison / powers',
  'Placeholder lock / then changed',
];

// ---- 0. Baseline: the original bot reproduces brief 003 on study.ts fixtures ----------------
{
  const order = Object.keys(decks);
  const g = Array.from({ length: 720 }, (_, i) =>
    play([order[i % 4] ?? '', order[Math.floor(i / 4) % 4] ?? ''], i + 1, ORIGINAL),
  );
  const s = summary(g);
  say('## 0 · Baseline');
  say();
  say(
    `Original rules, original bot, study.ts fixtures: ${s.win} wins, ${s.draw} draws, ${g.reduce((n, x) => n + x.rounds, 0)} rounds (brief 003: 184, 352, 3,009).`,
  );
  say();
}

// ---- 1. Isolate the rules: 16 ordered matchups, Fresh five, 40 HP, standard ramp ----------
const four = fixtures(FOUR, FOUR);
say(`## 1 · Rules only (16 ordered matchups × ${SEEDS} seeds, Fresh five, 40 HP, standard ramp)`);
say();
const arms1: [string, Setup][] = [
  ['Original, original bot (baseline)', ORIGINAL],
  ['Original, full search', full(ORIGINAL)],
  ['Adapt, full search', full(ADAPT)],
  ['Adapt, no revisions (full search)', { ...full(ADAPT), revise: false }],
];
const res1 = arms1.map(([label, setup]) => [label, run(four, setup)] as const);
head(OUTCOME);
for (const [label, g] of res1) outcomeRow(label, g);
say();
head(CHANGES);
for (const [label, g] of res1) changeRow(label, g);
say();

// ---- 2. The interactive variant: Tactics vs Workshop as seat one, same rivals -------------
say(
  `## 2 · Cards vs rules: seat one Workshop or Tactics against the four decks (${SEEDS} seeds, Fresh five, 40 HP)`,
);
say();
head(OUTCOME);
const res2: [string, GameLog[]][] = [];
for (const [label, setup] of [
  ['Original', full(ORIGINAL)],
  ['Adapt', full(ADAPT)],
  ['Adapt, no revisions', { ...full(ADAPT), revise: false }],
] as const)
  for (const mine of ['Workshop', 'Tactics']) {
    const g = run(fixtures([mine], FOUR), setup);
    res2.push([`${label} · ${mine}`, g]);
    outcomeRow(`${label} · ${mine}`, g);
  }
const keep = run(fixtures(['Tactics'], FOUR), full(ADAPT), true);
outcomeRow('Adapt · Tactics · Keep one', keep);
say();
head(CHANGES);
for (const [label, g] of res2) changeRow(label, g);
changeRow('Adapt · Tactics · Keep one', keep);
say();

// ---- 3. Health and ramp in Adapt ----------------------------------------------------------
say(
  `## 3 · Adapt health and ramp (16 matchups + Burst and Finisher vs Fortress, ${SEEDS} seeds, full search)`,
);
say();
const extra = fixtures(['Burst', 'Finisher'], ['Fortress']);
head(OUTCOME);
const sweep: [string, Setup][] = [
  ['Adapt 40 HP', full(ADAPT)],
  ['Adapt 60 HP', { ...full(ADAPT), maxHp: 60 }],
  ['Adapt 80 HP', { ...full(ADAPT), maxHp: 80 }],
  ['Adapt 60 HP, slow ramp', { ...full(ADAPT), maxHp: 60, ramp: 'slow' }],
];
const meteorRows: string[] = [];
for (const [label, setup] of sweep) {
  const g = run(four, setup);
  outcomeRow(label, g);
  const burst = run(extra.slice(0, SEEDS), setup);
  const fin = run(extra.slice(SEEDS), setup);
  const changed = fin.filter((x, i) => x.outcome !== burst[i]?.outcome);
  const moves = new Map<string, number>();
  fin.forEach((x, i) => {
    const b = burst[i];
    if (b && b.outcome !== x.outcome)
      moves.set(`${b.outcome}→${x.outcome}`, (moves.get(`${b.outcome}→${x.outcome}`) ?? 0) + 1);
  });
  const sb = summary(burst),
    sf = summary(fin);
  meteorRows.push(
    `| ${label} | ${sb.win} / ${sb.draw} / ${sb.loss} | ${sf.win} / ${sf.draw} / ${sf.loss} | ${fin.filter((x) => x.meteor.drawn).length} / ${fin.filter((x) => x.meteor.affordable).length} / ${fin.filter((x) => x.meteor.used).length} | ${changed.length}${moves.size ? ' (' + [...moves].map(([k, v]) => `${k} ${v}`).join(', ') + ')' : ''} | ${sf.median} / ${sf.p90} |`,
  );
}
say();
say('Burst and Finisher against Fortress (Finisher is Burst with one Haymaker swapped for Meteor Strike):');
say();
head([
  'Arm',
  'Burst W / D / L',
  'Finisher W / D / L',
  'Meteor drawn / affordable / used (duels)',
  'Results changed vs Burst',
  'Finisher median / p90 rounds',
]);
for (const r of meteorRows) say(r);
say();

// ---- Examples ------------------------------------------------------------------------------
say('## Examples (Adapt, full search, 40 HP)');
say();
const adaptGames = res1[2]?.[1] ?? [];
const pick = (f: (r: GameLog['log'][number]) => boolean) => {
  for (const g of adaptGames) {
    const r = g.log.find(f);
    if (r) return { g, r };
  }
  return undefined;
};
for (const [title, found] of [
  ['A revision that changed survival', pick((r) => r.survival && r.effect === 'helped')],
  ['A helpful replacement', pick((r) => r.kind === 'replace' && r.effect === 'helped' && r.foeDelta < 0)],
  ['Keeping the original would have been better', pick((r) => r.effect === 'hurt')],
] as const) {
  if (!found) continue;
  const { g, r } = found;
  say(
    `- **${title}:** ${g.names[0]} vs ${g.names[1]}, seed ${g.seed}, round ${r.round}, ${r.seat ? 'seat two' : 'seat one'}: [${r.original.join(', ')}] → [${r.revised.join(', ')}]; own HP ${r.hpDelta >= 0 ? '+' : ''}${r.hpDelta}, rival HP ${r.foeDelta >= 0 ? '+' : ''}${r.foeDelta} vs keeping the original.`,
  );
}
say();
say(
  `Revision searches: ${revisionStats.searches}, capped at the search limit: ${revisionStats.capped}. Runtime ${Math.round((Date.now() - t0) / 1000)} s.`,
);
console.log(out.join('\n'));
