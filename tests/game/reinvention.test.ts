import { budget, flickerRefund, getCard, legal } from '../../src/game/reinvention/planning';
import { describe, it, expect } from 'vitest';
import { CARDS } from '../../src/content/cards';
import { start, view, finished, type Pair, type Side } from '../../src/game/lab/simultaneous';
import {
  reactionBlock,
  resolveRound,
  respond,
  valid,
  revealTo,
  turn,
  other,
  seats,
  type Reply,
  type Turn,
} from '../../src/game/reinvention/whole';
import {
  commit,
  begin,
  botPlan,
  automate,
  revise,
  settle,
  Duel,
  inspect,
  decide,
} from '../../src/game/reinvention/duel';
const empty = () => start([], 1);
const play = (cards: string[], replies: Reply[] = []): Turn => ({ cards, replies });
const reply = (id: string, target = -1) => ({ id, target });
const run = (a: Turn, b: Turn) => resolveRound([empty(), empty()], [a, b]);
function setup(p: string[], rest: string[] = [], reserve = 1) {
  const s = empty();
  s.hand = [...p, ...rest];
  s.energy = p.reduce((n, id) => n + (CARDS.find((c) => c.id === id)?.cost ?? 0), reserve);
  return commit(view(s, empty()), p);
}
describe('Whole-turn trial', () => {
  it('needs the upfront energy for Flicker and credits the refund to later plays', () => {
    expect(flickerRefund('flicker', 1)).toBe(0);
    expect(flickerRefund('flicker', 2)).toBe(1);
    expect(budget(['guard_up', 'quick_jab', 'flicker', 'heavy_swing'], 0)).toBe(4);
    expect(budget(['guard_up', 'quick_jab', 'heavy_swing', 'flicker'], 0)).toBe(5);
    expect(budget(['flicker'], 2)).toBe(1);
  });
  it('keeps one unplayed card and tops up to five with the same seeded opening', () => {
    const names = ['Workshop', 'Fortress'] as const;
    const a = new Duel([...names], 37);
    const b = new Duel([...names], 37, true);
    expect(a.state.hand).toEqual(b.state.hand);
    b.reveal(['heavy_swing'], []);
    b.resolve(['heavy_swing']);
    expect(b.carryOptions).toContain('stonewall');
    expect(b.carryOptions).not.toContain('heavy_swing');
    b.carry('stonewall');
    expect(() => {
      b.carry('stonewall');
    }).toThrow();
    b.next();
    expect(b.state.hand).toHaveLength(5);
    expect(b.state.hand[0]).toBe('stonewall');
  });
  it('uses experimental finisher cost and effects throughout the practice model', () => {
    const side = empty();
    side.hand = ['meteor_strike'];
    side.energy = 5;
    expect(legal(view(side, empty()), ['meteor_strike'])).toBe(false);
    side.energy = 6;
    const committed = commit(view(side, empty()), ['meteor_strike']);
    expect(committed.l.limit).toBe(6);
    expect(committed.l.cap).toBe(6);
    expect(getCard('meteor_strike').cost).toBe(6);
    expect(run(turn(committed), play([])).hits[1]).toBe(28);
  });
  it('explains Shatter on the exact Arcane Note opening without exposing the hidden card', () => {
    const d = new Duel(['Workshop', 'Fortress'], 3562584740);
    expect(d.draw('arcane_note', [])).toBe(true);
    const p = ['stonewall'];
    d.reveal(p, []);
    const c = d.locked;
    if (!c) throw Error('Missing commitment');
    expect(d.shown).toEqual(['', 'heavy_swing']);
    expect(reactionBlock(c, p, d.shown, 'shatter')).toBe('No locked shield');
    expect(d.react(reply('shatter', 0), p)).toBe(false);
    expect(reactionBlock(c, p, ['guard_up', 'heavy_swing'], 'shatter')).toBe('');
    expect(reactionBlock(setup([], ['shatter'], 0), [], ['guard_up'], 'shatter')).toBe('No reserve');
  });
  it('applies all shields at impact, preserves order within a stack and handles double lethal', () => {
    expect(run(play(['quick_jab', 'guard_up']), play(['heavy_swing'])).after[0].hp).toBe(36);
    expect(run(play(['guard_up', 'ramplate']), play(['shatter'])).hits).toEqual([2, 4]);
    expect(run(play(['ramplate', 'guard_up']), play([])).hits[1]).toBe(0);
    const p = play(['haymaker', 'haymaker', 'quick_jab']);
    expect(run(p, p).after.map((s) => s.hp)).toEqual([0, 0]);
  });
  it('uses real poison for burst, blocks applications with the reaction and cleanses at impact', () => {
    const p = play(['bitter_brew', 'bitter_brew', 'cultivate', 'cultivate', 'catalytic_burst']);
    expect(run(p, play([])).after[1]).toMatchObject({ hp: 14, poison: 12 });
    expect(run(p, play([], [reply('antidote')])).after[1].hp).toBe(40);
    expect(run(p, play(['antidote'])).after[1].hp).toBe(17);
    const foe = empty();
    foe.poison = 4;
    expect(resolveRound([empty(), foe], [p, play([], [reply('antidote')])]).tick[1]).toBe(4);
  });
  it('keeps a paid peek private and cannot target an unlocked card until Note locks it', () => {
    const a = setup([], ['deep_breath', 'arcane_note', 'stonewall'], 3),
      b = setup(['haymaker', 'heavy_swing'], ['quick_jab']);
    expect(respond(a, b, reply('deep_breath'))).toBe(true);
    expect(inspect(a, b)).toEqual(['haymaker', 'heavy_swing']);
    expect(revealTo(b)).toEqual(['haymaker', '']);
    expect(respond(a, b, reply('stonewall', 1))).toBe(false);
    expect(respond(a, b, reply('arcane_note', 1))).toBe(true);
    expect(valid(b, ['haymaker', 'quick_jab'])).toBe(false);
    expect(respond(a, b, reply('stonewall', 1))).toBe(true);
    expect(run(turn(a), turn(b)).hits[0]).toBe(20);
    expect(run(turn(a), turn(b)).sums[1].reduced).toBe(6);
  });
  it('prevents double use, invalid targets, using reserved energy for attacks and excess spending', () => {
    const a = setup(['quick_jab', 'guard_up'], ['shatter', 'stonewall', 'counterpoint']),
      b = setup(['guard_up']);
    expect(respond(a, b, reply('stonewall', 0))).toBe(false);
    expect(valid(a, ['quick_jab', 'guard_up', 'stonewall'])).toBe(false);
    expect(respond(a, b, reply('shatter', 0))).toBe(true);
    expect(valid(a, ['quick_jab', 'shatter'])).toBe(false);
    expect(respond(a, b, reply('counterpoint', 0))).toBe(false);
    expect(run(turn(a), turn(b)).hits[1]).toBe(4);
  });
  it('copies the original one-cost effect once including a cancelled shield, without recursion', () => {
    const a = setup([], ['counterpoint', 'shatter'], 2),
      b = setup(['stonewall']);
    expect(respond(a, b, reply('counterpoint', 0))).toBe(true);
    expect(respond(a, b, reply('shatter', 0))).toBe(true);
    expect(run(turn(a), turn(b)).after.map((s) => s.shield)).toEqual([5, 0]);
    expect(run(play([], [reply('counterpoint', 0)]), play(['deep_breath'])).sums[0].bonus).toBe(2);
  });
  it('honours the repeatable Stonewall lesson and keeps draws irreversible', () => {
    const d = new Duel(['Workshop', 'Fortress'], 37);
    expect(d.shown).toEqual([]);
    const p = ['heavy_swing'];
    d.reveal(p, []);
    expect(d.shown).toContain('heavy_swing');
    expect(d.draw('deep_breath', p)).toBe(false);
    expect(d.react(reply('stonewall', d.shown.indexOf('heavy_swing')), p)).toBe(true);
    expect(d.undoResponse()).toBe(true);
    expect(d.undoResponse()).toBe(false);
    expect(d.react(reply('stonewall', d.shown.indexOf('heavy_swing')), p)).toBe(true);
    expect(d.resolve(p).cues.some((e) => e.kind === 'react')).toBe(true);
    expect(() => d.resolve(p)).toThrow();
  });
  it('uses only public plans for AI choices', () => {
    const c = setup(['quick_jab', 'guard_up'], ['stonewall']),
      a = setup(['haymaker', 'spark']),
      b = setup(['haymaker', 'guard_up']);
    expect(decide(c.v, 'flex', c, inspect(c, a))).toEqual(decide(c.v, 'flex', c, inspect(c, b)));
  });
  it('conserves all cards, survives swaps and keeps animated and headless results equal', () => {
    const deck = CARDS.map((c) => c.id).sort();
    for (let i = 1; i <= 40; i++) {
      const s: Pair<Side> = [start(deck, i), start(deck, i + 300)];
      let bonus: Pair<number> = [0, 0];
      for (let n = 1; n <= 60 && !finished(s); n++) {
        begin(s, n, bonus);
        const a = botPlan(s[0], s[1], 'save'),
          b = botPlan(s[1], s[0], 'flex');
        const c = [a, b] as const;
        for (const k of seats) automate(c[k], c[other(k)], true);
        for (const k of seats) revise(c[k], c[other(k)]);
        const mirror = resolveRound([s[1], s[0]], [turn(b), turn(a)], false);
        const r = settle(s, [a, b]);
        bonus = [r.sums[0].bonus, r.sums[1].bonus];
        expect(r.after).toEqual(mirror.after.reverse());
        for (const side of s) expect([...side.pile, ...side.discard, ...side.powers].sort()).toEqual(deck);
      }
      expect(finished(s)).toBe(true);
    }
  });
});
