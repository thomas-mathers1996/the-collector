// Brief 007: search real seeded duels (pilot plays the player) for the three replay moments.
// Run with: npx tsx src/game/combo/findReplays.ts
import { card, ENGINE_STARTERS } from './cards';
import { pilotTurn } from './enginePilot';
import { forecast, live, newGame, type EnergyMode, type Game } from './rules';

interface Trace {
  rounds: {
    round: number;
    plays: string[];
    incoming: number;
    rivalCharge: number;
    turrets: number;
    hand: string[];
    energy: number;
  }[];
  end: Game;
}
function trace(deck: string, rival: string, mode: EnergyMode, seed: number): Trace {
  let g = newGame({ seed, deck: ENGINE_STARTERS[deck] ?? [], rival, mode }).game;
  const rounds: Trace['rounds'] = [];
  while (!g.over) {
    const f = forecast(g, 1);
    const info = {
      round: g.round,
      plays: [] as string[],
      incoming: f.incoming,
      rivalCharge: g.sides[1].charge,
      turrets: live(g.sides[1]).filter((p) => p.id === 'auto_turret').length,
      hand: g.sides[0].hand.map((c) => card(c.id).name),
      energy: g.sides[0].energy,
    };
    const r = pilotTurn(g);
    info.plays = r.events
      .filter((e) => e.kind === 'play' && e.actor === 0)
      .map((e) => card(e.card?.id ?? '').name);
    rounds.push(info);
    g = r.game;
  }
  return { rounds, end: g };
}
const line = (t: Trace, upTo: number) =>
  t.rounds
    .filter((r) => r.round <= upTo)
    .map((r) => `R${String(r.round)}: ${r.plays.join(', ') || 'pass'}`)
    .join('; ');

console.log('## Rush wins early against the Engineer');
for (let seed = 1; seed <= 40; seed++) {
  const t = trace('Rush', 'Engineer', 'fixed', seed);
  if (
    t.end.over &&
    t.end.over.winner === 0 &&
    t.end.round <= 3 &&
    t.rounds.some((r) => r.turrets > 0 || r.rivalCharge > 0)
  )
    console.log(seed, t.end.round, line(t, t.end.round));
}
console.log('## A rival engine coming online over several turns (Engine vs Engineer)');
for (let seed = 1; seed <= 40; seed++) {
  const t = trace('Engine', 'Engineer', 'fixed', seed);
  const inc = t.rounds.map((r) => r.incoming);
  const [, a = 0, b = 0, c = 0] = inc;
  if (inc.length >= 4 && a > 0 && b > a && c > b)
    console.log(seed, inc.join(' '), t.end.over && t.end.over.winner, t.end.round);
}
console.log('## Loose Wire against a live Turret, with a strong other play');
for (const deck of ['Engine', 'Rush', 'Control'])
  for (let seed = 1; seed <= 40; seed++) {
    const t = trace(deck, 'Engineer', 'fixed', seed);
    const r = t.rounds.find(
      (x) => x.hand.includes('Loose Wire') && x.turrets > 0 && x.rivalCharge >= 4 && x.energy <= 3,
    );
    if (r)
      console.log(
        deck,
        seed,
        `round ${String(r.round)}`,
        `charge ${String(r.rivalCharge)} turrets ${String(r.turrets)} incoming ${String(r.incoming)}`,
        r.hand.join(', '),
        '| pilot:',
        r.plays.join(', '),
        '|',
        t.end.over && t.end.over.winner,
      );
  }
