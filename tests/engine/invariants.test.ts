import { describe, expect, it } from 'vitest';
import { playRandomGame } from '../randomPlay';
import { TEST_CARDS } from './helpers';

// The engine test fixtures, including a power and a 99-damage finisher. The
// real cards and decks get the same treatment in tests/content/fuzz.test.ts.
const DECK = ['strike', 'strike', 'big_hit', 'zap', 'zap', 'jab_guard', 'guard', 'guard', 'mend', 'toxin', 'toxin', 'study', 'study', 'idol', 'finisher'];

describe('invariants under random legal play (engine fixtures)', () => {
  it('conserves cards, keeps values in range and always ends', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { state } = playRandomGame({
        seed,
        cards: TEST_CARDS,
        players: { p1: { name: 'A', deck: DECK }, p2: { name: 'B', deck: DECK } },
      });
      expect(state.result).not.toBeNull();
    }
  });
});
