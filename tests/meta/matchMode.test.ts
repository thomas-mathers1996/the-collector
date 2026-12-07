import { describe, expect, it } from 'vitest';
import { RIVALS } from '../../src/content/rivals';
import { matchMode, MY_DECK_ID, startingProfile, unlockAllRivals, type MatchChoice } from '../../src/meta';

const max = RIVALS[0];
const violet = RIVALS[RIVALS.length - 1];
if (max === undefined || violet === undefined) throw new Error('No rivals');

const fresh = startingProfile(1);
const real: MatchChoice = { playerDeckId: MY_DECK_ID, rivalId: max.id, rivalDeckId: max.deck.id, freshSeed: true };

// Phase 4 plan: only real matches pay coins, count in records and unlock rivals.
describe('matchMode: which duels pay', () => {
  it('is real for My deck against an unlocked rival and their own deck on a fresh seed', () => {
    expect(matchMode(fresh, real)).toEqual({ kind: 'real' });
  });

  it('is practice with any other player deck', () => {
    expect(matchMode(fresh, { ...real, playerDeckId: 'starter' })).toEqual({ kind: 'practice', reason: 'player_deck' });
  });

  it('is practice when the rival plays a deck that is not their own', () => {
    expect(matchMode(fresh, { ...real, rivalDeckId: violet.deck.id })).toEqual({ kind: 'practice', reason: 'rival_deck' });
  });

  it('is practice on a chosen seed, so a known winning seed cannot be farmed', () => {
    expect(matchMode(fresh, { ...real, freshSeed: false })).toEqual({ kind: 'practice', reason: 'seed' });
  });

  it('is practice against a locked rival, and real once that rival is unlocked', () => {
    const choice: MatchChoice = { ...real, rivalId: violet.id, rivalDeckId: violet.deck.id };
    expect(matchMode(fresh, choice)).toEqual({ kind: 'practice', reason: 'locked' });
    expect(matchMode(unlockAllRivals(fresh), choice)).toEqual({ kind: 'real' });
  });

  it('treats an unknown rival as locked', () => {
    expect(matchMode(fresh, { ...real, rivalId: 'nobody' })).toEqual({ kind: 'practice', reason: 'locked' });
  });

  it('reports the first reason in a fixed order: player deck, rival deck, seed, lock', () => {
    const everythingWrong: MatchChoice = { playerDeckId: 'starter', rivalId: violet.id, rivalDeckId: max.deck.id, freshSeed: false };
    expect(matchMode(fresh, everythingWrong)).toEqual({ kind: 'practice', reason: 'player_deck' });
    expect(matchMode(fresh, { ...everythingWrong, playerDeckId: MY_DECK_ID })).toEqual({ kind: 'practice', reason: 'rival_deck' });
  });
});
