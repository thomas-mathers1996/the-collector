import { describe, expect, it } from 'vitest';
import { batch, defaults, Duel, fit, problems, seats } from '../../src/game/lab/model';
import { RULES } from '../../src/engine';

describe('Combat Lab', () => {
  it('keeps changes local and rejects invalid experiments', () => {
    const s = defaults();
    s.rules.startingHealth = 0;
    s.p1.deck.pop();
    expect(problems(s)).toHaveLength(2);
    expect(() => new Duel(s)).toThrow();
    expect(defaults().rules).toEqual(RULES);
    expect(defaults().p1.deck).toHaveLength(15);
  });

  it('resizes both decks without bypassing copy limits', () => {
    const s = defaults();
    s.rules.minDeckSize = s.rules.maxDeckSize = 25;
    s.rules.maxCopiesPerCard = 2;
    s.rules.maxCopiesPerPower = 1;
    for (const id of seats) s[id].deck = fit(s[id].deck, s.rules);
    expect(problems(s)).toEqual([]);
    s.rules.minDeckSize = s.rules.maxDeckSize = 40;
    s.rules.maxCopiesPerCard = 1;
    expect(fit([], s.rules)).toHaveLength(24);
  });

  it('supports a forced starter and a private hand on either side', () => {
    const s = defaults();
    s.first = 'p2';
    s.rules.startingHealth = 55;
    s.rules.cardsDrawnPerTurn = 6;
    const game = new Duel(s);
    expect(game.log[0]).toBe('Max goes first.');
    expect(game.view('p2').self.health).toBe(55);
    expect(game.view('p2').self.hand).toHaveLength(6);
    expect(game.view('p1').opponent).not.toHaveProperty('hand');
    game.act({ type: 'end_turn', player: 'p2' });
    expect(game.view('p1').self.hand).toHaveLength(7);
    expect(game.view('p2').opponent).not.toHaveProperty('hand');
  });

  it('replays a live match and reproduces batch results under the same seed', () => {
    const s = defaults();
    const live = new Duel(s);
    while (!live.view('p1').result) live.step();
    const replay = new Duel(s);
    for (const a of live.actions) replay.act(a);
    const end = live.view('p1');
    expect(replay.view('p1')).toEqual(end);
    expect(batch(s, 1)).toMatchObject({
      median: end.turn,
      plays: live.plays,
      triggers: live.triggers,
      p1: end.result?.kind === 'victory' && end.result.winner === 'p1' ? '100.0%' : '0.0%',
    });
  });
});

import { PowerTrial } from '../../src/game/lab/powerTrial';
import { createBattle, getView, type Action } from '../../src/engine';
import { CARDS } from '../../src/content/cards';

function scenario() {
  const {state} = createBattle({cards:CARDS,seed:1,firstPlayer:'p1',players:{
    p1:{name:'A',deck:['quick_jab','heavy_swing','venom_needle','guard_up','quick_jab']},
    p2:{name:'B',deck:['iron_memory']},
  }});
  const power = state.players.p2.drawPile.shift();
  if (!power) throw new Error('Missing test power');
  state.players.p2.powers.push(power);
  state.players.p2.shield = 7;
  const play = (id:string):Action => ({
    type:'play_card',player:'p1',instanceId:state.players.p1.hand.find(c=>c.cardId===id)?.instanceId ?? -1,
  });
  return {state,id:power.instanceId,play};
}

describe('Power targeting', () => {
  it('ignores shield, persists damage, discards the same instance and wastes overkill', () => {
    const {state,id,play} = scenario();
    const trial = new PowerTrial(8);
    const first = trial.act(state,play('quick_jab'),id);
    expect(trial.remaining(id)).toBe(4);
    const second = trial.act(first.state,play('heavy_swing'),id);
    expect(second.state.players.p2).toMatchObject({health:40,shield:7,powers:[],discardPile:[{instanceId:id}]});
    expect(state.players.p2.powers).toHaveLength(1);
    expect(trial.remaining(id)).toBe(8);
    expect(trial.counts).toMatchObject({destroyed:1,unused:1});
    const turn = trial.act(second.state,{type:'end_turn',player:'p1'});
    const replay = trial.act(turn.state,{type:'play_card',player:'p2',instanceId:id});
    expect(replay.state.players.p2.powers[0]?.instanceId).toBe(id);
    expect(trial.counts.replayed).toBe(1);
  });
  it('redirects only direct damage and rejects invalid targets', () => {
    const {state,id,play} = scenario();
    const t = new PowerTrial(4);
    expect(() => new PowerTrial(0).act(state,play('quick_jab'),id)).toThrow();
    expect(() => t.act(state,play('guard_up'),id)).toThrow();
    expect(() => t.act(state,play('quick_jab'),-1)).toThrow();
    const result = t.act(state,play('venom_needle'),id);
    expect(result.state.players.p2).toMatchObject({shield:7,poison:2,health:40});
    expect(t.remaining(id)).toBe(3);
  });
  it('distinguishes ignoring, focusing and choosing lethal', () => {
    const {state,id,play} = scenario();
    const t = new PowerTrial(4);
    const pick = (p:'face'|'selective'|'focus') => t.target(getView(state,'p1'),play('quick_jab'),p);
    expect(pick('face')).toBeUndefined();
    expect(pick('selective')).toBe(id);
    state.players.p2.shield = 0;
    state.players.p2.health = 4;
    expect(pick('focus')).toBe(id);
    expect(pick('selective')).toBeUndefined();
  });
});

it('labels the human even when seated second and keeps shared screens neutral', () => {
  const s = defaults();
  s.first = 'p2';
  s.p2.human = true;
  expect(new Duel(s).log[0]).toBe('P2 goes first.');
  s.p1.human = false;
  const game = new Duel(s);
  expect(game.log[0]).toBe('You go first.');
  expect(game.view('p2').self.name).toBe('You');
  expect(game.view('p2').opponent.name).toBe('Max');
  s.p2.human = false;
  expect(new Duel(s).log[0]).toBe('P2 goes first.');
});

import {
  budget,
  deal,
  activate,
  legal,
  reveal,
  resolve,
  settle,
  start,
  standard,
  view,
  visible,
  type Pair,
  type Side,
} from '../../src/game/lab/simultaneous';
import { choose, prepare, scenario as trialDeck, styles } from '../../src/game/lab/planner';
import { Table } from '../../src/game/lab/table';

describe('Simultaneous Lab', () => {
  const empty = () => start([], 1);
  const fight = (a: string[], b: string[] = []) => resolve([empty(), empty()], [a, b]);
  it('applies defence before attacks and snapshots both strikes before damage', () => {
    expect(fight(['guard_up'], ['quick_jab'])[0].hp).toBe(40);
    expect(fight(['stonewall', 'ramplate'], ['spark', 'heavy_swing']).map((s) => s.hp)).toEqual([36, 36]);
    expect(fight(['stonewall'], ['shatter'])[0].hp).toBe(38);
    expect(fight(['counterpoint'], ['shield_tap']).map((s) => s.hp)).toEqual([39, 39]);
    const a = empty();
    a.hp = 4;
    expect(
      resolve([a, a], [['quick_jab', 'bitter_brew'], ['quick_jab']]).map((s) => [s.hp, s.poison]),
    ).toEqual([
      [0, 0],
      [0, 0],
    ]);
    expect(a.hp).toBe(4);
  });
  it('orders poison, cleanse, burst, attack triggers and the final tick', () => {
    expect(fight(['bitter_brew', 'cultivate', 'catalytic_burst'])[1]).toMatchObject({ hp: 32, poison: 3 });
    expect(fight(['bitter_brew', 'cultivate', 'catalytic_burst'], ['spark', 'antidote'])[1]).toMatchObject({
      hp: 38,
      poison: 0,
    });
    expect(fight(['spore_engine', 'venom_needle', 'noxious_guard'])[1]).toMatchObject({ hp: 35, poison: 3 });
    expect(fight(['resonance', 'arcane_note', 'echo_pulse'])[1].hp).toBe(33);
    expect(fight(['deep_breath', 'spark', 'flicker', 'haymaker'])[1].hp).toBe(18);
    const a = empty();
    a.hp = 37;
    expect(resolve([a, a], [['antidote'], []])[0].hp).toBe(39);
  });
  it('requires upfront energy for Flicker and carries growth and half shield', () => {
    expect(budget(['spark', 'quick_jab', 'flicker', 'heavy_swing'], 0)).toBe(3);
    expect(budget(['flicker'], 2)).toBe(1);
    const s = empty();
    Object.assign(s, fight(['grow', 'iron_memory', 'stonewall'])[0]);
    deal(s, 2, standard);
    expect([s.shield, s.energy]).toEqual([2, 5]);
    deal(s, 8, standard);
    expect(s.energy).toBe(8);
  });
  it('cannot recycle activated draws, overdraw, or react with a draw', () => {
    const a = start(['spark'], 1);
    a.energy = 3;
    a.hand = ['deep_breath', 'arcane_note'];
    expect(activate(a, 'deep_breath')).toBe(true);
    expect(a.extra).toBe(1);
    expect(activate(a, 'arcane_note')).toBe(false);
    expect(a.energy).toBe(2);
    expect(legal(view(a, empty()), ['arcane_note'])).toBe(false);
  });
  it('locks the most expensive cards, respects tie choice, ceiling, duplicates and forfeits', () => {
    const a = empty();
    a.hand = ['quick_jab', 'guard_up', 'stonewall', 'heavy_swing', 'haymaker', 'spark'];
    a.energy = 8;
    a.extra = 2;
    const v = view(a, empty()),
      p = ['quick_jab', 'guard_up', 'heavy_swing'];
    const l = reveal(v, p, standard, [1]);
    expect(visible(v, l)).toEqual(['', 'guard_up', 'heavy_swing']);
    expect(legal(v, ['stonewall', 'guard_up', 'heavy_swing'], l)).toBe(true);
    expect(legal(v, ['quick_jab', 'heavy_swing', 'guard_up'], l)).toBe(false);
    expect(legal(v, [...p, 'stonewall'], l)).toBe(false);
    expect(legal(v, ['guard_up', 'guard_up', 'heavy_swing'], l)).toBe(false);
    expect(legal(v, ['spark'], reveal(v, [], standard))).toBe(false);
    expect(legal(v, ['guard_up', 'spark'], reveal(v, ['guard_up'], standard))).toBe(false);
    const cheap = ['guard_up', 'stonewall', 'quick_jab'];
    expect(legal(v, ['guard_up', 'heavy_swing'], reveal(v, cheap, { ...standard, exposure: 'none' }))).toBe(
      false,
    );
    const m = reveal(v, p, { ...standard, reaction: 'move' }, [1]);
    expect(legal(v, ['heavy_swing', 'guard_up', 'spark'], m)).toBe(true);
    expect(legal(v, ['heavy_swing', 'spark'], m)).toBe(false);
  });
  it('hides the rival plan, freezes both reveals and replays the teaching seed', () => {
    const t = new Table([trialDeck('Balanced'), trialDeck('Burst')], 8, standard, 'Adaptive');
    expect(t.shown).toEqual([]);
    expect(() => { t.next(); }).toThrow();
    const plan = ['heavy_swing', 'quick_jab'];
    t.commit(plan, []);
    expect(t.shown).toEqual(['', 'heavy_swing']);
    expect(t.draw('deep_breath', plan)).toBe(false);
    expect(() => {
      t.play(['stonewall', 'heavy_swing']);
    }).toThrow();
    const second = t.play(['heavy_swing', 'stonewall'])[1];
    expect(second?.cards).toEqual(['stonewall', 'heavy_swing']);
    expect(second?.notes).toContain('You blocked 5 damage');
    expect(second?.sides[0].hp).toBe(37);
  });
  it('keeps hidden cards out of AI inputs and decisions', () => {
    const a = start(trialDeck('Balanced'), 123);
    deal(a, 1, standard);
    const b = empty();
    const before = view(a, b);
    b.hand = ['haymaker'];
    a.pile.reverse();
    const after = view(a, b);
    expect(after).toEqual(before);
    for (const style of styles) expect(choose(before, style)).toEqual(choose(after, style));
  });
  it('preserves cards and resolves symmetrically across seeds and all policies', () => {
    const deck = CARDS.map((c) => c.id).sort();
    for (let seed = 1; seed <= 32; seed++) {
      const sides: Pair<Side> = [start(deck, seed), start(deck, seed + 100)];
      const [a, b] = sides;
      const bot = styles[seed % styles.length] ?? 'Adaptive';
      for (let r = 1; r <= 60 && a.hp && b.hp; r++) {
        for (const s of sides) deal(s, r, standard);
        const x = prepare(a, b, bot),
          y = prepare(b, a, 'Adaptive');
        const l = reveal(x, choose(x, bot), standard),
          m = reveal(y, choose(y, 'Adaptive'), standard);
        const p = choose(x, bot, l, visible(y, m)),
          q = choose(y, 'Adaptive', m, visible(x, l));
        const mirror = resolve(
          [b, a],
          [
            [...b.draws, ...q],
            [...a.draws, ...p],
          ],
        );
        settle(sides, [l, m], [p, q]);
        expect(a).toMatchObject(mirror[1]);
        expect(b).toMatchObject(mirror[0]);
        for (const s of sides) expect([...s.pile, ...s.discard, ...s.powers].sort()).toEqual(deck);
      }
      expect(a.hp * b.hp).toBe(0);
    }
  });
});
