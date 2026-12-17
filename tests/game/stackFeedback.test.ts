import { describe, expect, it } from 'vitest';
import { start, type Pair } from '../../src/game/lab/simultaneous';
import { Duel, decide } from '../../src/game/reinvention/duel';
import { resolveRound, type Turn } from '../../src/game/reinvention/whole';
import { describeReactions, project, refundOn, refundUse } from '../../src/game/practice/stackFeedback';

const empty = () => start([], 1);

describe('Practice stack feedback', () => {
  it('projects exactly the resolver impact from the final totals, across many duels', () => {
    const names = ['Workshop', 'Fortress', 'Venom', 'Storm', 'Burst', 'Finisher'];
    let rounds = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const pair: Pair<string> = [
        names[seed % names.length] ?? 'Workshop',
        names[(seed * 5) % names.length] ?? 'Venom',
      ];
      const d = new Duel(pair, seed);
      const over = () => d.done; // a getter: read it fresh after each round
      while (!d.done) {
        const v = d.state;
        const plan = decide(v, 'flex');
        d.reveal(plan, []);
        const r = d.resolve(plan);
        const p = project([v.self, v.foe], [r.sums[0], r.sums[1]]);
        for (const a of [0, 1] as const) {
          expect(p[a].hp).toBe(r.after[a].hp);
          expect(p[a].shieldLeft).toBe(r.after[a].shield);
          expect(p[a].hit).toBe(r.hits[a]);
          expect(p[a].tick).toBe(r.tick[a]);
          expect(p[a].blocked).toBe(r.blocked[a]);
          expect(p[a].healed).toBe(r.healed[a]);
        }
        // The last resolved cue of each side carries the same totals as the resolver's sums.
        for (const a of [0, 1] as const) {
          const own = r.cues.filter((c) => c.actor === a);
          if (own.length) expect(own[own.length - 1]?.totals).toEqual(r.sums[a]);
        }
        rounds++;
        if (!over()) d.next();
      }
    }
    expect(rounds).toBeGreaterThan(50);
  });

  it('counts only resolved cards: before any card only existing poison is at stake', () => {
    const a = { ...empty(), hp: 30, poison: 3 };
    const p = project([a, empty()], [undefined, undefined]);
    expect(p[0]).toMatchObject({ hp: 27, tick: 3, hit: 0 });
    expect(p[1].hp).toBe(40);
  });

  it("names the guided Stonewall's target, then its numbers on the target's own step", () => {
    const d = new Duel(['Workshop', 'Fortress'], 37);
    d.reveal(['heavy_swing'], []);
    d.react({ id: 'stonewall', target: d.shown.indexOf('heavy_swing') }, ['heavy_swing']);
    const r = d.resolve(['heavy_swing']);
    const { notes, changed } = describeReactions(r.cues);
    const react = r.cues.find((c) => c.kind === 'react');
    expect(react && notes.get(react)?.text).toBe('Stonewall will reduce Heavy Swing by up to 6');
    const target = react && notes.get(react)?.target;
    expect(target?.actor).toBe(1);
    expect(target && changed.get(target)).toBe('Stonewall reduces Heavy Swing from 8 to 2');
  });

  it('describes Shatter by the shield it stopped', () => {
    const a: Turn = { cards: ['guard_up'], replies: [] };
    const b: Turn = { cards: ['quick_jab'], replies: [{ id: 'shatter', target: 0 }] };
    const r = resolveRound([empty(), empty()], [a, b]);
    const { notes, changed } = describeReactions(r.cues);
    const react = r.cues.find((c) => c.kind === 'react');
    expect(react && notes.get(react)?.text).toBe('Shatter cancels Guard Up (4 shield lost)');
    const target = react && notes.get(react)?.target;
    expect(target?.kind).toBe('cancel');
    expect(target && changed.get(target)).toBe('Cancelled by Shatter');
  });

  it('says which card the Flicker refund pays for, without changing the budget', () => {
    expect(refundUse(['spark', 'flicker', 'heavy_swing'], 1, 2)).toEqual({ refund: 1, enables: 2, saved: 0 });
    expect(refundUse(['quick_jab', 'quick_jab', 'flicker', 'quick_jab'], 0, 4)).toEqual({
      refund: 1,
      saved: 1,
    });
    expect(refundUse(['heavy_swing', 'quick_jab', 'flicker'], 0, 4)).toEqual({ refund: 1, saved: 0 });
    expect(refundUse(['quick_jab', 'flicker'], 0, 3)).toEqual({ refund: 0, saved: 0 });
  });

  it('finds Flicker refunds in a resolved stack by card position, ignoring reactions and copies', () => {
    const a: Turn = { cards: ['deep_breath', 'spark', 'flicker', 'heavy_swing'], replies: [] };
    const r = resolveRound([empty(), empty()], [a, { cards: [], replies: [] }]);
    const stack = r.cues.filter((c) => c.actor === 0);
    expect(stack.map((_, i) => refundOn(stack, i))).toEqual([0, 0, 1, 0]);
  });
});
