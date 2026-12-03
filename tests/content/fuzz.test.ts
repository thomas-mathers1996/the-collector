import { describe, expect, it } from 'vitest';
import { CARDS } from '../../src/content/cards';
import { DECKS } from '../../src/content/decks';
import { playRandomGame } from '../randomPlay';

/*
 * Invariant (fuzz) test with the real cards: every pairing of the Phase 1
 * decks, both seats, many seeds. See checkInvariants for what is checked.
 */
const SEEDS_PER_PAIRING = 60;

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
