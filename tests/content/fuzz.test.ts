import { describe, expect, it } from 'vitest';
import { RULES, seedRng, shuffle, validateDeck, type CardId } from '../../src/engine';
import { CARDS } from '../../src/content/cards';
import { DECKS } from '../../src/content/decks';
import { playRandomGame } from '../randomPlay';

/*
 * Invariant (fuzz) tests with the real cards. See checkInvariants for what
 * is checked after every action.
 */
const SEEDS_PER_PAIRING = 60;
const RANDOM_DECK_GAMES = 400;

describe('invariants under random legal play (real decks)', () => {
  for (const a of DECKS) {
    for (const b of DECKS) {
      it(`${a.name} vs ${b.name}`, () => {
        for (let seed = 1; seed <= SEEDS_PER_PAIRING; seed++) {
          const { state } = playRandomGame({
            seed: seed * 7919,
            cards: CARDS,
            players: { p1: { name: a.name, deck: a.cards }, p2: { name: b.name, deck: b.cards } },
          });
          expect(state.result).not.toBeNull();
        }
      });
    }
  }
});

/** A random legal deck from all 24 cards: every allowed copy goes in a pool, which is shuffled and cut. */
function randomDeck(seed: number): CardId[] {
  const pool = CARDS.flatMap((card) =>
    Array.from({ length: card.type === 'power' ? RULES.maxCopiesPerPower : RULES.maxCopiesPerCard }, () => card.id),
  );
  return shuffle(pool, seedRng(seed))[0].slice(0, RULES.minDeckSize);
}

describe('invariants under random legal play (random decks from all 24 cards)', () => {
  it(`${RANDOM_DECK_GAMES} games`, () => {
    const seen = new Set<CardId>();
    for (let game = 1; game <= RANDOM_DECK_GAMES; game++) {
      const decks = { p1: randomDeck(game * 2), p2: randomDeck(game * 2 + 1) };
      for (const deck of Object.values(decks)) {
        expect(validateDeck(deck, CARDS)).toEqual([]);
        for (const id of deck) seen.add(id);
      }
      const { state } = playRandomGame({
        seed: game * 104_729,
        cards: CARDS,
        players: { p1: { name: 'A', deck: decks.p1 }, p2: { name: 'B', deck: decks.p2 } },
      });
      expect(state.result).not.toBeNull();
    }
    // The random decks really do cover the whole card pool.
    expect(seen.size).toBe(CARDS.length);
  });
});
