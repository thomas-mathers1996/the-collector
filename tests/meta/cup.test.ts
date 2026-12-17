import { expect, it } from 'vitest';
import {
  CUP, claimCup, cupDeck, cupPack, cupReady, enterCup, finishRound, importCupBinder,
  newCup, pendingPicks, pickCupCard, prizePool, readCup, startingProfile, totalCopies,
} from '../../src/meta';

const home = startingProfile().collection;
const start = newCup(home, 17);
const trio = ['heavy_swing', 'deep_breath', 'venom_needle'];
it('requires exactly three distinct owned cards and adds four basics for free', () => {
  for (const bad of [[], trio.slice(1), [...trio, 'guard_up'], ['grow', ...trio.slice(1)], ['deep_breath', ...trio.slice(1)]])
    expect(() => enterCup(start, bad)).toThrow();
  const c = enterCup(start, trio);
  expect(cupDeck(c)).toEqual(['quick_jab','quick_jab','guard_up','guard_up',...trio]);
  expect(prizePool(c)).toEqual({});
  expect(() => claimCup(c, ['quick_jab'])).toThrow();
  expect(() => finishRound(c, c.run?.seed ?? 0, 'win')).toThrow();
  expect(() => pickCupCard(c, 'guard_up')).toThrow();
  expect(() => readCup('{"rng":0}')).toThrow();
});
it('imports the old binder and completed count without carrying over an editable deck', () => {
  expect(importCupBinder(JSON.stringify({...start, completed: 4, run: {deck: trio}}))).toEqual({...start, completed: 4});
});
it.each([0,1,2,3,4,5])('requires a pick from each pack and pays once for %i wins', wins => {
  let c = enterCup(newCup(home, wins), trio);
  const drafted: string[] = [];
  for (let round = 0; round < 5; round++) {
    expect(pendingPicks(c)).toBe(round ? 2 : 5);
    while (pendingPicks(c)) {
      expect(cupReady(c)).toBe(false);
      const offer = cupPack(c);
      expect(cupPack(readCup(JSON.stringify(c)))).toEqual(offer);
      expect(new Set(offer.cards).size).toBe(5);
      expect(offer.cards).not.toContain('quick_jab');
      expect(offer.cards).not.toContain('guard_up');
      const id = offer.cards[wins % 5] ?? '';
      drafted.push(id);
      c = pickCupCard(c, id);
      expect(cupDeck(c)).toEqual([...CUP.basics,...trio,...drafted]);
    }
    expect(cupDeck(c)).toHaveLength(12 + round * 2);
    expect(() => cupPack(c)).toThrow();
    expect(cupReady(c)).toBe(true);
    const seed = c.run?.seed ?? 0;
    c = finishRound(c, seed, round < wins ? 'win' : 'loss');
    c = readCup(JSON.stringify(c));
    expect(cupReady(c)).toBe(false);
    expect(() => finishRound(c, seed, 'win')).toThrow();
  }
  expect(pendingPicks(c)).toBe(0);
  expect(totalCopies(prizePool(c))).toBe(13);
  const n = Math.min(3, Math.max(wins,1));
  expect(() => claimCup(c, Array<string>(n).fill('quick_jab'))).toThrow();
  const end = claimCup(c, drafted.slice(0,n));
  expect(end.run).toBeNull();
  expect(totalCopies(end.binder)).toBe(15 + n);
  expect(() => claimCup(end, drafted.slice(0,n))).toThrow();
  expect(home).toEqual(startingProfile().collection);
});
