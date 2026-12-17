import { describe, expect, it } from 'vitest';
import { start, type Pair, type Side } from '../../src/game/lab/simultaneous';
import { begin, deck, decks, Duel } from '../../src/game/reinvention/duel';
import { canReact, reactions } from '../../src/game/reinvention/whole';
import { ARMS, duel, planFor, tally, trainPrior, type Prior } from '../../src/game/practice/responseStudy';

const prior: Prior = trainPrior([101, 102]);

function sides(seed: number, mine = 'Workshop', foe = 'Fortress'): Pair<Side> {
  return [start(deck(mine), seed), start(deck(foe), seed ^ 0x9e3779b9)];
}

describe('brief 003 response study', () => {
  it('reproduces the published flexible baseline on the study.ts fixtures', () => {
    const order = Object.keys(decks);
    const games = Array.from({ length: 720 }, (_, i) =>
      duel([order[i % 4] ?? '', order[Math.floor(i / 4) % 4] ?? ''], i + 1, 'flex', {}),
    );
    expect(games.filter((g) => g.outcome === 'win').length).toBe(184);
    expect(games.filter((g) => g.outcome === 'draw').length).toBe(352);
    expect(games.reduce((n, g) => n + g.rounds, 0)).toBe(3009);
  });

  it('is deterministic: the same seed and arm give the same duel and the same counts', () => {
    for (const arm of ARMS) {
      const a = tally(),
        b = tally();
      expect(duel(['Venom', 'Storm'], 9, arm, prior, a)).toEqual(duel(['Venom', 'Storm'], 9, arm, prior, b));
      expect(a).toEqual(b);
    }
  });

  it('decides from visible information only: the rival hand and pile do not change any plan', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const a = sides(seed);
      const b = structuredClone(a);
      // Same public board, different hidden cards on the rival side.
      b[1].pile = [...b[1].pile].reverse();
      begin(a, 1, [0, 0]);
      begin(b, 1, [0, 0]);
      b[1].hand = ['haymaker', 'haymaker', 'quick_jab', 'quick_jab', 'quick_jab'];
      for (const arm of ['spend', 'matched', 'hold'] as const) {
        const x = planFor(arm, structuredClone(a[0]), a[1], prior, 'Fortress');
        const y = planFor(arm, structuredClone(b[0]), b[1], prior, 'Fortress');
        expect(y.c.plan).toEqual(x.c.plan);
        expect(y.held).toBe(x.held);
      }
    }
  });

  it('inspection never grants targeting rights: a peeked card stays untargetable', () => {
    let checked = 0;
    for (let seed = 1; seed <= 60 && checked < 5; seed++) {
      const d = new Duel(['Workshop', 'Fortress'], seed);
      if (!d.state.hand.includes('deep_breath')) continue;
      d.reveal([], []);
      if (!d.shown.includes('')) continue;
      if (!d.react({ id: 'deep_breath', target: -1 }, [])) continue;
      const c = d.locked;
      if (!c) continue;
      const shown = d.shown;
      const seen = d.seen;
      shown.forEach((card, i) => {
        if (card || !seen[i]) return;
        // The card is visible to the player now, but no answer may target it. (Arcane Note targets a
        // hidden slot by design, peeked or not: it pays to reveal it.)
        for (const id of Object.keys(reactions).filter((x) => x !== 'arcane_note'))
          expect(canReact(c.v, c.l, c.plan, c.used, shown, { id, target: i })).toBe(false);
        checked++;
      });
    }
    expect(checked).toBeGreaterThan(0);
  });
});
