import { describe, expect, it } from 'vitest';
import { card, COLLECTION, defineTestCard, SANDBOX, STARTERS } from '../../src/game/combo/cards';
import { pilotTurn } from '../../src/game/combo/pilot';
import {
  demoGame,
  endPlayerTurn,
  newGame,
  play,
  whyNot,
  type Card,
  type Game,
  type GameEvent,
} from '../../src/game/combo/rules';
import { getCard } from '../../src/content/cards';

const uid = (g: Game, id: string, nth = 0) => {
  const c = g.sides[0].hand.filter((x) => x.id === id)[nth];
  if (!c) throw new Error(`no ${id} in hand: ${g.sides[0].hand.map((x) => x.id).join()}`);
  return c.uid;
};
const playId = (g: Game, id: string, chosen?: string) => {
  const r = play(g, uid(g, id), chosen === undefined ? undefined : uid(g, chosen));
  if (r.error) throw new Error(r.error);
  return r;
};
/** A bare test state: the player's hand, Powers and piles set directly; a big unshielded rival. */
function setup(o: {
  hand: string[];
  powers?: string[];
  draw?: string[];
  discard?: string[];
  energy?: number;
  rivalHp?: number;
  hp?: number;
}) {
  const { game: g } = newGame({
    seed: 5,
    deck: ['quick_jab'],
    rival: 'Fortress',
    mode: 'fixed',
    maxHp: o.rivalHp ?? 80,
  });
  const make = (ids: string[] = []): Card[] => ids.map((id) => ({ uid: g.nextUid++, id }));
  const me = g.sides[0];
  me.hand = make(o.hand);
  me.powers = make(o.powers);
  me.draw = make(o.draw);
  me.discard = make(o.discard);
  me.energy = o.energy ?? 3;
  me.hp = me.maxHp = o.hp ?? 80;
  g.sides[1].shield = 0;
  return g;
}
const hits = (es: GameEvent[]) => es.filter((e) => e.kind === 'hit' && e.target === 1);
const dealt = (es: GameEvent[]) => hits(es).reduce((a, e) => a + (e.amount ?? 0) - (e.blocked ?? 0), 0);

describe('Brief 006 teaching hands', () => {
  it('1: Rapid Guard gives 24 shield and 12 damage, Shield Bash then deals 24', () => {
    const g = demoGame(0).game;
    expect(g.sides[0].powers.map((p) => p.id)).toEqual(['living_armour', 'fortress']);
    const a = playId(g, 'rapid_guard');
    expect(a.game.sides[0].shield).toBe(24);
    expect(80 - a.game.sides[1].hp).toBe(12);
    expect(a.events.filter((e) => e.kind === 'shield_gain').map((e) => e.amount)).toEqual([6, 6, 6, 6]);
    const b = playId(a.game, 'shield_bash');
    expect(b.game.sides[0].shield).toBe(0);
    expect(dealt(b.events)).toBe(24);
  });
  it('2: Echo, Overcharge, Flurry deals ten hits of 6 (60) and returns 2 energy for a follow-up', () => {
    let g = demoGame(1).game;
    g = playId(g, 'echo').game;
    g = playId(g, 'overcharge').game;
    const r = playId(g, 'flurry');
    expect(hits(r.events).map((e) => e.amount)).toEqual(Array(10).fill(6));
    expect(dealt(r.events)).toBe(60);
    expect(r.events.filter((e) => e.kind === 'energy').length).toBe(2);
    expect(r.game.sides[0].energy).toBe(2);
    expect(whyNot(r.game, 0, uid(r.game, 'heavy_swing'))).toBeUndefined();
    const follow = playId(r.game, 'heavy_swing');
    expect(dealt(follow.events)).toBe(9); // Aftershock still adds 1; Overcharge was used
  });
  it('3: Rummage gains 2 shield and deals 1, then Red Ink and Bargain turn 3 health into 8 shield and 4 damage', () => {
    const g = demoGame(2).game;
    const a = playId(g, 'rummage', 'heavy_swing');
    expect(a.game.sides[0].shield).toBe(2);
    expect(dealt(a.events)).toBe(1);
    expect(a.game.sides[0].hand.slice(-2).map((c) => c.id)).toEqual(['desperate_bargain', 'red_ink']);
    const b = playId(a.game, 'red_ink');
    const c = playId(b.game, 'desperate_bargain');
    expect(c.game.sides[0].hp).toBe(77);
    expect(c.game.sides[0].energy).toBe(b.game.sides[0].energy + 1);
    expect(c.game.sides[0].shield - b.game.sides[0].shield).toBe(8);
    expect(dealt(c.events)).toBe(4);
  });
});

describe('Brief 006 resolution rules', () => {
  it('every sandbox card does something visible when played (no silent no-ops)', () => {
    expect(SANDBOX).toHaveLength(24);
    for (const id of SANDBOX.map((c) => c.id)) {
      const g = setup({
        hand: [id, 'quick_jab', 'guard_up'],
        draw: ['guard_up', 'guard_up', 'guard_up'],
        energy: 5,
      });
      g.sides[1].poison = 2;
      g.turn.lastAttack = 'quick_jab';
      const r = play(g, uid(g, id), card(id).target ? uid(g, 'guard_up') : undefined);
      expect(r.error, id).toBeUndefined();
      const effects = r.events.filter((e) => !['play', 'pay', 'trigger'].includes(e.kind));
      expect(effects.length, id).toBeGreaterThan(0);
    }
  });
  it('draws reshuffle the discard when the pile runs out, and draw as many as exist', () => {
    const g = setup({ hand: ['brainwave'], draw: ['quick_jab'], discard: ['guard_up'] });
    const r = playId(g, 'brainwave');
    const kinds = r.events.map((e) => e.kind);
    expect(kinds).toContain('reshuffle');
    expect(kinds).toContain('draw_empty');
    // Brainwave itself is still resolving, so only the two pile cards can be drawn.
    expect(r.game.sides[0].hand.map((c) => c.id).sort()).toEqual(['guard_up', 'quick_jab']);
  });
  it('Mirror Ink needs an Attack first; its copy costs the printed amount and vanishes when played', () => {
    const g = setup({ hand: ['mirror_ink', 'heavy_swing'], energy: 5 });
    expect(whyNot(g, 0, uid(g, 'mirror_ink'))).toMatch(/Attack first/);
    const a = playId(playId(g, 'heavy_swing').game, 'mirror_ink');
    const copy = a.game.sides[0].hand.find((c) => c.temp);
    expect(copy?.id).toBe('heavy_swing');
    expect(a.game.sides[0].energy).toBe(2);
    const b = play(a.game, copy?.uid ?? 0);
    expect(b.game.sides[0].energy).toBe(0);
    expect(b.events.some((e) => e.kind === 'vanish')).toBe(true);
    expect(b.game.sides[0].discard.some((c) => c.temp)).toBe(false);
  });
  it('a copy left in hand vanishes at the end of the turn instead of being discarded', () => {
    const g = setup({ hand: ['mirror_ink', 'quick_jab'], energy: 2 });
    const a = playId(playId(g, 'quick_jab').game, 'mirror_ink');
    const end = endPlayerTurn(a.game);
    expect(end.events.some((e) => e.kind === 'vanish' && e.reason === 'cleanup')).toBe(true);
    const all = [...end.game.sides[0].discard, ...end.game.sides[0].draw, ...end.game.sides[0].hand];
    expect(all.some((c) => c.temp)).toBe(false);
  });
  it('Rummage refuses without another target and cancelling costs nothing; cleanup discards do not feed Recycling', () => {
    const lone = setup({ hand: ['rummage'], powers: ['recycling'] });
    expect(whyNot(lone, 0, uid(lone, 'rummage'))).toMatch(/another card/);
    const g = setup({
      hand: ['rummage', 'quick_jab'],
      powers: ['recycling'],
      draw: ['guard_up', 'guard_up'],
    });
    const self = play(g, uid(g, 'rummage'), uid(g, 'rummage'));
    expect(self.error).toBeDefined();
    expect(self.game).toBe(g);
    const none = play(g, uid(g, 'rummage'));
    expect(none.error).toMatch(/Choose/);
    const done = playId(g, 'rummage', 'quick_jab');
    expect(done.events.filter((e) => e.kind === 'discard' && e.reason === 'chosen')).toHaveLength(1);
    expect(done.game.sides[0].shield).toBe(1);
    const end = endPlayerTurn(done.game);
    expect(end.events.filter((e) => e.kind === 'discard' && e.reason === 'cleanup').length).toBeGreaterThan(
      0,
    );
    expect(end.events.filter((e) => e.kind === 'shield_gain' && e.actor === 0)).toHaveLength(0);
  });
  it('poison goes through shield at the end of the poisoned side’s turn, then decays by one', () => {
    const g = setup({ hand: [] });
    g.sides[0].poison = 4;
    g.sides[0].shield = 10;
    const end = endPlayerTurn(g);
    const tick = end.events.find((e) => e.kind === 'poison_tick' && e.target === 0);
    expect(tick?.amount).toBe(4);
    expect(tick?.after.hp[0]).toBe(76);
    expect(tick?.after.poison[0]).toBe(3);
  });
  it('healing caps at max health and Renewed Strength deals only what was actually recovered', () => {
    const g = setup({ hand: ['second_chance'], powers: ['renewed_strength'], draw: ['guard_up'] });
    g.sides[0].hp = 78;
    const r = playId(g, 'second_chance');
    expect(r.game.sides[0].hp).toBe(80);
    expect(dealt(r.events)).toBe(2);
  });
  it('Unstable Reactor fires only when a payment takes energy from positive to zero; bonus energy expires', () => {
    const g = setup({ hand: ['quick_jab', 'desperate_bargain'], powers: ['unstable_reactor'], energy: 1 });
    const a = playId(g, 'quick_jab');
    expect(dealt(a.events)).toBe(4 + 5);
    const b = playId(a.game, 'desperate_bargain'); // costs 0 at 0 energy: no Reactor
    expect(dealt(b.events)).toBe(0);
    expect(b.game.sides[0].energy).toBe(1);
    const end = endPlayerTurn(b.game);
    expect(end.events.find((e) => e.kind === 'turn_end' && e.actor === 0)?.after.energy[0]).toBe(0);
  });
  it('Powers trigger in activation order and never see their own play; Fortress copies stack', () => {
    const g = setup({
      hand: ['guard_up', 'quick_jab', 'second_wind', 'guard_up'],
      powers: ['fortress', 'fortress', 'living_armour'],
      draw: ['quick_jab'],
      energy: 5,
    });
    const a = playId(g, 'guard_up');
    expect(a.events.find((e) => e.kind === 'shield_gain')?.amount).toBe(16);
    expect(dealt(a.events)).toBe(8);
    const b = playId(playId(a.game, 'quick_jab').game, 'second_wind'); // third play: Second Wind does not see it
    expect(b.events.some((e) => e.kind === 'draw')).toBe(false);
    const c = playId(b.game, 'guard_up'); // fourth play
    expect(c.events.some((e) => e.kind === 'draw')).toBe(false);
  });
  it('HP costs bypass shield and can lose the match; lethal stops the chain at once', () => {
    const g = setup({ hand: ['desperate_bargain'], hp: 3 });
    g.sides[0].shield = 20;
    const r = playId(g, 'desperate_bargain');
    expect(r.game.over).toEqual({ winner: 1, reason: 'ko' });
    expect(r.events.some((e) => e.kind === 'energy')).toBe(false);
    const f = setup({ hand: ['flurry'], rivalHp: 5 });
    const k = playId(f, 'flurry');
    expect(hits(k.events)).toHaveLength(3);
    expect(k.game.over).toEqual({ winner: 0, reason: 'ko' });
  });
  it('a large hand is fine (no hand limit)', () => {
    const g = setup({
      hand: ['brainwave', 'brainwave', 'brainwave', 'brainwave'],
      draw: Array<string>(20).fill('quick_jab'),
      energy: 4,
    });
    let s = g;
    for (let k = 0; k < 4; k++) s = playId(s, 'brainwave').game;
    expect(s.sides[0].hand).toHaveLength(12);
  });
  it('attributes every event to an actor, a source card and its cause', () => {
    const g = demoGame(0).game;
    const r = playId(g, 'rapid_guard');
    const armour = r.events.filter((e) => e.kind === 'hit');
    for (const h of armour) {
      expect(h.source?.id).toBe('living_armour');
      const trig = r.events.find((e) => e.id === h.parent);
      expect(trig?.kind).toBe('trigger');
      const gain = r.events.find((e) => e.id === trig?.parent);
      expect(gain?.kind).toBe('shield_gain');
      expect(gain?.source?.id).toBe('rapid_guard');
      expect(h.actor).toBe(0);
      expect(h.target).toBe(1);
    }
    // Each gain finishes its own hit before the next gain starts.
    expect(r.events.filter((e) => e.kind === 'shield_gain' || e.kind === 'hit').map((e) => e.kind)).toEqual(
      Array(4).fill(['shield_gain', 'hit']).flat(),
    );
  });
  it('event snapshots end on the final state (normal playback and instant agree)', () => {
    let g = demoGame(1).game;
    for (const id of ['echo', 'overcharge', 'flurry']) {
      const r = playId(g, id);
      const last = r.events.at(-1)?.after;
      g = r.game;
      expect(last?.hp).toEqual([g.sides[0].hp, g.sides[1].hp]);
      expect(last?.shield).toEqual([g.sides[0].shield, g.sides[1].shield]);
      expect(last?.energy).toEqual([g.sides[0].energy, g.sides[1].energy]);
    }
  });
  it('rolls back an artificial automatic loop to before the play, with a diagnostic', () => {
    const remove = defineTestCard({
      id: 'test_loop',
      name: 'Test Loop',
      cost: 0,
      kind: 'power',
      theme: 'life',
      group: 'neutral',
      art: 'spark',
      text: 'Test only.',
      ops: [],
      triggers: [{ on: 'hp_cost', ops: () => [{ op: 'lose_hp', amount: 0 }] }],
    });
    try {
      const g = setup({ hand: ['desperate_bargain'], powers: ['test_loop'] });
      const r = play(g, uid(g, 'desperate_bargain'));
      expect(r.loop).toBeDefined();
      expect(r.error).toMatch(/loop/);
      expect(r.game).toBe(g);
      expect(g.sides[0].hp).toBe(80);
    } finally {
      remove();
    }
  });
  it('completes a large finite chain', () => {
    const hand = [...Array<string>(8).fill('echo'), ...Array<string>(3).fill('overcharge'), 'flurry'];
    const g = setup({
      hand,
      powers: ['aftershock', 'blood_battery', 'blood_battery'],
      energy: 12,
      rivalHp: 5000,
    });
    let s = g;
    for (let k = 0; k < 8; k++) s = playId(s, 'echo').game;
    for (let k = 0; k < 3; k++) s = playId(s, 'overcharge').game;
    const r = playId(s, 'flurry');
    expect(hits(r.events)).toHaveLength(45);
    expect(hits(r.events).every((e) => e.amount === 24)).toBe(true);
    expect(r.events.filter((e) => e.kind === 'energy')).toHaveLength(18);
  });
});

describe('Brief 006 matches', () => {
  it('the rival commits before the player acts and plays exactly that plan', () => {
    const { game } = newGame({ seed: 9, deck: STARTERS.Barrage ?? [], rival: 'Venom', mode: 'ramp' });
    const plan = game.plan.map((c) => c.uid);
    let g = game;
    for (const c of [...g.sides[0].hand]) {
      const r = play(g, c.uid, g.sides[0].hand.find((x) => x.uid !== c.uid)?.uid);
      if (!r.error) g = r.game;
    }
    expect(g.plan.map((c) => c.uid)).toEqual(plan);
    const end = endPlayerTurn(g);
    const rivalPlays = end.events
      .filter((e) => (e.kind === 'play' || e.kind === 'skip') && e.actor === 1)
      .map((e) => e.card?.uid);
    expect(rivalPlays).toEqual(plan);
  });
  it('the rival’s plan ignores the player’s private cards', () => {
    const a = newGame({ seed: 4, deck: STARTERS.Bulwark ?? [], rival: 'Fortress', mode: 'ramp' }).game;
    const b = newGame({ seed: 4, deck: STARTERS.Barrage ?? [], rival: 'Fortress', mode: 'ramp' }).game;
    expect(a.plan.map((c) => c.id)).toEqual(b.plan.map((c) => c.id));
  });
  it('restarts deterministically and every pilot match ends', () => {
    const run = () => {
      let g = newGame({
        seed: 12,
        deck: STARTERS['Blood & Venom'] ?? [],
        rival: 'Venom',
        mode: 'fixed',
      }).game;
      const trace: number[] = [];
      while (!g.over) {
        g = pilotTurn(g).game;
        trace.push(g.sides[0].hp, g.sides[1].hp);
      }
      return trace;
    };
    expect(run()).toEqual(run());
  });
  it('the sandbox is isolated from the real card pool', () => {
    const before = JSON.stringify(STARTERS);
    newGame({ seed: 1, deck: STARTERS.Bulwark ?? [], rival: 'Fortress', mode: 'ramp' });
    expect(JSON.stringify(STARTERS)).toBe(before);
    expect(getCard('quick_jab').effects).toEqual([{ op: 'damage', amount: 4 }]);
    // 24 brief 006 cards, 10 brief 007 cards and 8 basics.
    expect(COLLECTION).toHaveLength(42);
  });
});
