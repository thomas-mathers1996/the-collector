// Brief 007 study: three starters × three rivals × Fixed 3 / Ramp × paired seeds, with the Engine
// Battles pilot, plus matched comparisons of Loose Wire and Jam / Sabotage decisions.
// Run with: npx tsx src/game/combo/engineStudy.ts [seeds=30] [hp=80]
import { card, ENGINE_RIVALS, ENGINE_STARTERS } from './cards';
import { choose, pilotTurn, playOut, type Choice } from './enginePilot';
import { live, newGame, targetsFor, type EnergyMode, type Game, type GameEvent, type Seat } from './rules';

const seeds = Number(process.argv[2] ?? 30);
const hp = Number(process.argv[3] ?? 80);
const modes: EnergyMode[] = ['fixed', 'ramp'];
const EARLY = 4;
const PAYOFF = 10;

const pct = (a: number, b: number) => `${String(b ? Math.round((100 * a) / b) : 0)}%`;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s[Math.floor((s.length - 1) / 2)] as number) : NaN;
};
const med = (xs: number[]) => (xs.length ? String(median(xs)) : '–');
const turrets = (g: Game, seat: Seat) =>
  live(g.sides[seat]).filter((p) => card(p.id).start?.kind === 'turret').length;

interface SideStats {
  firstPower?: number;
  firstRecurring?: number;
  payoff: number;
  payoffRound?: number;
}
interface GameStats {
  winner: Seat | 'draw' | 'timeout';
  rounds: number;
  sides: [SideStats, SideStats];
  wires: {
    generated: number;
    drawn: number;
    played: number;
    wasted: number;
    removed: number;
    prevented: number;
  };
  disrupt: { seat: Seat; card: string; target: string }[];
  fizzles: number;
}

/** Play one study duel and measure it from its events. */
function measure(deck: string, rival: string, mode: EnergyMode, seed: number): GameStats {
  const start = newGame({ seed, deck: ENGINE_STARTERS[deck] ?? [], rival, mode, maxHp: hp });
  let g = start.game;
  const st: GameStats = {
    winner: 'draw',
    rounds: 0,
    sides: [{ payoff: 0 }, { payoff: 0 }],
    wires: { generated: 0, drawn: 0, played: 0, wasted: 0, removed: 0, prevented: 0 },
    disrupt: [],
    fizzles: 0,
  };
  let round = 0;
  let turn = 0;
  const entered = new Map<number, number>();
  const read = (events: GameEvent[], before: Game) => {
    let pendingDisrupt: { seat: Seat; card: string } | undefined;
    for (const e of events) {
      if (e.kind === 'round') round = e.amount ?? round;
      if (e.kind === 'turn_start') turn++;
      const s = st.sides[e.actor];
      if (e.kind === 'power_enter' && e.card) {
        s.firstPower ??= round;
        entered.set(e.card.uid, turn);
      }
      if (e.kind === 'trigger' && e.source) {
        const at = entered.get(e.source.uid);
        if (at !== undefined && at < turn) s.firstRecurring ??= round;
      }
      // Value produced by Powers, in rough points.
      if (e.source && card(e.source.id).kind === 'power') {
        const v =
          e.kind === 'hit'
            ? (e.amount ?? 0) - (e.blocked ?? 0)
            : e.kind === 'shield_gain' || e.kind === 'heal'
              ? (e.amount ?? 0)
              : e.kind === 'energy'
                ? 3 * (e.amount ?? 0)
                : e.kind === 'draw'
                  ? 2
                  : e.kind === 'charge'
                    ? 0.5 * (e.amount ?? 0)
                    : 0;
        s.payoff += v;
        if (s.payoff >= PAYOFF) s.payoffRound ??= round;
      }
      if (e.kind === 'wires' && e.target === 0) st.wires.generated += e.amount ?? 0;
      if (e.card?.id === 'loose_wire' && e.actor === 0) {
        if (e.kind === 'draw') st.wires.drawn++;
        if (e.kind === 'play') st.wires.played++;
        if (e.kind === 'discard' && e.reason === 'cleanup') st.wires.wasted++;
      }
      if (e.kind === 'charge_drain' && e.actor === 0) {
        st.wires.removed += e.amount ?? 0;
        st.wires.prevented += (e.amount ?? 0) * turrets(before, 1);
      }
      if (e.kind === 'play' && (e.card?.id === 'jam' || e.card?.id === 'sabotage'))
        pendingDisrupt = { seat: e.actor, card: e.card.id };
      if ((e.kind === 'silence' || e.kind === 'sabotage') && pendingDisrupt && e.card) {
        st.disrupt.push({ ...pendingDisrupt, target: e.card.id });
        pendingDisrupt = undefined;
      }
      if (e.kind === 'fizzle' || (e.kind === 'skip' && e.reason === 'fizzle')) st.fizzles++;
    }
  };
  read(start.events, g);
  while (!g.over) {
    const before = g;
    const r = pilotTurn(g);
    g = r.game;
    read(r.events, before);
  }
  st.rounds = g.round;
  st.winner = g.over.reason === 'timeout' ? 'timeout' : g.over.winner;
  return st;
}

// ---- Matched comparisons ---------------------------------------------------------------------
/** Margin of a finished duel from the player's side: big for a win, then health difference. */
function margin(g: Game): number {
  if (!g.over) return 0;
  const lead = Math.max(0, g.sides[0].hp) - Math.max(0, g.sides[1].hp);
  return g.over.reason === 'timeout'
    ? lead
    : g.over.winner === 0
      ? 1000 + lead
      : g.over.winner === 1
        ? -1000 + lead
        : lead;
}
const outcome = (g: Game) => (g.over && g.over.reason === 'ko' && g.over.winner === 0 ? 'W' : 'L');

interface WireSample {
  label: string;
  pilotPlaysWire: boolean;
  rivalCharge: number;
  withWire: Game;
  without: Game;
}
interface JamSample {
  label: string;
  card: string;
  pilotPick: string;
  results: { target: string; game: Game }[];
}

/** Walk a duel with the pilot and branch at the first Wire and first Jam/Sabotage decisions. */
function samples(deck: string, rival: string, mode: EnergyMode, seed: number) {
  let g = newGame({ seed, deck: ENGINE_STARTERS[deck] ?? [], rival, mode, maxHp: hp }).game;
  let wire: WireSample | undefined;
  let jam: JamSample | undefined;
  const label = `${deck} vs ${rival}, ${mode === 'fixed' ? 'Fixed 3' : 'Ramp'}, seed ${String(seed)}, round `;
  while (!g.over && (!wire || !jam)) {
    const me = g.sides[0];
    const w = me.hand.find((c) => c.id === 'loose_wire');
    if (!wire && w && me.energy >= 1 && g.sides[1].charge >= 2) {
      const pick = choose(g);
      wire = {
        label: label + String(g.round),
        pilotPlaysWire: pick?.uid === w.uid,
        rivalCharge: g.sides[1].charge,
        withWire: playOut(pilotTurn(g, { first: { uid: w.uid } }).game),
        without: playOut(pilotTurn(g, { forbid: new Set(['loose_wire']) }).game),
      };
    }
    for (const id of ['jam', 'sabotage']) {
      const c = me.hand.find((x) => x.id === id);
      if (jam || !c || me.energy < card(id).cost) continue;
      const byId = new Map<string, number>();
      for (const t of targetsFor(g, 0, id)) {
        const pid = g.sides[1].powers.find((p) => p.uid === t)?.id ?? '';
        if (!byId.has(pid)) byId.set(pid, t);
      }
      if (byId.size < 2) continue;
      const pick = choose(g);
      const pilotPick =
        pick?.uid === c.uid ? (g.sides[1].powers.find((p) => p.uid === pick.chosen)?.id ?? '') : '(not now)';
      jam = {
        label: label + String(g.round),
        card: id,
        pilotPick,
        results: [...byId].map(([target, uid]) => {
          const first: Choice = { uid: c.uid, chosen: uid };
          return { target, game: playOut(pilotTurn(g, { first }).game) };
        }),
      };
    }
    g = pilotTurn(g).game;
  }
  return { wire, jam };
}

// ---- Run --------------------------------------------------------------------------------------
const t0 = Date.now();
const rows = new Map<string, GameStats[]>();
const wires: WireSample[] = [];
const jams: JamSample[] = [];
for (const deck of Object.keys(ENGINE_STARTERS))
  for (const rival of Object.keys(ENGINE_RIVALS))
    for (const mode of modes) {
      const list: GameStats[] = [];
      for (let seed = 1; seed <= seeds; seed++) {
        list.push(measure(deck, rival, mode, seed));
        const s = samples(deck, rival, mode, seed);
        if (s.wire) wires.push(s.wire);
        if (s.jam) jams.push(s.jam);
      }
      rows.set(`${deck}|${rival}|${mode}`, list);
    }

const all = [...rows.values()].flat();
const count = (xs: GameStats[], f: (s: GameStats) => boolean) => xs.filter(f).length;
console.log(
  `# Brief 007 study: ${String(seeds)} paired seeds per pairing, ${String(all.length)} duels, ${String(hp)} HP, ${String(Math.round((Date.now() - t0) / 1000))} s\n`,
);
console.log(
  '| Starter | Rival | Energy | W / L / D / timeout | Median rounds | Early lethal (≤ round 4) | First Power, you / rival (median round) | First recurring payoff, you / rival | Engine online, you / rival | Paid off, you / rival | Engine died before paying off, you / rival |',
);
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [key, xs] of rows) {
  const [deck, rival, mode] = key.split('|');
  const side = (k: 0 | 1) => {
    const on = xs.filter((s) => s.sides[k].firstPower !== undefined);
    const paid = xs.filter((s) => s.sides[k].payoffRound !== undefined);
    const died = on.filter((s) => s.sides[k].payoffRound === undefined);
    return { on: on.length, paid: paid.length, died: died.length };
  };
  const [a, b] = [side(0), side(1)];
  const w = count(xs, (s) => s.winner === 0);
  const l = count(xs, (s) => s.winner === 1);
  const d = count(xs, (s) => s.winner === 'draw');
  const t = count(xs, (s) => s.winner === 'timeout');
  console.log(
    `| ${deck ?? ''} | ${rival ?? ''} | ${mode === 'fixed' ? 'Fixed 3' : 'Ramp'} | ${String(w)} / ${String(l)} / ${String(d)} / ${String(t)} | ${med(xs.map((s) => s.rounds))} | ${pct(
      count(xs, (s) => s.rounds <= EARLY),
      xs.length,
    )} | ${med(xs.flatMap((s) => (s.sides[0].firstPower === undefined ? [] : [s.sides[0].firstPower])))} / ${med(xs.flatMap((s) => (s.sides[1].firstPower === undefined ? [] : [s.sides[1].firstPower])))} | ${med(xs.flatMap((s) => (s.sides[0].firstRecurring === undefined ? [] : [s.sides[0].firstRecurring])))} / ${med(xs.flatMap((s) => (s.sides[1].firstRecurring === undefined ? [] : [s.sides[1].firstRecurring])))} | ${pct(a.on, xs.length)} / ${pct(b.on, xs.length)} | ${pct(a.paid, xs.length)} / ${pct(b.paid, xs.length)} | ${pct(a.died, a.on)} / ${pct(b.died, b.on)} |`,
  );
}
for (const mode of modes) {
  const xs = [...rows].filter(([k]) => k.endsWith('|' + mode)).flatMap(([, v]) => v);
  console.log(
    `\n**${mode === 'fixed' ? 'Fixed 3' : 'Ramp'} overall:** ${String(count(xs, (s) => s.winner === 0))} / ${String(count(xs, (s) => s.winner === 1))} / ${String(count(xs, (s) => s.winner === 'draw'))} / ${String(count(xs, (s) => s.winner === 'timeout'))} of ${String(xs.length)}; median rounds ${med(xs.map((s) => s.rounds))}; early lethal ${pct(
      count(xs, (s) => s.rounds <= EARLY),
      xs.length,
    )}.`,
  );
}

// Rush against engines: does it win before setup?
console.log('\n## Racing and setup\n');
for (const rival of Object.keys(ENGINE_RIVALS)) {
  const rush = [...rows].filter(([k]) => k.startsWith(`Rush|${rival}|`)).flatMap(([, v]) => v);
  const wins = rush.filter((s) => s.winner === 0);
  const beforeSetup = wins.filter((s) => s.sides[1].payoffRound === undefined).length;
  console.log(
    `- Rush vs ${rival}: ${String(wins.length)} of ${String(rush.length)} won; ${String(beforeSetup)} of those wins came before the rival's Powers had paid off ${String(PAYOFF)} points.`,
  );
}
for (const deck of Object.keys(ENGINE_STARTERS)) {
  const xs = [...rows].filter(([k]) => k.startsWith(deck + '|')).flatMap(([, v]) => v);
  console.log(`- ${deck} overall: ${String(count(xs, (s) => s.winner === 0))} of ${String(xs.length)} won.`);
}

// Wires.
const eng = [...rows].filter(([k]) => k.includes('|Engineer|')).flatMap(([, v]) => v);
const sum = (f: (s: GameStats) => number) => eng.reduce((a, s) => a + f(s), 0);
console.log('\n## Loose Wires (player side, against the Engineer)\n');
console.log(
  `Generated ${String(sum((s) => s.wires.generated))}, drawn ${String(sum((s) => s.wires.drawn))} (each one took a draw a live card would have filled), played ${String(sum((s) => s.wires.played))}, left in hand and discarded ${String(sum((s) => s.wires.wasted))}. Charge removed ${String(sum((s) => s.wires.removed))}; predicted Turret damage prevented ${String(sum((s) => s.wires.prevented))} (Charge removed × the rival's active Turrets at the time, per later start).`,
);
const wW = wires.filter((x) => outcome(x.withWire) === 'W').length;
const wO = wires.filter((x) => outcome(x.without) === 'W').length;
const better = wires.filter((x) => margin(x.withWire) > margin(x.without));
const worse = wires.filter((x) => margin(x.withWire) < margin(x.without));
console.log(
  `\nMatched states (first affordable Wire in each duel while the rival had 2+ Charge, ${String(wires.length)} states): played first then piloted, ${String(wW)} wins; held this turn while the pilot plays its best other line, ${String(wO)} wins. Playing it was better in ${String(better.length)}, worse in ${String(worse.length)}, the same in ${String(wires.length - better.length - worse.length)} (margin: win or loss, then health lead). The pilot itself chose the Wire first in ${String(wires.filter((x) => x.pilotPlaysWire).length)}.`,
);
const live4 = wires.filter((x) => x.rivalCharge >= 4);
console.log(
  `Of those, ${String(live4.length)} had the rival at 4+ Charge: with the Wire ${String(live4.filter((x) => outcome(x.withWire) === 'W').length)} wins, without ${String(live4.filter((x) => outcome(x.without) === 'W').length)}; better ${String(live4.filter((x) => margin(x.withWire) > margin(x.without)).length)}, worse ${String(live4.filter((x) => margin(x.withWire) < margin(x.without)).length)}.`,
);
const show = (x: WireSample) =>
  `${x.label} (rival Charge ${String(x.rivalCharge)}): with Wire ${outcome(x.withWire)} round ${String(x.withWire.round)}, without ${outcome(x.without)} round ${String(x.without.round)}`;
const helped = better.find((x) => outcome(x.withWire) === 'W' && outcome(x.without) === 'L') ?? better[0];
const hurt = worse.find((x) => outcome(x.withWire) === 'L' && outcome(x.without) === 'W') ?? worse[0];
if (helped) console.log(`- Example where the Wire helped: ${show(helped)}.`);
if (hurt) console.log(`- Example where it hurt: ${show(hurt)}.`);

// Jam and Sabotage.
console.log('\n## Jam and Sabotage targets\n');
const tally = new Map<string, number>();
for (const s of all)
  for (const d of s.disrupt) {
    const k = `${d.seat === 0 ? 'You' : 'Rival'} ${card(d.card).name} → ${card(d.target).name}`;
    tally.set(k, (tally.get(k) ?? 0) + 1);
  }
for (const [k, v] of [...tally].sort((a, b) => b[1] - a[1])) console.log(`- ${k}: ${String(v)}`);
console.log(`- Fizzles (announced target gone): ${String(all.reduce((a, s) => a + s.fizzles, 0))}`);
const bestCount = new Map<string, number>();
let pilotRight = 0;
for (const j of jams) {
  const top = Math.max(...j.results.map((r) => margin(r.game)));
  const winners = j.results.filter((r) => margin(r.game) === top).map((r) => r.target);
  for (const t of winners) bestCount.set(t, (bestCount.get(t) ?? 0) + 1);
  if (winners.includes(j.pilotPick)) pilotRight++;
}
console.log(
  `\nMatched states (first Jam or Sabotage with two or more different enemy Powers to pick, ${String(jams.length)} states; each target played first, then piloted to the end). Best target by outcome: ${[
    ...bestCount,
  ]
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${card(k).name} ${String(v)}`)
    .join(', ')}. The pilot's own pick was among the best in ${String(pilotRight)}.`,
);
const split = jams.find((j) => new Set(j.results.map((r) => outcome(r.game))).size > 1);
if (split)
  console.log(
    `- Example where the target mattered: ${split.label}, ${card(split.card).name}: ${split.results.map((r) => `${card(r.target).name} ${outcome(r.game)}`).join(', ')}.`,
  );
