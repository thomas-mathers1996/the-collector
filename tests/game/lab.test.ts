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
