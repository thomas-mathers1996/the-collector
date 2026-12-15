import { expect, it } from 'vitest';
import { CARDS } from '../../src/content/cards';
import {
  addToDeck,
  claimCup,
  cupProfile,
  cupReady,
  editCupDeck,
  enterCup,
  finishRound,
  newCup,
  openCupPack,
  prizePool,
  readCup,
  startingProfile,
  totalCopies,
  type Cup,
} from '../../src/meta';

function openAll(c: Cup) {
  while (c.run?.pending) c = openCupPack(c);
  return c;
}
function build(c: Cup) {
  const { collection } = cupProfile(c);
  let deck: string[] = [];
  for (const card of CARDS)
    for (let i = 0; i < 3; i++) {
      const edit = addToDeck(deck, card.id, collection, CARDS);
      if (edit.ok) deck = edit.deck;
    }
  return editCupDeck(c, deck);
}
const home = startingProfile().collection;
const start = newCup(home, 17);
it('allows only distinct owned picks, keeps them out of prizes and preserves draws on reload', () => {
  for (const bad of [['grow'], ['quick_jab', 'quick_jab'], ['guard_up', 'quick_jab', 'heavy_swing', 'deep_breath']])
    expect(() => enterCup(start, bad)).toThrow();
  const c = enterCup(start, ['quick_jab']);
  expect(prizePool(c)).toEqual({});
  expect(() => claimCup(c, ['quick_jab'])).toThrow();
  expect(openAll(readCup(JSON.stringify(c)))).toEqual(openAll(c));
  expect(totalCopies(cupProfile(openAll(c)).collection)).toBe(26);
  expect(() => editCupDeck(openAll(c), ['unknown'])).toThrow();
  expect(() => readCup('{"rng":0}')).toThrow();
});
it.each([0, 1, 2, 3])('finishes three rounds with %i wins and settles exactly once', (wins) => {
  let c = build(openAll(enterCup(start, [])));
  for (let i = 0; i < 3; i++) {
    expect(cupReady(c)).toBe(true);
    const seed = c.run?.seed ?? 0;
    c = finishRound(c, seed, i < wins ? 'win' : 'loss');
    expect(cupReady(c)).toBe(false);
    c = openAll(readCup(JSON.stringify(c)));
    expect(() => finishRound(c, seed, 'win')).toThrow();
  }
  expect(totalCopies(prizePool(c))).toBe(35);
  const n = Math.max(wins, 1);
  expect(() => claimCup(c, Array<string>(n).fill('unknown'))).toThrow();
  const picks =
    c.run?.opened
      .flat()
      .slice(0, n)
      .map((x) => x.cardId) ?? [];
  const end = claimCup(c, picks);
  expect(end.run).toBeNull();
  expect(totalCopies(end.binder)).toBe(15 + n);
  expect(() => claimCup(end, picks)).toThrow();
  expect(enterCup(end, [...new Set(picks)]).run?.pending).toBe(5);
  expect(start.binder).toEqual(startingProfile().collection);
});
it('can always build without brought cards', () => {
  for (let i = 0; i < 100; i++) expect(cupReady(build(openAll(enterCup(newCup({}, i), []))))).toBe(true);
});
