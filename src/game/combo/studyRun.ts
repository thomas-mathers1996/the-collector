// Brief 006 study: Fixed 3 against Ramp on identical starters and seeds, against two rivals.
// Run with: npx tsx src/game/combo/studyRun.ts [seeds]   (default 30 seeds per pairing)
import { RIVALS, STARTERS } from './cards';
import { pilotTurn, type TurnLog } from './pilot';
import { newGame, ROUND_CAP, type EnergyMode } from './rules';

const seeds = Number(process.argv[2] ?? 30);
const modes: EnergyMode[] = ['fixed', 'ramp'];
const pct = (a: number, b: number) => `${String(b ? Math.round((100 * a) / b) : 0)}%`;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s[Math.floor((s.length - 1) / 2)] as number) : 0;
};
const p90 = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s[Math.floor(0.9 * (s.length - 1))] as number) : 0;
};

interface Row {
  games: number;
  win: number;
  loss: number;
  draw: number;
  timeout: number;
  rounds: number[];
  turns: TurnLog[];
}
const rows = new Map<string, Row>();
const t0 = Date.now();
for (const deck of Object.keys(STARTERS))
  for (const rival of Object.keys(RIVALS))
    for (const mode of modes) {
      const row: Row = { games: 0, win: 0, loss: 0, draw: 0, timeout: 0, rounds: [], turns: [] };
      for (let seed = 1; seed <= seeds; seed++) {
        let g = newGame({ seed, deck: STARTERS[deck] ?? [], rival, mode }).game;
        while (!g.over) {
          const t = pilotTurn(g);
          row.turns.push(t.log);
          g = t.game;
        }
        row.games++;
        row.rounds.push(g.round);
        if (g.over.reason === 'timeout') row.timeout++;
        else if (g.over.winner === 0) row.win++;
        else if (g.over.winner === 1) row.loss++;
        else row.draw++;
      }
      rows.set(`${deck}|${rival}|${mode}`, row);
    }

console.log(
  `# Brief 006 study: ${seeds} seeds per pairing, round cap ${ROUND_CAP}, ${Math.round((Date.now() - t0) / 1000)} s\n`,
);
console.log(
  '| Starter | Rival | Energy | W / L / D / timeout | Median / p90 rounds | Plays per turn (median / p90) | Distinct triggered Powers per turn (mean) | Dead hands | Resource turns | Longest chain (events, median / max) |',
);
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [key, r] of rows) {
  const [deck, rival, mode] = key.split('|');
  const plays = r.turns.map((t) => t.plays);
  const trig = r.turns.reduce((a, t) => a + t.triggered, 0) / Math.max(1, r.turns.length);
  const dead = r.turns.filter((t) => t.dead).length;
  const loops = r.turns.filter((t) => t.energyGained >= 2 || t.drawn >= 3).length;
  const chains = r.turns.map((t) => t.chain);
  console.log(
    `| ${deck} | ${rival} | ${mode === 'fixed' ? 'Fixed 3' : 'Ramp'} | ${r.win} / ${r.loss} / ${r.draw} / ${r.timeout} | ${median(r.rounds)} / ${p90(r.rounds)} | ${median(plays)} / ${p90(plays)} | ${trig.toFixed(2)} | ${dead} of ${r.turns.length} (${pct(dead, r.turns.length)}) | ${loops} (${pct(loops, r.turns.length)}) | ${median(chains)} / ${Math.max(...chains)} |`,
  );
}
for (const mode of modes) {
  const all = [...rows].filter(([k]) => k.endsWith('|' + mode)).map(([, r]) => r);
  const turns = all.flatMap((r) => r.turns);
  const w = all.reduce((a, r) => a + r.win, 0);
  const l = all.reduce((a, r) => a + r.loss, 0);
  const d = all.reduce((a, r) => a + r.draw, 0);
  const to = all.reduce((a, r) => a + r.timeout, 0);
  console.log(
    `\n**${mode === 'fixed' ? 'Fixed 3' : 'Ramp'} overall:** ${w} / ${l} / ${d} / ${to} of ${w + l + d + to}; median rounds ${median(all.flatMap((r) => r.rounds))}; plays per turn median ${median(turns.map((t) => t.plays))}; turns with 2+ distinct triggered Powers ${pct(turns.filter((t) => t.triggered >= 2).length, turns.length)}; dead hands ${pct(turns.filter((t) => t.dead).length, turns.length)}.`,
  );
}
