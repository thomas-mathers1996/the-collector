// Brief 007: Engine Battles rules (src/game/combo/rules.ts).
import { describe, expect, it } from 'vitest';
import { card, COLLECTION, ENGINE_STARTERS } from '../../src/game/combo/cards';
import { pilotTurn } from '../../src/game/combo/enginePilot';
import {
  endPlayerTurn,
  forecast,
  newGame,
  play,
  planRival,
  targetsFor,
  whyNot,
  type Card,
  type Game,
  type GameEvent,
} from '../../src/game/combo/rules';

interface SideSetup {
  hand?: string[];
  powers?: string[];
  draw?: string[];
  discard?: string[];
  charge?: number;
  shield?: number;
  hp?: number;
  strength?: number;
}
/** A bare state against the Engineer: hands, Powers and piles set directly, no plan. */
function setup(me: SideSetup, them: SideSetup = {}, energy = 3) {
  const { game: g } = newGame({ seed: 7, deck: ['quick_jab'], rival: 'Engineer', mode: 'fixed' });
  const make = (ids: string[] = []): Card[] => ids.map((id) => ({ uid: g.nextUid++, id }));
  for (const [s, o] of [
    [g.sides[0], me],
    [g.sides[1], them],
  ] as const) {
    s.hand = make(o.hand);
    s.powers = make(o.powers);
    s.draw = make(o.draw);
    s.discard = make(o.discard);
    s.charge = o.charge ?? 0;
    s.shield = o.shield ?? 0;
    s.hp = o.hp ?? 80;
    s.strength = o.strength ?? 0;
  }
  g.sides[0].energy = energy;
  g.plan = [];
  g.planTargets = {};
  return g;
}
const mine = (g: Game, id: string, nth = 0) => {
  const c = g.sides[0].hand.filter((x) => x.id === id)[nth];
  if (!c) throw new Error(`no ${id} in hand`);
  return c.uid;
};
const power = (g: Game, seat: 0 | 1, id: string, nth = 0) => {
  const p = g.sides[seat].powers.filter((x) => x.id === id)[nth];
  if (!p) throw new Error(`no ${id} active`);
  return p.uid;
};
const ok = (r: ReturnType<typeof play>) => {
  if (r.error) throw new Error(r.error);
  return r;
};
const kinds = (es: GameEvent[], seat: 0 | 1) =>
  es.filter((e) => e.actor === seat && ['energy', 'charge', 'hit'].includes(e.kind)).map((e) => e.kind);
const hitsOn = (es: GameEvent[], target: 0 | 1) => es.filter((e) => e.kind === 'hit' && e.target === target);

describe('Brief 007 brief examples', () => {
  it('6 Charge with a Dynamo, Amplifier and Turret predicts 10 incoming', () => {
    const g = setup(
      { hand: ['loose_wire', 'jam'] },
      { powers: ['dynamo', 'amplifier', 'auto_turret'], charge: 6 },
    );
    const f = forecast(g, 1);
    expect(f.chargeGain).toBe(4);
    expect(f.chargeAfter).toBe(10);
    expect(f.incoming).toBe(10);
  });
  it('a Wire leaves 2 Charge, then +4 and 6 incoming', () => {
    const g = setup(
      { hand: ['loose_wire', 'jam'], draw: ['quick_jab'] },
      { powers: ['dynamo', 'amplifier', 'auto_turret'], charge: 6 },
    );
    const r = ok(play(g, mine(g, 'loose_wire')));
    expect(r.game.sides[1].charge).toBe(2);
    expect(r.events.some((e) => e.kind === 'exhaust' && e.card?.id === 'loose_wire')).toBe(true);
    expect([...r.game.sides[0].discard, ...r.game.sides[0].draw].some((c) => c.id === 'loose_wire')).toBe(
      false,
    );
    expect(r.game.sides[0].hand.map((c) => c.id)).toContain('quick_jab');
    expect(forecast(r.game, 1).incoming).toBe(6);
  });
  it('Jam on the Turret prevents its shot, Charge still grows, and the Turret comes back after', () => {
    const g = setup({ hand: ['jam'] }, { powers: ['dynamo', 'amplifier', 'auto_turret'], charge: 6 });
    const turret = power(g, 1, 'auto_turret');
    const r = ok(play(g, mine(g, 'jam'), turret));
    expect(forecast(r.game, 1).shots).toEqual([]);
    expect(r.game.sides[1].powers.find((p) => p.uid === turret)?.silencedUntil).toBeDefined();
    // The rival's turn: no shot, Charge 6 → 10, and the Turret is restored when its turn ends.
    const e = endPlayerTurn(r.game);
    expect(hitsOn(e.events, 0).filter((h) => h.source?.uid === turret)).toEqual([]);
    expect(e.events.some((x) => x.kind === 'restore' && x.card?.uid === turret)).toBe(true);
    expect(e.game.sides[1].powers.find((p) => p.uid === turret)?.silencedUntil).toBeUndefined();
    expect(e.game.sides[1].charge).toBe(10);
    expect(forecast(e.game, 1).chargeAfter).toBe(14);
  });
});

describe('Brief 007 start of turn', () => {
  it('runs in a fixed order (energy, Charge, Turrets) whatever the installation order', () => {
    const order = (powers: string[]) => {
      const g = setup({}, { powers, charge: 1 });
      return kinds(endPlayerTurn(g).events, 1).slice(0, 3);
    };
    expect(order(['auto_turret', 'dynamo', 'generator'])).toEqual(['energy', 'charge', 'hit']);
    expect(order(['generator', 'dynamo', 'auto_turret'])).toEqual(['energy', 'charge', 'hit']);
  });
  it('nothing fires or pays out on installation', () => {
    const g = setup({ hand: ['dynamo', 'auto_turret'], charge: 5 });
    const a = ok(play(g, mine(g, 'dynamo')));
    const b = ok(play(a.game, mine(a.game, 'auto_turret')));
    for (const e of [...a.events, ...b.events]) expect(['charge', 'hit']).not.toContain(e.kind);
    expect(b.game.sides[0].charge).toBe(5);
  });
  it('stacks: two Amplifiers make each gain ×4; two Dynamos gain twice; two Turrets fire twice; Generators add energy', () => {
    const g = setup(
      {},
      {
        powers: [
          'dynamo',
          'dynamo',
          'amplifier',
          'amplifier',
          'auto_turret',
          'auto_turret',
          'generator',
          'generator',
        ],
      },
    );
    const f = forecast(g, 1);
    expect(f.chargeGain).toBe(16);
    expect(f.shots.map((s) => s.amount)).toEqual([16, 16]);
    expect(f.energy).toBe(5);
  });
  it('Turret damage hits the shield the player just built and is ordinary shieldable damage', () => {
    const g = setup({ hand: ['guard_up'] }, { powers: ['auto_turret'], charge: 7 });
    const r = ok(play(g, mine(g, 'guard_up')));
    expect(forecast(r.game, 1).incoming).toBe(3);
    const e = endPlayerTurn(r.game);
    const shot = hitsOn(e.events, 0)[0];
    expect(shot).toMatchObject({ amount: 7, blocked: 4 });
  });
  it('a lethal start stops all further automatic work', () => {
    const g = setup({ hp: 5 }, { powers: ['auto_turret', 'auto_turret'], charge: 6 });
    const e = endPlayerTurn(g);
    expect(e.game.over).toMatchObject({ winner: 1 });
    expect(hitsOn(e.events, 0)).toHaveLength(1);
    expect(e.events.some((x) => x.kind === 'play')).toBe(false);
  });
  it('both seats run engines, each at its own turn start', () => {
    const g = setup(
      { powers: ['dynamo', 'auto_turret'], charge: 2 },
      { powers: ['dynamo', 'auto_turret'], charge: 3 },
    );
    const e = endPlayerTurn(g);
    const rivalShot = hitsOn(e.events, 0)[0];
    const myShot = hitsOn(e.events, 1).find((h) => h.source?.id === 'auto_turret');
    expect(rivalShot?.amount).toBe(5);
    expect(myShot?.amount).toBe(4);
    expect(e.events.indexOf(rivalShot as GameEvent)).toBeLessThan(e.events.indexOf(myShot as GameEvent));
  });
  it('Discharge spends all Charge for one printed hit of twice that', () => {
    const g = setup({ hand: ['discharge'], charge: 6, strength: 1 });
    const r = ok(play(g, mine(g, 'discharge')));
    expect(hitsOn(r.events, 1).map((h) => h.amount)).toEqual([13]);
    expect(r.game.sides[0].charge).toBe(0);
  });
});

describe('Brief 007 statuses', () => {
  it('Strength adds to each printed hit with Aftershock before Overcharge; Shield Bash too; not triggered damage', () => {
    const g = setup({
      hand: ['overcharge', 'flurry', 'shield_bash'],
      powers: ['aftershock'],
      strength: 1,
      shield: 5,
    });
    const a = ok(play(g, mine(g, 'overcharge')));
    const b = ok(play(a.game, mine(a.game, 'flurry')));
    expect(hitsOn(b.events, 1).map((h) => h.amount)).toEqual([8, 8, 8, 8, 8]);
    const c = ok(play(b.game, mine(b.game, 'shield_bash')));
    expect(hitsOn(c.events, 1).map((h) => h.amount)).toEqual([7]);
    const t = setup({ hand: ['rapid_guard'], powers: ['living_armour'], strength: 3 });
    expect(hitsOn(ok(play(t, mine(t, 'rapid_guard'))).events, 1).map((h) => h.amount)).toEqual([1, 1, 1, 1]);
  });
  it('Weakness subtracts after the bonuses and before multipliers, never below 0, and expires after the next turn', () => {
    const g = setup({ hand: ['sapping_strike'] });
    const r = ok(play(g, mine(g, 'sapping_strike')));
    expect(r.game.sides[1].weakness).toBe(1);
    // The rival's Quick Jab deals 3 this round; the Weakness ends with the rival's turn.
    const rival = r.game.sides[1];
    rival.hand = [{ uid: 900, id: 'quick_jab' }];
    r.game.plan = [{ uid: 900, id: 'quick_jab' }];
    const e = endPlayerTurn(r.game);
    expect(hitsOn(e.events, 0)[0]?.amount).toBe(3);
    expect(e.events.some((x) => x.kind === 'weakness_end' && x.target === 1)).toBe(true);
    expect(e.game.sides[1].weakness).toBe(0);
    const w = setup({ hand: ['flurry'] });
    w.sides[0].weakness = 3;
    w.sides[0].weakUntil = 9;
    expect(hitsOn(ok(play(w, mine(w, 'flurry'))).events, 1)).toEqual([]);
  });
  it('Thorns answer each printed hit that costs health, before the next hit, and lethal stops a Flurry', () => {
    const g = setup({ hand: ['flurry', 'echo'], strength: 1 }, { powers: ['barbed_guard'] });
    const a = ok(play(g, mine(g, 'echo')));
    const r = ok(play(a.game, mine(a.game, 'flurry')));
    const seq = r.events.filter((e) => e.kind === 'hit').map((e) => `${String(e.actor)}:${String(e.amount)}`);
    expect(seq).toEqual(Array(10).fill(['0:3', '1:2']).flat());
    expect(r.game.sides[0].hp).toBe(60);
    // A Flurry that kills itself on Thorns stops at once.
    const d = setup({ hand: ['flurry'], hp: 3 }, { powers: ['barbed_guard'] });
    const k = ok(play(d, mine(d, 'flurry')));
    expect(k.game.over).toMatchObject({ winner: 1 });
    expect(hitsOn(k.events, 1)).toHaveLength(2);
    // A lethal hit ends the duel before retaliation.
    const l = setup({ hand: ['quick_jab'], hp: 1 }, { powers: ['barbed_guard'], hp: 4 });
    const m = ok(play(l, mine(l, 'quick_jab')));
    expect(m.game.over).toMatchObject({ winner: 0 });
    expect(hitsOn(m.events, 0)).toEqual([]);
  });
  it('Thorns ignore Power damage and shielded hits', () => {
    const g = setup({ hand: ['rapid_guard'], powers: ['living_armour'] }, { powers: ['barbed_guard'] });
    expect(hitsOn(ok(play(g, mine(g, 'rapid_guard'))).events, 0)).toEqual([]);
    const s = setup({ hand: ['quick_jab'] }, { powers: ['barbed_guard'], shield: 10 });
    expect(hitsOn(ok(play(s, mine(s, 'quick_jab'))).events, 0)).toEqual([]);
  });
  it('poison is unchanged: through shield at the end of the poisoned side’s turn, then decays', () => {
    const g = setup({ hand: ['bitter_brew'] }, { shield: 9 });
    const r = ok(play(g, mine(g, 'bitter_brew')));
    const e = endPlayerTurn(r.game);
    expect(e.events.find((x) => x.kind === 'poison_tick')).toMatchObject({ target: 1, amount: 3 });
    expect(e.game.sides[1].poison).toBe(2);
  });
});

describe('Brief 007 disruption', () => {
  it('Jam refuses before payment: no target, an already silenced Power, or a missing choice', () => {
    const none = setup({ hand: ['jam', 'sabotage'] });
    expect(play(none, mine(none, 'jam')).error).toMatch(/enemy Power/);
    const g = setup({ hand: ['jam', 'jam', 'sabotage'] }, { powers: ['auto_turret', 'dynamo'] });
    const t = power(g, 1, 'auto_turret');
    expect(whyNot(g, 0, mine(g, 'jam'))).toMatch(/Choose/);
    const a = ok(play(g, mine(g, 'jam'), t));
    const again = play(a.game, mine(a.game, 'jam'), t);
    expect(again.error).toMatch(/already silenced/);
    expect(again.game).toBe(a.game);
    expect(a.game.sides[0].energy).toBe(2);
    // Sabotage may take a silenced Power.
    expect(targetsFor(a.game, 0, 'sabotage')).toContain(t);
    expect(targetsFor(a.game, 0, 'jam')).not.toContain(t);
  });
  it('targets one exact copy when two are active', () => {
    const g = setup({ hand: ['jam'] }, { powers: ['auto_turret', 'auto_turret'], charge: 4 });
    const second = power(g, 1, 'auto_turret', 1);
    const r = ok(play(g, mine(g, 'jam'), second));
    expect(r.game.sides[1].powers.map((p) => p.silencedUntil !== undefined)).toEqual([false, true]);
    expect(forecast(r.game, 1).shots.map((s) => s.uid)).toEqual([power(g, 1, 'auto_turret', 0)]);
  });
  it('silence switches off continuous and triggered effects at once (Fortress, Thorns)', () => {
    const g = setup({ hand: ['jam', 'quick_jab'] }, { powers: ['barbed_guard'] });
    const a = ok(play(g, mine(g, 'jam'), power(g, 1, 'barbed_guard')));
    expect(hitsOn(ok(play(a.game, mine(a.game, 'quick_jab'))).events, 0)).toEqual([]);
  });
  it('Sabotage shuffles only that instance into its owner’s pile; replaying a Dynamo makes two new Wires', () => {
    const g = setup({ hand: ['sabotage'], draw: ['quick_jab'] }, { powers: ['dynamo', 'dynamo'], charge: 3 });
    const first = power(g, 1, 'dynamo');
    const r = ok(play(g, mine(g, 'sabotage'), first));
    expect(r.game.sides[1].powers.map((p) => p.uid)).toEqual([power(g, 1, 'dynamo', 1)]);
    expect(r.game.sides[1].draw.some((c) => c.uid === first)).toBe(true);
    expect(r.game.sides[1].charge).toBe(3);
    // The rival draws it later and plays it again: two more Wires for the player.
    const s = r.game.sides[1];
    s.draw = s.draw.filter((c) => c.uid !== first);
    s.hand = [{ uid: first, id: 'dynamo' }];
    s.energy = 3;
    r.game.turn = { ...r.game.turn, seat: 1 };
    const again = ok(play(r.game, first, undefined, 1));
    expect(again.events.find((e) => e.kind === 'wires')).toMatchObject({ target: 0, amount: 2 });
    expect(again.game.sides[0].draw.filter((c) => c.id === 'loose_wire')).toHaveLength(2);
  });
  it('Wires go into the opposing draw pile only, with no free draw; ignored Wires discard and come back', () => {
    const g = setup(
      { hand: ['dynamo'], draw: ['quick_jab'] },
      { hand: ['quick_jab'], draw: ['guard_up', 'heavy_swing'], discard: ['ramplate'] },
    );
    g.plan = [{ ...(g.sides[1].hand[0] as Card) }];
    const before = structuredClone(g.sides[1]);
    const r = ok(play(g, mine(g, 'dynamo')));
    const them = r.game.sides[1];
    expect(them.hand).toEqual(before.hand);
    expect(them.discard).toEqual(before.discard);
    expect(r.game.plan).toEqual(g.plan);
    expect(them.draw.filter((c) => c.id === 'loose_wire')).toHaveLength(2);
    expect(them.draw.filter((c) => c.id !== 'loose_wire')).toEqual(before.draw);
    // An unplayed Wire is discarded at cleanup and returns through a reshuffle.
    const w = setup({ hand: ['loose_wire'], discard: [] });
    w.sides[0].draw = [];
    const e = endPlayerTurn(w);
    const back = [...e.game.sides[0].hand, ...e.game.sides[0].draw, ...e.game.sides[0].discard];
    expect(back.some((c) => c.id === 'loose_wire')).toBe(true);
  });
  it('a Wire with nothing to draw still works', () => {
    const g = setup({ hand: ['loose_wire'] }, { charge: 1 });
    const r = ok(play(g, mine(g, 'loose_wire')));
    expect(r.events.some((e) => e.kind === 'draw_empty')).toBe(true);
    expect(r.game.sides[1].charge).toBe(0);
  });
});

describe('Brief 007 rival plans', () => {
  it('commits from its own hand and public state only; private cards change nothing', () => {
    const g = setup(
      { hand: ['quick_jab'], powers: ['auto_turret', 'dynamo'] },
      { hand: ['jam', 'sapping_strike', 'quick_jab'] },
    );
    g.rival = 'Controller';
    const a = planRival(g);
    g.sides[0].hand = [{ uid: 990, id: 'heavy_swing' }];
    g.sides[0].draw = [{ uid: 991, id: 'loose_wire' }];
    const b = planRival(g);
    expect(b).toEqual(a);
    expect(Object.keys(a.targets)).toHaveLength(a.cards.filter((c) => card(c.id).target).length);
  });
  it('skips Jam when there is no valid target', () => {
    const g = setup({ hand: ['quick_jab'] }, { hand: ['jam', 'jam', 'quick_jab'] });
    g.rival = 'Controller';
    expect(planRival(g).cards.map((c) => c.id)).toEqual(['quick_jab']);
  });
  it('a jammed Generator makes a planned card unaffordable: it is skipped and later affordable cards still play', () => {
    const g = setup(
      { hand: ['jam'] },
      { powers: ['generator'], hand: ['heavy_swing', 'quick_jab', 'quick_jab'] },
    );
    g.sides[1].charge = 0;
    const [hs, j1, j2] = g.sides[1].hand as [Card, Card, Card];
    g.plan = [hs, j1, j2];
    const r = ok(play(g, mine(g, 'jam'), power(g, 1, 'generator')));
    const e = endPlayerTurn(r.game);
    const rivalPlays = e.events.filter((x) => x.actor === 1 && (x.kind === 'play' || x.kind === 'skip'));
    expect(rivalPlays.map((x) => `${x.kind}:${x.card?.id ?? ''}`)).toEqual([
      'play:heavy_swing',
      'play:quick_jab',
      'skip:quick_jab',
    ]);
  });
  it('an announced target that is gone fizzles without spending energy', () => {
    const g = setup({}, { hand: ['jam', 'quick_jab'] });
    g.sides[0].powers = [{ uid: 700, id: 'dynamo' }];
    const [jam, jab] = g.sides[1].hand as [Card, Card];
    g.plan = [jam, jab];
    g.planTargets = { [jam.uid]: 701 };
    const e = endPlayerTurn(g);
    expect(e.events.find((x) => x.kind === 'skip')).toMatchObject({ reason: 'fizzle' });
    expect(e.events.find((x) => x.kind === 'play' && x.actor === 1)?.card?.id).toBe('quick_jab');
  });
});

describe('Brief 007 matches', () => {
  it('event snapshots end on the final state, Charge and statuses included', () => {
    const g = setup(
      { hand: ['battle_cry', 'sapping_strike'] },
      { powers: ['dynamo', 'auto_turret'], charge: 3 },
    );
    const a = ok(play(g, mine(g, 'battle_cry')));
    const b = ok(play(a.game, mine(a.game, 'sapping_strike')));
    const e = endPlayerTurn(b.game);
    const last = e.events.at(-1)?.after;
    const [p, q] = e.game.sides;
    expect(last).toEqual({
      hp: [p.hp, q.hp],
      shield: [p.shield, q.shield],
      poison: [p.poison, q.poison],
      energy: [p.energy, q.energy],
      charge: [p.charge, q.charge],
      strength: [p.strength, q.strength],
      weakness: [p.weakness, q.weakness],
    });
  });
  it('Wires and played cards never change the decks or the collection', () => {
    const before = JSON.stringify(ENGINE_STARTERS);
    let g = newGame({ seed: 3, deck: ENGINE_STARTERS.Control ?? [], rival: 'Engineer', mode: 'fixed' }).game;
    for (let i = 0; i < 6 && !g.over; i++) g = endPlayerTurn(g).game;
    expect(JSON.stringify(ENGINE_STARTERS)).toBe(before);
    expect(COLLECTION).not.toContain('loose_wire');
    expect(COLLECTION).toHaveLength(42);
  });
  it('replays deterministically from the seed', () => {
    const run = () => {
      let g = newGame({ seed: 11, deck: ENGINE_STARTERS.Engine ?? [], rival: 'Engineer', mode: 'ramp' }).game;
      const trace: unknown[] = [];
      while (!g.over && g.round < 12) {
        const r = endPlayerTurn(g);
        g = r.game;
        trace.push(r.events.map((e) => [e.kind, e.amount ?? 0]));
      }
      return trace;
    };
    expect(run()).toEqual(run());
  });
  it('every study duel ends, and the pilot replays it exactly', () => {
    const run = (deck: string, rival: string) => {
      let g = newGame({ seed: 5, deck: ENGINE_STARTERS[deck] ?? [], rival, mode: 'fixed' }).game;
      const trace: number[] = [];
      while (!g.over) {
        g = pilotTurn(g).game;
        trace.push(g.sides[0].hp, g.sides[1].hp, g.sides[1].charge);
      }
      return trace;
    };
    for (const [deck, rival] of [
      ['Rush', 'Engineer'],
      ['Engine', 'Aggressor'],
      ['Control', 'Controller'],
    ] as const)
      expect(run(deck, rival)).toEqual(run(deck, rival));
  });
});
