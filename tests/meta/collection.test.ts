import { describe, expect, it } from 'vitest';
import { CARDS } from '../../src/content/cards';
import { STARTER_DECK } from '../../src/content/decks';
import { RULES } from '../../src/engine';
import {
  activeDeckProblems,
  addCards,
  collectionOf,
  distinctOwned,
  EMPTY_COLLECTION,
  grantCards,
  ownedCount,
  saveActiveDeck,
  startingProfile,
  totalCopies,
} from '../../src/meta';
import { deepFreeze } from '../engine/helpers';

describe('collection', () => {
  it('counts copies per card, sorted by id', () => {
    const collection = collectionOf(['quick_jab', 'guard_up', 'quick_jab']);
    expect(collection).toEqual({ guard_up: 1, quick_jab: 2 });
    expect(Object.keys(collection)).toEqual(['guard_up', 'quick_jab']);
    expect(ownedCount(collection, 'quick_jab')).toBe(2);
    expect(ownedCount(collection, 'spark')).toBe(0);
  });

  it('adds cards without changing the original', () => {
    const before = deepFreeze(collectionOf(['quick_jab']));
    const after = addCards(before, ['quick_jab', 'spark']);
    expect(after).toEqual({ quick_jab: 2, spark: 1 });
    expect(before).toEqual({ quick_jab: 1 });
  });

  it('adding nothing keeps the same counts', () => {
    expect(addCards(EMPTY_COLLECTION, [])).toEqual({});
  });

  it('totals copies and distinct cards out of the catalogue', () => {
    const collection = collectionOf(['quick_jab', 'quick_jab', 'spark', 'not_a_card']);
    expect(totalCopies(collection)).toBe(4);
    expect(distinctOwned(collection, CARDS)).toBe(2);
  });

  it('is plain JSON', () => {
    const collection = collectionOf(STARTER_DECK.cards);
    expect(JSON.parse(JSON.stringify(collection))).toEqual(collection);
  });
});

describe('profile', () => {
  it('starts with the starter deck cards (GDD §7) and the starter deck active', () => {
    const profile = startingProfile();
    expect(profile.collection).toEqual({ counterpoint: 2, deep_breath: 2, guard_up: 3, heavy_swing: 2, quick_jab: 3, venom_needle: 3 });
    expect(profile.activeDeck).toEqual(STARTER_DECK.cards);
    expect(activeDeckProblems(profile)).toEqual([]);
    expect(distinctOwned(profile.collection, CARDS)).toBe(6);
  });

  it('every new profile is a fresh copy', () => {
    const a = startingProfile();
    const b = startingProfile();
    expect(a).toEqual(b);
    expect(a.activeDeck).not.toBe(b.activeDeck);
    expect(a.activeDeck).not.toBe(STARTER_DECK.cards);
  });

  it('grants cards into the collection', () => {
    const profile = deepFreeze(startingProfile());
    const after = grantCards(profile, ['spark', 'quick_jab']);
    expect(ownedCount(after.collection, 'spark')).toBe(1);
    expect(ownedCount(after.collection, 'quick_jab')).toBe(4);
    expect(after.activeDeck).toEqual(profile.activeDeck);
  });

  it('saves an unfinished deck, but the duel check still refuses it', () => {
    const profile = deepFreeze(startingProfile());
    const result = saveActiveDeck(profile, ['quick_jab', 'quick_jab']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.profile.activeDeck).toEqual(['quick_jab', 'quick_jab']);
    expect(activeDeckProblems(result.profile)).toEqual([{ kind: 'wrong_size', size: 2, min: RULES.minDeckSize, max: RULES.maxDeckSize }]);
    expect(profile.activeDeck).toEqual(STARTER_DECK.cards);
  });

  it('refuses to save a deck with unowned copies, unknown cards or too many copies', () => {
    const profile = grantCards(startingProfile(), ['quick_jab']);
    const unowned = saveActiveDeck(profile, ['spark']);
    expect(unowned).toEqual({ ok: false, problems: [{ kind: 'not_enough_owned', cardId: 'spark', inDeck: 1, owned: 0 }] });
    const unknown = saveActiveDeck(profile, ['mystery']);
    expect(unknown).toEqual({ ok: false, problems: [{ kind: 'unknown_card', cardId: 'mystery' }] });
    const tooMany = saveActiveDeck(profile, ['quick_jab', 'quick_jab', 'quick_jab', 'quick_jab']);
    expect(tooMany).toEqual({ ok: false, problems: [{ kind: 'too_many_copies', cardId: 'quick_jab', count: 4, max: 3 }] });
  });
});
