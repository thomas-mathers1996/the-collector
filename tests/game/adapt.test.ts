import { describe, expect, it } from 'vitest';
import { start, view, type Pair, type Side } from '../../src/game/lab/simultaneous';
import { condition, getCard, legal, reveal, whyIllegal } from '../../src/game/reinvention/planning';
import {
  ADAPT,
  ADAPT_LONG,
  Duel,
  ORIGINAL,
  begin,
  botPlan,
  commit,
  decide,
  deck,
  energyFor,
  revealBoth,
  revise,
  revisions,
  type Setup,
} from '../../src/game/reinvention/duel';
import { build, freeze, resolveRound, turn, type Commit } from '../../src/game/reinvention/whole';
import { project } from '../../src/game/practice/stackFeedback';
import { play } from '../../src/game/practice/adaptStudy';

const FULL: Setup = { ...ADAPT, search: 'full' };

/** A side with a chosen hand and energy, for direct rule checks. */
function side(hand: string[], energy: number, hp = 40): Side {
  return { ...start([], 1), hand, energy, hp };
}
function board(hp = 40) {
  return { hp, shield: 0, poison: 0, powers: [] as string[], growth: 0 };
}

describe('brief 004 Adapt rules', () => {
  it('locks the priciest card (selected card wins ties) and keeps the lock contract after reveal', () => {
    const v = view(side(['heavy_swing', 'quick_jab', 'guard_up', 'riposte'], 4), board());
    const l = reveal(v, ['quick_jab', 'heavy_swing', 'guard_up']);
    expect(l.indices).toEqual([1]);
    expect(l.cap).toBe(2);
    expect(legal(v, ['quick_jab', 'heavy_swing', 'riposte'], l)).toBe(true);
    // Moving the locked card, raising the budget and adding a pricier card all fail, with reasons.
    expect(legal(v, ['heavy_swing', 'quick_jab', 'guard_up'], l)).toBe(false);
    expect(whyIllegal(v, ['heavy_swing', 'quick_jab', 'guard_up'], l)).toBe('Locked cards stay in place');
    expect(whyIllegal(v, ['quick_jab', 'heavy_swing', 'guard_up', 'riposte'], l)).toMatch(/^Needs 5 energy/);
    // Tied costs: the earlier card locks unless the player picked one to show.
    const tie = reveal(v, ['quick_jab', 'guard_up']);
    expect(tie.indices).toEqual([0]);
    expect(reveal(v, ['quick_jab', 'guard_up'], [1]).indices).toEqual([1]);
  });

  it('respects physical copies, keeps empty and fully locked plans fixed, and lists the original first', () => {
    const v = view(side(['quick_jab', 'guard_up', 'guard_up'], 3), board());
    const l = reveal(v, ['quick_jab', 'guard_up']);
    expect(legal(v, ['quick_jab', 'quick_jab'], l)).toBe(false);
    expect(whyIllegal(v, ['quick_jab', 'quick_jab'], l)).toBe('You only hold so many copies');
    const all = revisions(v, l);
    expect(all[0]).toEqual(['quick_jab', 'guard_up']);
    expect(new Set(all.map((p) => p.join())).size).toBe(all.length);
    for (const p of all) expect(legal(v, p, l)).toBe(true);
    // Reorder-only alternatives count.
    expect(all.some((p) => p.join() === 'guard_up,quick_jab')).toBe(false); // quick_jab is locked at 0
    const empty = reveal(v, []);
    expect(revisions(v, empty)).toEqual([[]]);
    const single = reveal(v, ['guard_up']);
    expect(single.full).toBe(true);
    expect(revisions(v, single)).toEqual([['guard_up']]);
  });

  it('locks activated draws at the front and refuses draws after reveal', () => {
    const d = new Duel(['Storm', 'Fortress'], 2, false, ADAPT);
    const drawId = d.state.hand.find((id) => getCard(id).effects.some((e) => e.op === 'draw'));
    if (!drawId) throw Error('fixture: Storm seed 2 should hold a draw card');
    expect(d.draw(drawId, [])).toBe(true);
    expect(d.state.draws).toEqual([drawId]);
    d.reveal([], []);
    expect(d.draw(d.state.hand[0] ?? '', [])).toBe(false);
    expect(d.shown.length).toBeGreaterThan(0);
  });

  it('has no reactions in Adapt and resolves an unchanged plan exactly as revealed', () => {
    const d = new Duel(['Workshop', 'Fortress'], 37, false, ADAPT);
    d.reveal(['heavy_swing'], []);
    expect(d.react({ id: 'stonewall', target: 1 }, ['heavy_swing'])).toBe(false);
    const r = d.resolve(['heavy_swing']);
    expect(r.cues.some((c) => c.kind === 'react')).toBe(false);
    expect(d.adapted[0]).toBe(false);
  });

  it('auto-advances only when no distinct legal plan exists, for each side separately', () => {
    const one = new Duel(['Workshop', 'Fortress'], 37, false, ADAPT);
    one.reveal(['heavy_swing'], []);
    expect(one.canAdapt).toBe(false); // a single card is fully locked
    const two = new Duel(['Workshop', 'Fortress'], 37, false, ADAPT);
    two.reveal(['heavy_swing', 'guard_up'], []);
    expect(two.canAdapt).toBe(true);
  });

  it('decides from visible information only', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const a: Pair<Side> = [start(deck('Tactics'), seed), start(deck('Venom'), seed ^ 0x9e3779b9)];
      const b = structuredClone(a);
      b[1].pile = [...b[1].pile].reverse();
      begin(a, 1, [0, 0]);
      begin(b, 1, [0, 0]);
      b[1].hand = ['quick_jab', 'quick_jab', 'quick_jab', 'quick_jab', 'quick_jab'];
      expect(botPlan(structuredClone(b[0]), b[1], 'flex', FULL).plan).toEqual(
        botPlan(structuredClone(a[0]), a[1], 'flex', FULL).plan,
      );
    }
  });

  it('reads conditions from the frozen public reveal only, at the card’s place in the sequence', () => {
    expect(condition('riposte', ['', 'heavy_swing', 'haymaker']).damage).toBe(4);
    expect(condition('riposte', ['guard_up', '']).damage).toBe(0);
    expect(condition('ambush', ['deep_breath', 'arcane_note', 'quick_jab']).damage).toBe(6);
    expect(condition('brace_for_impact', ['', 'heavy_swing']).shield).toBe(2);
    expect(condition('brace_for_impact', []).shield).toBe(0);
    expect(condition('riposte', undefined).damage).toBe(0);
    // Brace before Ramplate counts for Ramplate; after it, not.
    const seen = ['haymaker'];
    const first = build(
      board(),
      board(),
      { cards: ['brace_for_impact', 'ramplate'], replies: [], seen },
      { cards: [], replies: [] },
    );
    const later = build(
      board(),
      board(),
      { cards: ['ramplate', 'brace_for_impact'], replies: [], seen },
      { cards: [], replies: [] },
    );
    expect(first.attack).toBe(6);
    expect(later.attack).toBe(0);
    // A rival's private edit after reveal does not change the bonus.
    const mine = commit(view(side(['riposte'], 3), board()), ['riposte']);
    const foe = commit(view(side(['heavy_swing', 'guard_up'], 3), board()), ['heavy_swing']);
    freeze(mine, foe);
    foe.plan = ['guard_up'];
    expect(turn(mine).seen).toEqual(['heavy_swing']);
    expect(condition('riposte', turn(mine).seen).damage).toBe(4);
  });

  it('uses the mode’s maximum health for healing, forecasts and the bot', () => {
    const hurt: Pair<ReturnType<typeof board>> = [board(55), board(60)];
    const heal = { cards: ['antidote', 'antidote'], replies: [] };
    const r = resolveRound(hurt, [heal, { cards: [], replies: [] }], false, 60);
    expect(r.healed[0]).toBe(4);
    expect(project(hurt, [r.sums[0], r.sums[1]], 60)[0].hp).toBe(r.after[0].hp);
    const d = new Duel(['Workshop', 'Fortress'], 5, false, ADAPT_LONG);
    expect(d.state.self.hp).toBe(60);
    expect(d.state.foe.hp).toBe(60);
    expect(energyFor(1, 0, 'slow')).toBe(3);
    expect([2, 3, 4, 13].map((n) => energyFor(n, 0, 'slow'))).toEqual([3, 4, 4, 8]);
    expect(energyFor(3, 1, 'standard')).toBe(6);
    const v = view(side(['heavy_swing'], 3, 59), board(60));
    expect(decide(v, 'flex', undefined, [], ADAPT_LONG)).toEqual(['heavy_swing']);
  });

  it('keeps Original unchanged: guided seed 37 still ends round one at 38 / 37', () => {
    const d = new Duel(['Workshop', 'Fortress'], 37, false, ORIGINAL);
    d.reveal(['heavy_swing'], []);
    expect(d.react({ id: 'stonewall', target: 1 }, ['heavy_swing'])).toBe(true);
    const r = d.resolve(['heavy_swing']);
    expect([r.after[0].hp, r.after[1].hp]).toEqual([38, 37]);
  });

  it('lets each side revise privately against the same frozen reveal', () => {
    const s: Pair<Side> = [start(deck('Tactics'), 36), start(deck('Fortress'), 36 ^ 0x9e3779b9)];
    begin(s, 1, [0, 0]);
    const c: Pair<Commit> = [botPlan(s[0], s[1], 'flex', FULL), botPlan(s[1], s[0], 'flex', FULL)];
    revealBoth(c, FULL);
    const seen = c[1].seen;
    revise(c[0], c[1], FULL);
    expect(c[1].seen).toEqual(seen);
    expect(legal(c[0].v, c[0].plan, c[0].l)).toBe(true);
  });

  it('is deterministic and supports Keep one', () => {
    expect(play(['Tactics', 'Storm'], 4, FULL, true)).toEqual(play(['Tactics', 'Storm'], 4, FULL, true));
    const g = play(['Tactics', 'Storm'], 4, FULL, true);
    expect(g.rounds).toBeGreaterThan(0);
  });
});
