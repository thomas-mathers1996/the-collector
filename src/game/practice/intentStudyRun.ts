// Brief 005 study runner. Prints Markdown tables.
//   npx tsx src/game/practice/intentStudyRun.ts [seeds]   (default 45 seeds per matchup)
import { decks, ORIGINAL } from '../reinvention/duel';
import { INFOS, RESOLUTIONS, INTENT, planStats, type Info, type IntentSetup } from '../reinvention/intent';
import type { Pair } from '../lab/simultaneous';
import { infoEffect, play, summary, type GameLog, type Options } from './intentStudy';
import { play as adaptPlay, summary as adaptSummary } from './adaptStudy';

const SEEDS = Number(process.argv[2] ?? 45);
const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);
const FOUR = ['Workshop', 'Fortress', 'Venom', 'Storm'];
const out: string[] = [];
const say = (line = '') => out.push(line);
const row = (cells: (string | number)[]) => say('| ' + cells.join(' | ') + ' |');
const head = (cells: string[]) => {
  row(cells);
  row(cells.map(() => '---'));
};
const pct = (a: number, b: number) => (b ? `${a} (${Math.round((100 * a) / b)}%)` : '0');
const t0 = Date.now();
const name: Record<Info, string> = { hidden: 'Hidden', partial: 'Partial', full: 'Full' };
const setupName = (s: IntentSetup) =>
  name[s.info] + ' · ' + (s.resolution === 'whole' ? 'Whole' : 'Sequence');
const configs = RESOLUTIONS.flatMap((resolution) => INFOS.map((info) => ({ ...INTENT, info, resolution })));

function fixtures(mine: string[], rivals: string[]) {
  const list: { names: Pair<string>; seed: number }[] = [];
  for (const a of mine) for (const b of rivals) for (const seed of seeds) list.push({ names: [a, b], seed });
  return list;
}
function run(list: ReturnType<typeof fixtures>, setup: IntentSetup, o: Options = {}) {
  return list.map((f) => play(f.names, f.seed, setup, o));
}
const OUTCOME = [
  'Configuration',
  'Games',
  'W / D / L (player)',
  'Double KO: direct / poison',
  'Safety stops',
  'Median / p90 rounds',
  'Player reached 6 / 8 energy',
];
function outcomeRow(label: string, g: GameLog[]) {
  const s = summary(g);
  row([
    label,
    s.n,
    `${s.win} / ${s.draw} / ${s.loss}`,
    `${s.direct} / ${s.poison}`,
    s.safety,
    `${s.median} / ${s.p90}`,
    `${pct(s.reach6, s.n)} / ${pct(s.reach8, s.n)}`,
  ]);
}

// ---- 0. Baselines ---------------------------------------------------------------------------
{
  const order = Object.keys(decks);
  const g = Array.from({ length: 720 }, (_, i) =>
    adaptPlay([order[i % 4] ?? '', order[Math.floor(i / 4) % 4] ?? ''], i + 1, ORIGINAL),
  );
  const s = adaptSummary(g);
  say('## 0 · Baseline');
  say();
  say(
    `Brief 003 original bot on study.ts fixtures: ${s.win} wins, ${s.draw} draws, ${g.reduce((n, x) => n + x.rounds, 0)} rounds (brief 003: 184, 352, 3,009).`,
  );
  say();
}

// ---- 1. Primary: Hidden / Partial / Full × Whole / Sequence --------------------------------
const four = fixtures(FOUR, FOUR);
say(
  `## 1 · Information × resolution (16 ordered matchups × ${SEEDS} seeds = ${four.length} games each, Fresh five, 80 HP, standard ramp)`,
);
say();
const primary = new Map<string, GameLog[]>();
for (const c of configs) primary.set(setupName(c), run(four, c, { compare: true, replay: true }));
head(OUTCOME);
for (const [label, g] of primary) outcomeRow(label, g);
say();

say('**Skipped by a knockout, Sequence only** (cards and committed energy that never resolved):');
say();
head(['Configuration', 'Rounds', 'Rounds with skips', 'Cards skipped', 'Energy skipped']);
for (const [label, g] of primary) {
  if (!label.endsWith('Sequence')) continue;
  const s = summary(g);
  row([label, s.rounds, pct(s.skippedRounds, s.rounds), s.skippedCards, s.skippedEnergy]);
}
say();

say(
  '**Does the intent change the choice?** The player planner on the same decision state (hand, board, enemy stack), only the redaction differs:',
);
say();
head([
  'Games played under',
  'Decision states',
  'Hidden → Partial: same / reorder / other cards',
  'Hidden → Full',
  'Partial → Full',
]);
for (const [label, g] of primary) {
  const fmt = (a: Info, b: Info) => {
    const t = infoEffect(g, a, b);
    return `${t.same} / ${t.order} / ${t.cards}`;
  };
  row([
    label,
    infoEffect(g, 'hidden', 'full').states,
    fmt('hidden', 'partial'),
    fmt('hidden', 'full'),
    fmt('partial', 'full'),
  ]);
}
say();

say(
  "**Timing alone:** each round's two chosen stacks, replayed under the other resolution (fixed stacks, no replanning):",
);
say();
head([
  'Games played under',
  'Rounds',
  'Different end state',
  'Different knockout',
  'Player health swing in the other rule',
]);
for (const [label, g] of primary) {
  const s = summary(g);
  row([label, s.replayed, pct(s.replayDiffer, s.replayed), s.replayKo, s.replaySwing]);
}
say();

say('**Attack first or defence first?** Player plans that hold both an attack and a shield card:');
say();
head([
  'Configuration',
  'Mixed plans',
  'Planner put an attack first',
  'Same cards vs the real enemy stack: attacks first better / defences first better / equal',
]);
for (const [label, g] of primary) {
  const s = summary(g);
  row([
    label,
    s.mixed,
    pct(s.attackFirst, s.mixed),
    label.endsWith('Sequence') ? `${s.orderAttack} / ${s.orderDefence} / ${s.orderEqual}` : '—',
  ]);
}
say();

// ---- 2. Separate checks --------------------------------------------------------------------
say(`## 2 · Tactics (player Tactics vs the four decks, ${4 * SEEDS} games each, Fresh five)`);
say();
say(
  'Tactics cards read what was shown, so their value changes with exposure: a card-value check, not a visibility comparison.',
);
say();
head(OUTCOME);
const tactics = fixtures(['Tactics'], FOUR);
for (const c of configs) outcomeRow(setupName(c), run(tactics, c));
say();

say(`## 3 · Keep one (16 matchups, ${four.length} games each)`);
say();
head(OUTCOME);
for (const c of configs.filter((x) => x.info === 'partial'))
  for (const keepOne of [false, true])
    outcomeRow(setupName(c) + (keepOne ? ' · Keep one' : ' · Fresh five'), run(four, c, { keepOne }));
say();

say(
  `## 4 · Finisher vs Fortress (${SEEDS} games each; Finisher is Burst with one Haymaker turned into Meteor Strike)`,
);
say();
head([
  'Configuration',
  'W / D / L',
  'Double KO: direct / poison',
  'Median / p90',
  'Meteor drawn / affordable / committed / executed (duels)',
  'Burst W / D / L',
]);
for (const c of configs) {
  const f = run(fixtures(['Finisher'], ['Fortress']), c);
  const b = summary(run(fixtures(['Burst'], ['Fortress']), c));
  const s = summary(f);
  row([
    setupName(c),
    `${s.win} / ${s.draw} / ${s.loss}`,
    `${s.direct} / ${s.poison}`,
    `${s.median} / ${s.p90}`,
    `${s.meteor.drawn} / ${s.meteor.affordable} / ${s.meteor.committed} / ${s.meteor.executed}`,
    `${b.win} / ${b.draw} / ${b.loss}`,
  ]);
}
say();
say(
  `Planner: ${planStats.searches} searches, ${planStats.plans} plans scored, capped ${planStats.capped} times. Runtime ${Math.round((Date.now() - t0) / 1000)} s.`,
);
console.log(out.join('\n'));
