import { describe, expect, it } from 'vitest';
import { CARDS } from '../../src/content/cards';
import { STARTER_DECK } from '../../src/content/decks';
import {
  activeDeckProblems,
  collectionOf,
  distinctOwned,
  grantCards,
  loadProfile,
  ownedCount,
  presetProfile,
  PRESET_RANDOM_CARDS,
  SAVE_VERSION,
  serializeProfile,
  startingProfile,
  totalCopies,
  type Profile,
} from '../../src/meta';
import { deepFreeze } from '../engine/helpers';

const saveText = (profile: unknown, version: unknown = SAVE_VERSION): string => JSON.stringify({ version, profile });

describe('save', () => {
  it('round-trips a profile exactly', () => {
    const profile = deepFreeze(grantCards(startingProfile(), ['spark', 'spark', 'resonance']));
    const result = loadProfile(serializeProfile(profile));
    expect(result).toEqual({ profile, status: 'loaded', notes: [] });
  });

  it('writes a versioned, plain JSON file', () => {
    const parsed: unknown = JSON.parse(serializeProfile(startingProfile()));
    expect(parsed).toEqual({ version: 1, profile: { collection: startingProfile().collection, activeDeck: STARTER_DECK.cards } });
  });

  it('starts a new profile when there is no save', () => {
    for (const text of [null, '']) expect(loadProfile(text)).toEqual({ profile: startingProfile(), status: 'new', notes: [] });
  });

  it('refuses unreadable saves and starts fresh, saying why', () => {
    const cases: [string, string][] = [
      ['{not json', 'not valid JSON'],
      ['[1,2]', 'not an object'],
      ['"hello"', 'not an object'],
      [saveText(startingProfile(), 99), 'Unknown save version 99'],
      [JSON.stringify({ profile: startingProfile() }), 'Unknown save version undefined'],
      [saveText({ collection: {} }), 'no collection or active deck'],
      [saveText({ collection: [], activeDeck: [] }), 'no collection or active deck'],
      [saveText(null), 'no collection or active deck'],
    ];
    for (const [text, note] of cases) {
      const result = loadProfile(text);
      expect(result.status, text).toBe('unreadable');
      expect(result.profile, text).toEqual(startingProfile());
      expect(result.notes.join(' '), text).toContain(note);
    }
  });

  it('repairs unknown cards and bad counts in the collection', () => {
    const text = saveText({ collection: { quick_jab: 2, renamed_card: 3, spark: -1, guard_up: 1.5, venom_needle: 'x' }, activeDeck: [] });
    const result = loadProfile(text);
    expect(result.status).toBe('repaired');
    expect(result.profile.collection).toEqual({ quick_jab: 2 });
    expect(result.notes).toHaveLength(4);
    expect(result.notes[0]).toContain('renamed_card');
  });

  it('drops a zero count without calling it a repair', () => {
    const result = loadProfile(saveText({ collection: { quick_jab: 1, spark: 0 }, activeDeck: ['quick_jab'] }));
    expect(result).toEqual({ profile: { collection: { quick_jab: 1 }, activeDeck: ['quick_jab'] }, status: 'loaded', notes: [] });
  });

  it('repairs an active deck with unknown cards or unowned copies, keeping the order', () => {
    const text = saveText({ collection: { quick_jab: 2, spark: 1 }, activeDeck: ['spark', 'mystery', 'quick_jab', 7, 'quick_jab', 'quick_jab', 'spark'] });
    const result = loadProfile(text);
    expect(result.status).toBe('repaired');
    expect(result.profile.activeDeck).toEqual(['spark', 'quick_jab', 'quick_jab']);
    expect(result.notes).toEqual([
      'Dropped unknown card "mystery" from the active deck.',
      'Dropped unknown card "7" from the active deck.',
      'Dropped an unowned copy of "quick_jab" from the active deck.',
      'Dropped an unowned copy of "spark" from the active deck.',
    ]);
  });

  it('a repaired profile always round-trips cleanly', () => {
    const repaired = loadProfile(saveText({ collection: { quick_jab: 1, gone: 1 }, activeDeck: ['quick_jab', 'quick_jab'] })).profile;
    expect(loadProfile(serializeProfile(repaired))).toEqual({ profile: repaired, status: 'loaded', notes: [] });
  });

  it('keeps an unfinished deck: the duel check refuses it, not the loader', () => {
    const profile: Profile = { collection: collectionOf(STARTER_DECK.cards), activeDeck: STARTER_DECK.cards.slice(0, 10) };
    const result = loadProfile(serializeProfile(profile));
    expect(result.status).toBe('loaded');
    expect(activeDeckProblems(result.profile).map((p) => p.kind)).toEqual(['wrong_size']);
  });
});

describe('dev collection presets', () => {
  it('starter is the starting profile', () => {
    expect(presetProfile('starter')).toEqual(startingProfile());
  });

  it('all gives three of every card on top of the starter cards', () => {
    const profile = presetProfile('all');
    expect(distinctOwned(profile.collection, CARDS)).toBe(24);
    for (const card of CARDS) {
      expect(ownedCount(profile.collection, card.id), card.id).toBe(3 + ownedCount(startingProfile().collection, card.id));
    }
  });

  it('random adds 30 cards, the same for the same seed and different for another', () => {
    const a = presetProfile('random', 7);
    expect(totalCopies(a.collection)).toBe(totalCopies(startingProfile().collection) + PRESET_RANDOM_CARDS);
    expect(presetProfile('random', 7)).toEqual(a);
    expect(presetProfile('random', 8)).not.toEqual(a);
  });

  it('every preset leaves the starter deck active and ready for a duel', () => {
    for (const profile of [presetProfile('starter'), presetProfile('all'), presetProfile('random', 3)]) {
      expect(profile.activeDeck).toEqual(STARTER_DECK.cards);
      expect(activeDeckProblems(profile)).toEqual([]);
    }
  });
});
