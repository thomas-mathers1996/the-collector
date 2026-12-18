import { describe, expect, it } from 'vitest';
import type { Board, Pair } from '../../src/game/lab/simultaneous';
import { start, view } from '../../src/game/lab/simultaneous';
import {
  INTENT,
  IntentDuel,
  clash,
  expose,
  knownDraws,
  plan,
  readIntent,
  type IntentSetup,
} from '../../src/game/reinvention/intent';
import { resolveSequence, type Stack } from '../../src/game/reinvention/sequence';
import { resolveRound } from '../../src/game/reinvention/whole';
import { decide } from '../../src/game/practice/intentStudy';
import { budget, legal } from '../../src/game/reinvention/planning';

const b = (hp = 80, more: Partial<Board> = {}): Board => ({
  hp,
  shield: 0,
  poison: 0,
  powers: [],
  growth: 0,
  ...more,
});
const s = (cards: string[], seen: string[] = [], foeDraws = 0): Stack => ({ cards, seen, foeDraws });
const seq = (before: Pair<Board>, a: string[], c: string[], max = 80) =>
  resolveSequence(before, [s(a), s(c)], max);
const SEQ: IntentSetup = { ...INTENT, resolution: 'sequence' };
const WHOLE: IntentSetup = { ...INTENT, resolution: 'whole' };

describe('brief 005 Sequence resolver', () => {
  it('reproduces the timing fixture: order matters in Sequence, not in Whole', () => {
    const enemy = ['heavy_swing', 'guard_up'];
    const a = seq([b(), b()], ['guard_up', 'quick_jab'], enemy);
    expect([a.after[0].hp, a.after[1].hp]).toEqual([76, 80]);
    const c = seq([b(), b()], ['quick_jab', 'guard_up'], enemy);
    expect([c.after[0].hp, c.after[1].hp, c.after[0].shield]).toEqual([72, 76, 4]);
    for (const mine of [
      ['guard_up', 'quick_jab'],
      ['quick_jab', 'guard_up'],
    ]) {
      const w = resolveRound(
        [b(), b()],
        [
          { cards: mine, replies: [] },
          { cards: enemy, replies: [] },
        ],
        false,
        80,
      );
      expect([w.after[0].hp, w.after[1].hp]).toEqual([76, 80]);
    }
  });

  it('carries shield between positions and Shatter clears same-pair gains only', () => {
    // Shatter at 2 clears Stonewall (1) and Guard Up (2) shield, then hits for 2; later shields still count.
    const r = seq([b(), b()], ['quick_jab', 'shatter', 'quick_jab'], ['stonewall', 'guard_up', 'guard_up']);
    expect(r.frames[1]?.sides[1].shattered).toBe(9 - 4);
    expect(r.frames[1]?.sides[1].hit).toBe(2);
    expect(r.frames[2]?.sides[1].blocked).toBe(4);
    expect(r.after[1].hp).toBe(78);
    // Ramplate reads current shield, after earlier hits.
    const ramp = seq([b(), b()], ['guard_up', 'ramplate'], ['quick_jab', 'quick_jab']);
    expect(ramp.frames[1]?.sides[0].effect.damage).toBe(0);
  });

  it('caps healing at the mode maximum and applies poison before same-pair cleanse', () => {
    const r = seq([b(78, { poison: 2 }), b()], ['antidote'], ['bitter_brew']);
    const f = r.frames[0];
    expect(f?.sides[0].healed).toBe(2);
    expect(f?.sides[0].cleansed).toBe(3); // 2 existing + 3 new, cleanse 3
    expect(r.tick?.damage[0]).toBe(2);
    expect(r.after[0].hp).toBe(78);
    const capped = seq([b(79), b()], ['antidote'], [], 80);
    expect(capped.frames[0]?.sides[0].healed).toBe(1);
  });

  it('lets a same-pair lethal retaliate and an earlier lethal skip later cards', () => {
    const early = seq([b(12), b(4)], ['quick_jab', 'guard_up'], ['guard_up', 'haymaker']);
    // Enemy Guard Up blocks the Jab: no knockout at 1, then Haymaker lands with the Guard Up shield.
    expect(early.ended).toBe('ko');
    const first = seq([b(12), b(4)], ['quick_jab'], ['quick_jab', 'haymaker']);
    expect(first.ended).toBe('ko');
    expect(first.frames.length).toBe(1);
    expect(first.skipped[1]).toEqual(['haymaker']);
    expect(first.after[0].hp).toBe(8);
    expect(first.tick).toBeUndefined();
    const same = seq([b(12), b(4)], ['guard_up', 'quick_jab'], ['quick_jab', 'haymaker']);
    expect(same.after[1].hp).toBe(0);
    expect(same.after[0].hp).toBe(0); // Guard Up blocks the Jab at 1; Haymaker still lands in pair 2
    const both = seq([b(4), b(4)], ['quick_jab'], ['quick_jab']);
    expect([both.after[0].hp, both.after[1].hp, both.ended]).toEqual([0, 0, 'ko']);
  });

  it('skipped cards have no effects: no Power, no growth, no poison tick', () => {
    const r = seq([b(80), b(4)], ['quick_jab', 'grow', 'resonance'], ['spark', 'bitter_brew']);
    expect(r.skipped[0]).toEqual(['grow', 'resonance']);
    expect(r.after[0].powers).toEqual([]);
    expect(r.after[0].growth).toBe(0);
    expect(r.after[0].poison).toBe(0);
  });

  it('handles unequal lengths, empty stacks and draw-only stacks', () => {
    const r = seq([b(), b()], ['quick_jab', 'quick_jab', 'quick_jab'], ['guard_up']);
    expect(r.frames.map((f) => f.sides[1].id)).toEqual(['guard_up', '', '']);
    expect(r.after[1].hp).toBe(80 - 0 - 4 - 4);
    expect(seq([b(), b()], [], []).frames).toEqual([]);
    const draws = seq([b(), b()], ['arcane_note'], ['deep_breath']);
    expect(draws.after[1].hp).toBe(79); // Arcane Note's 1 damage at its own position
  });

  it('keeps play counts and Powers per side: a new Power affects later positions only', () => {
    const r = seq([b(), b()], ['resonance', 'spark', 'spark', 'spark'], []);
    // Resonance at 1 is in play from 2; the third card is position 3.
    expect(r.frames[2]?.sides[0].effect.damage).toBe(3);
    expect(r.frames[3]?.sides[0].effect.damage).toBe(1);
    const old = seq([b(80, { powers: ['resonance'] }), b()], ['spark', 'spark', 'spark'], []);
    expect(old.frames[2]?.sides[0].effect.triggers).toEqual(['resonance']);
    const spore = seq([b(80, { powers: ['spore_engine'] }), b()], ['quick_jab'], []);
    expect(spore.after[1].poison).toBe(0); // 1 poison, ticked, then decayed
    expect(spore.after[1].hp).toBe(80 - 4 - 1);
    const echo = seq([b(), b()], ['spark', 'spark', 'echo_pulse'], []);
    expect(echo.frames[2]?.sides[0].effect.damage).toBe(4);
  });

  it('is mirror-symmetric at the resolver level', () => {
    const cases: [string[], string[]][] = [
      [
        ['quick_jab', 'shatter', 'ramplate'],
        ['stonewall', 'guard_up', 'haymaker'],
      ],
      [
        ['bitter_brew', 'catalytic_burst'],
        ['antidote', 'venom_needle', 'spark'],
      ],
      [['resonance', 'spark', 'spark', 'spark'], ['guard_up']],
    ];
    for (const [x, y] of cases) {
      const before: Pair<Board> = [b(30, { poison: 2 }), b(25, { shield: 3 })];
      const a = resolveSequence(before, [s(x), s(y)], 80);
      const m = resolveSequence([before[1], before[0]], [s(y), s(x)], 80);
      expect([m.after[1], m.after[0]]).toEqual(a.after);
      expect(m.ended).toBe(a.ended);
    }
  });

  it('gives playback frames that chain exactly into the result', () => {
    const r = seq(
      [b(30, { poison: 3 }), b(20)],
      ['guard_up', 'quick_jab', 'shatter'],
      ['stonewall', 'heavy_swing'],
    );
    let prev = r.frames[0]?.before;
    expect(prev).toEqual([b(30, { poison: 3 }), b(20)]);
    for (const f of r.frames) {
      expect(f.before).toEqual(prev);
      prev = f.after;
    }
    expect(r.tick?.before).toEqual(prev);
    expect(r.tick?.after).toEqual(r.after);
  });
});

describe('brief 005 Enemy Intent', () => {
  it('shows one highest-cost card for Partial (earliest tie), all for Full, backs for Hidden', () => {
    const stack = ['deep_breath', 'quick_jab', 'heavy_swing', 'guard_up', 'heavy_swing'];
    expect(expose(stack, 'partial')).toEqual(['', '', 'heavy_swing', '', '']);
    expect(expose(stack, 'hidden')).toEqual(['', '', '', '', '']);
    expect(expose(stack, 'full')).toEqual(stack);
    expect(expose([], 'partial')).toEqual([]);
    expect(expose(['deep_breath', 'arcane_note'], 'partial')).toEqual(['deep_breath', '']);
    expect(knownDraws(['deep_breath', ''])).toEqual({ known: 1, unsure: true });
    expect(knownDraws(['', 'heavy_swing'])).toEqual({ known: 0, unsure: true });
    expect(knownDraws(['quick_jab', ''])).toEqual({ known: 0, unsure: false });
  });

  it('commits the enemy before the player acts; visibility never changes its opening', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const stacks = (['hidden', 'partial', 'full'] as const).map((info) => {
        const d = new IntentDuel(['Tactics', 'Storm'], seed, true, { ...INTENT, info });
        return String(d.intent.length);
      });
      expect(new Set(stacks).size).toBe(1);
      const full = new IntentDuel(['Tactics', 'Storm'], seed, true, { ...INTENT, info: 'full' });
      const part = new IntentDuel(['Tactics', 'Storm'], seed, true, { ...INTENT, info: 'partial' });
      const shown = part.intent;
      shown.forEach((id, i) => {
        if (id) expect(full.intent[i]).toBe(id);
      });
    }
  });

  it("decides from the shown intent only: concealed identities don't change the plan", () => {
    const d = new IntentDuel(['Workshop', 'Fortress'], 3, false, SEQ);
    const v = d.state;
    const real = ['stonewall', 'heavy_swing'];
    const swapped = ['guard_up', 'heavy_swing'];
    for (const info of ['hidden', 'partial'] as const) {
      const exposedA = expose(real, info),
        exposedB = expose(swapped, info);
      expect(exposedA).toEqual(exposedB);
      const commit = (stack: string[]) => ({ v: view(start([], 1), v.self), stack });
      expect(decide(v, commit(real), info, SEQ)).toEqual(decide(v, commit(swapped), info, SEQ));
    }
  });

  it('reads Riposte and Brace from what was shown; Ambush from real draws', () => {
    const v = view(
      { ...start([], 1), hand: ['riposte', 'brace_for_impact', 'ambush'], energy: 3, hp: 80 },
      b(),
    );
    const seenStack = (shown: string[]) => ({
      cards: ['riposte', 'brace_for_impact', 'ambush'],
      seen: shown,
      foeDraws: 1,
    });
    const hidden = resolveSequence(
      [v.self, v.foe],
      [seenStack(['', '']), s(['deep_breath', 'haymaker'])],
      80,
    );
    expect(hidden.frames[0]?.sides[0].effect.damage).toBe(0);
    expect(hidden.frames[1]?.sides[0].effect.shield).toBe(2);
    expect(hidden.frames[2]?.sides[0].effect.damage).toBe(6); // 3 + 3 per real draw
    const partial = resolveSequence(
      [v.self, v.foe],
      [seenStack(['', 'haymaker']), s(['deep_breath', 'haymaker'])],
      80,
    );
    expect(partial.frames[0]?.sides[0].effect.damage).toBe(4);
    expect(partial.frames[1]?.sides[0].effect.shield).toBe(6);
    // The enemy saw nothing: no revealed-card bonus for its Riposte.
    const d = new IntentDuel(['Workshop', 'Tactics'], 5, false, SEQ);
    const r = d.clash([]);
    expect(r.stacks[1].seen).toEqual([]);
  });

  it('keeps the player plan legal: copies, energy, draw prefix and Flicker refunds', () => {
    const v = view(
      {
        ...start([], 1),
        hand: ['quick_jab', 'flicker', 'flicker', 'spark'],
        draws: ['deep_breath', 'arcane_note'],
        energy: 2,
      },
      b(),
    );
    expect(legal(v, ['quick_jab', 'quick_jab'])).toBe(false);
    expect(legal(v, ['flicker', 'flicker', 'quick_jab', 'spark'])).toBe(true); // refunds from position 3
    expect(budget(['flicker', 'flicker', 'quick_jab'], 2)).toBe(1);
    expect(legal(v, ['deep_breath'])).toBe(false);
    const d = new IntentDuel(['Storm', 'Fortress'], 2, false, SEQ);
    const draw = d.state.hand.find((id) => id === 'deep_breath' || id === 'arcane_note');
    if (draw) {
      expect(d.draw(draw, [])).toBe(true);
      const r = d.clash([]);
      expect(r.stacks[0].cards[0]).toBe(draw);
    }
  });

  it('restarts deterministically and applies Keep one', () => {
    const run = (setup: IntentSetup) => {
      const d = new IntentDuel(['Tactics', 'Venom'], 11, true, setup);
      const log: string[] = [];
      for (;;) {
        const p = plan(d.state, readIntent(d.intent), { seen: d.intent, foeDraws: 0 }, setup);
        const r = d.clash(p);
        log.push(
          r.stacks.map((x) => x.cards.join()).join('|') + ':' + r.result.after.map((x) => x.hp).join(),
        );
        const keep = d.carryOptions.at(0);
        if (keep) d.carry(keep);
        if (d.done) break;
        d.next();
      }
      return log;
    };
    for (const setup of [SEQ, WHOLE]) expect(run(setup)).toEqual(run(setup));
  });

  it('uses 80 health and the same numbers in Whole and its forecast', () => {
    const d = new IntentDuel(['Tactics', 'Fortress'], 7, true, WHOLE);
    expect(d.state.self.hp).toBe(80);
    expect(d.state.foe.hp).toBe(80);
    const before: Pair<Board> = [b(78), b(80)];
    const r = clash(before, [s(['antidote']), s([])], WHOLE);
    expect(r.after[0].hp).toBe(80);
  });
});
