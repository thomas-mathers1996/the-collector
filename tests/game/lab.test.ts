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
    expect(game.log[0]).toBe('P2 goes first.');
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
