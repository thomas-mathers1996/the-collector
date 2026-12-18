// Brief 004 study harness: does seeing their plan change mine? Pure and seeded (no Phaser,
// no Math.random). It plays whole duels with the practice rules in duel.ts and whole.ts.
import { finished, start, type Pair, type Side } from '../lab/simultaneous';
import { getCard } from '../reinvention/planning';
import { begin, botPlan, deck, revealBoth, revise, revisions, settle, type Setup } from '../reinvention/duel';
import { remaining } from '../lab/simultaneous';
import { resolveRound, seats, turn, type Commit } from '../reinvention/whole';

export interface RoundLog {
  round: number;
  seat: 0 | 1;
  /** A distinct legal revision existed after reveal (reorders count). */
  couldChange: boolean;
  changed: boolean;
  kind: 'none' | 'reorder' | 'replace';
  /** Revised vs frozen original against the same final rival plan. */
  effect: 'none' | 'cosmetic' | 'helped' | 'hurt' | 'mixed';
  survival: boolean;
  hpDelta: number;
  foeDelta: number;
  shieldDelta: number;
  poisonDelta: number;
  powersDiffer: boolean;
  /** Original plan's highest cost was 1 while an affordable 2+ cost ordinary card stayed in hand. */
  placeholder: boolean;
  original: string[];
  revised: string[];
}
export interface GameLog {
  names: Pair<string>;
  seed: number;
  outcome: 'win' | 'draw' | 'loss';
  doubleKo: boolean;
  safetyStop: boolean;
  rounds: number;
  peak: number;
  meteor: { drawn: boolean; affordable: boolean; used: boolean };
  log: RoundLog[];
}

function sameCards(a: string[], b: string[]) {
  return [...a].sort().join() === [...b].sort().join();
}

/** Seat one is measured; both seats are logged. `keepOne` keeps the priciest unplayed card for both. */
export function play(names: Pair<string>, seed: number, setup: Setup, keepOne = false): GameLog {
  const s: Pair<Side> = [start(deck(names[0]), seed), start(deck(names[1]), seed ^ 0x9e3779b9)];
  for (const x of s) x.hp = setup.maxHp;
  let bonus: Pair<number> = [0, 0];
  let rounds = 0;
  let peak = 0;
  const meteor = { drawn: false, affordable: false, used: false };
  const log: RoundLog[] = [];
  while (!finished(s) && rounds < 60) {
    rounds++;
    begin(s, rounds, bonus, setup.ramp);
    peak = Math.max(peak, s[0].energy);
    if (s[0].hand.includes('meteor_strike')) {
      meteor.drawn = true;
      if (s[0].energy >= getCard('meteor_strike').cost) meteor.affordable = true;
    }
    const c: Pair<Commit> = [botPlan(s[0], s[1], 'flex', setup), botPlan(s[1], s[0], 'flex', setup)];
    revealBoth(c, setup);
    const original: Pair<string[]> = [[...c[0].plan], [...c[1].plan]];
    const could = seats.map((a) => revisions(c[a].v, c[a].l, 2).length > 1);
    for (const a of seats) revise(c[a], c[a ? 0 : 1], setup);
    const before: Pair<Side> = [structuredClone(s[0]), structuredClone(s[1])];
    for (const a of seats) {
      const me = c[a],
        foe = c[a ? 0 : 1];
      const changed = me.plan.join() !== original[a].join();
      const kind = !changed ? 'none' : sameCards(me.plan, original[a]) ? 'reorder' : 'replace';
      // The frozen plan keeps the replies it can still pay for with physical cards (Original only:
      // a revision may have freed a card that was then used as a reaction).
      const replies: Commit['used'] = [];
      for (const r of me.used)
        if (remaining(me.v.hand, [...original[a], ...replies.map((x) => x.id), r.id])) replies.push(r);
      const frozen: Commit = { ...me, plan: original[a], used: replies };
      const turns = (mine: Commit) =>
        (a ? [turn(foe), turn(mine)] : [turn(mine), turn(foe)]) as Pair<ReturnType<typeof turn>>;
      const r1 = resolveRound(before, turns(me), false, setup.maxHp);
      const r0 = resolveRound(before, turns(frozen), false, setup.maxHp);
      const o = a ? 0 : 1;
      const hpDelta = r1.after[a].hp - r0.after[a].hp;
      const foeDelta = r1.after[o].hp - r0.after[o].hp;
      const shieldDelta = r1.after[a].shield - r0.after[a].shield;
      const poisonDelta = r1.after[o].poison - r0.after[o].poison;
      const powersDiffer = r1.after[a].powers.join() !== r0.after[a].powers.join();
      const survival = r1.after[a].hp > 0 !== r0.after[a].hp > 0;
      const swing = hpDelta - foeDelta;
      const anyChange = hpDelta || foeDelta || shieldDelta || poisonDelta || powersDiffer;
      const effect: RoundLog['effect'] = !changed
        ? 'none'
        : !anyChange
          ? 'cosmetic'
          : swing > 0 || (survival && r1.after[a].hp > 0)
            ? 'helped'
            : swing < 0
              ? 'hurt'
              : 'mixed';
      const topCost = Math.max(0, ...original[a].map((id) => getCard(id).cost));
      const left = remaining(me.v.hand, original[a]) ?? [];
      const placeholder =
        topCost === 1 &&
        left.some(
          (id) => getCard(id).cost >= 2 && getCard(id).type !== 'power' && getCard(id).cost <= me.v.energy,
        );
      log.push({
        round: rounds,
        seat: a,
        couldChange: could[a] ?? false,
        changed,
        kind,
        effect,
        survival,
        hpDelta,
        foeDelta,
        shieldDelta,
        poisonDelta,
        powersDiffer,
        placeholder,
        original: original[a],
        revised: [...me.plan],
      });
    }
    if (c[0].plan.includes('meteor_strike')) meteor.used = true;
    const spare = (x: Commit) => remaining(x.v.hand, [...x.plan, ...x.used.map((r) => r.id)]) ?? [];
    const keep = (x: Commit) =>
      keepOne ? spare(x).sort((p, q) => getCard(q).cost - getCard(p).cost)[0] : undefined;
    const result = settle(s, c, false, [keep(c[0]), keep(c[1])], setup.maxHp);
    bonus = [result.sums[0].bonus, result.sums[1].bonus];
  }
  const [a, b] = [s[0].hp, s[1].hp];
  return {
    names,
    seed,
    outcome: a > 0 && !b ? 'win' : !a && b > 0 ? 'loss' : 'draw',
    doubleKo: !a && !b,
    safetyStop: !finished(s),
    rounds,
    peak,
    meteor,
    log,
  };
}

export function summary(games: GameLog[]) {
  const n = games.length;
  const count = (o: GameLog['outcome']) => games.filter((g) => g.outcome === o).length;
  const sorted = games.map((g) => g.rounds).sort((x, y) => x - y);
  const rounds = games.flatMap((g) => g.log);
  const c = (f: (r: RoundLog) => boolean) => rounds.filter(f).length;
  return {
    n,
    win: count('win'),
    draw: count('draw'),
    loss: count('loss'),
    doubleKo: games.filter((g) => g.doubleKo).length,
    safety: games.filter((g) => g.safetyStop).length,
    median: sorted[Math.floor(n / 2)] ?? 0,
    p90: sorted[Math.floor(n * 0.9)] ?? 0,
    reach6: games.filter((g) => g.peak >= 6).length,
    reach8: games.filter((g) => g.peak >= 8).length,
    playerRounds: rounds.length,
    could: c((r) => r.couldChange),
    changed: c((r) => r.changed),
    reorder: c((r) => r.kind === 'reorder'),
    replace: c((r) => r.kind === 'replace'),
    cosmetic: c((r) => r.effect === 'cosmetic'),
    mattered: c((r) => r.changed && r.effect !== 'cosmetic'),
    helped: c((r) => r.effect === 'helped'),
    hurt: c((r) => r.effect === 'hurt'),
    mixed: c((r) => r.effect === 'mixed'),
    survival: c((r) => r.survival),
    hpChanged: c((r) => r.changed && r.hpDelta !== 0),
    foeHpChanged: c((r) => r.changed && r.foeDelta !== 0),
    shieldChanged: c((r) => r.changed && r.shieldDelta !== 0),
    poisonChanged: c((r) => r.changed && r.poisonDelta !== 0),
    powersChanged: c((r) => r.changed && r.powersDiffer),
    noChoice: c((r) => !r.couldChange),
    placeholder: c((r) => r.placeholder),
    placeholderChanged: c((r) => r.placeholder && r.changed),
  };
}
