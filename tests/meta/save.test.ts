import { describe, expect, it } from 'vitest';
import { seedRng } from '../../src/engine';
import { CARDS } from '../../src/content/cards';
import { STARTER_DECK } from '../../src/content/decks';
import { DEFAULT_LAYOUT, type RoomLayout } from '../../src/content/roomLayout';
import {
  activeDeckProblems,
  collectionOf,
  distinctOwned,
  ECONOMY,
  grantCards,
  isRivalUnlocked,
  loadProfile,
  ownedCount,
  presetProfile,
  PRESET_RANDOM_CARDS,
  rivalRecord,
  SAVE_VERSION,
  serializeProfile,
  startingProfile,
  totalCopies,
  type Profile,
} from '../../src/meta';
import { deepFreeze } from '../engine/helpers';

/** A current-version save of `fields` on top of a new player's profile. */
const saveText = (fields: Record<string, unknown>, version: unknown = SAVE_VERSION): string =>
  JSON.stringify({ version, profile: { ...(JSON.parse(serializeProfile(startingProfile())) as { profile: object }).profile, ...fields } });

/** A version 1 (Phase 3) save. */
const v1Text = (collection: unknown, activeDeck: unknown): string => JSON.stringify({ version: 1, profile: { collection, activeDeck } });

/** A player some way into the game, for round trips. */
const PLAYED: Profile = deepFreeze({
  ...grantCards(startingProfile(42), ['spark', 'spark', 'resonance']),
  coins: 135,
  unopenedPacks: 2,
  unlockedRivals: ['max', 'oliver'],
  rivalRecords: { max: { wins: 3, losses: 1 }, oliver: { wins: 0, losses: 2 } },
  packRng: 123456789,
  nextMatchId: 7,
  favorites: ['resonance', 'quick_jab', 'spark'],
  day: 5,
});

/** PLAYED as a version 2 (Phase 4) save: no favourites or day. */
const v2Text = (): string => {
  const { favorites: _favorites, day: _day, ...rest } = (JSON.parse(serializeProfile(PLAYED)) as { profile: Profile }).profile;
  return JSON.stringify({ version: 2, profile: rest });
};

describe('starting profile (GDD §7)', () => {
  it('has the starter cards and deck, zero coins, one free booster and the first rival', () => {
    const profile = startingProfile(9);
    expect(profile.collection).toEqual(collectionOf(STARTER_DECK.cards));
    expect(profile.activeDeck).toEqual(STARTER_DECK.cards);
    expect(profile).toMatchObject({ coins: 0, unopenedPacks: 1, unlockedRivals: ['max'], rivalRecords: {}, nextMatchId: 1, openMatch: null, favorites: [], day: 1 });
    expect(profile.packRng).toBe(seedRng(9));
    expect(ECONOMY).toMatchObject({ startingCoins: 0, startingPacks: 1 });
  });

  it('answers unlock and record questions', () => {
    expect(isRivalUnlocked(PLAYED, 'oliver')).toBe(true);
    expect(isRivalUnlocked(PLAYED, 'luna')).toBe(false);
    expect(rivalRecord(PLAYED, 'max')).toEqual({ wins: 3, losses: 1 });
    expect(rivalRecord(PLAYED, 'violet')).toEqual({ wins: 0, losses: 0 });
  });
});

describe('save', () => {
  it('round-trips a profile exactly', () => {
    expect(loadProfile(serializeProfile(PLAYED))).toEqual({ profile: PLAYED, status: 'loaded', notes: [], upgradedFrom: null });
  });

  it('writes a versioned, plain JSON file', () => {
    const parsed: unknown = JSON.parse(serializeProfile(startingProfile(5)));
    expect(parsed).toEqual({
      version: 4,
      profile: {
        collection: startingProfile().collection,
        activeDeck: STARTER_DECK.cards,
        coins: 0,
        unopenedPacks: 1,
        unlockedRivals: ['max'],
        rivalRecords: {},
        packRng: 5,
        nextMatchId: 1,
        openMatch: null,
        favorites: [],
        day: 1,
        room: DEFAULT_LAYOUT,
      },
    });
  });

  it('never saves an unsettled match: leaving by reloading earns nothing', () => {
    const playing: Profile = { ...PLAYED, openMatch: { id: 6, rivalId: 'oliver' } };
    const result = loadProfile(serializeProfile(playing));
    expect(result.status).toBe('loaded');
    expect(result.profile).toEqual(PLAYED);
    // A hand-edited save with an open match loads without it too.
    expect(loadProfile(saveText({ openMatch: { id: 3, rivalId: 'max' } })).profile.openMatch).toBeNull();
  });

  it('starts a new profile when there is no save, seeding the booster RNG', () => {
    for (const text of [null, '']) {
      expect(loadProfile(text, CARDS, 77)).toEqual({ profile: startingProfile(77), status: 'new', notes: [], upgradedFrom: null });
    }
  });

  it('refuses unreadable saves and starts fresh, saying why', () => {
    const cases: [string, string][] = [
      ['{not json', 'not valid JSON'],
      ['[1,2]', 'not an object'],
      ['"hello"', 'not an object'],
      [saveText({}, 99), 'Unknown save version 99'],
      [saveText({}, 5), 'Unknown save version 5'],
      [JSON.stringify({ profile: startingProfile() }), 'Unknown save version undefined'],
      [JSON.stringify({ version: 2, profile: { collection: {} } }), 'no collection or active deck'],
      [JSON.stringify({ version: 2, profile: { collection: [], activeDeck: [] } }), 'no collection or active deck'],
      [JSON.stringify({ version: 2, profile: null }), 'no collection or active deck'],
    ];
    for (const [text, note] of cases) {
      const result = loadProfile(text, CARDS, 4);
      expect(result.status, text).toBe('unreadable');
      expect(result.profile, text).toEqual(startingProfile(4));
      expect(result.notes.join(' '), text).toContain(note);
    }
  });

  it('repairs unknown cards and bad counts in the collection', () => {
    const result = loadProfile(saveText({ collection: { quick_jab: 2, renamed_card: 3, spark: -1, guard_up: 1.5, venom_needle: 'x' }, activeDeck: [] }));
    expect(result.status).toBe('repaired');
    expect(result.profile.collection).toEqual({ quick_jab: 2 });
    expect(result.notes).toHaveLength(4);
    expect(result.notes[0]).toContain('renamed_card');
  });

  it('drops a zero count without calling it a repair', () => {
    const result = loadProfile(saveText({ collection: { quick_jab: 1, spark: 0 }, activeDeck: ['quick_jab'] }));
    expect(result.status).toBe('loaded');
    expect(result.profile).toMatchObject({ collection: { quick_jab: 1 }, activeDeck: ['quick_jab'] });
  });

  it('repairs an active deck with unknown cards or unowned copies, keeping the order', () => {
    const result = loadProfile(saveText({ collection: { quick_jab: 2, spark: 1 }, activeDeck: ['spark', 'mystery', 'quick_jab', 7, 'quick_jab', 'quick_jab', 'spark'] }));
    expect(result.status).toBe('repaired');
    expect(result.profile.activeDeck).toEqual(['spark', 'quick_jab', 'quick_jab']);
    expect(result.notes).toEqual([
      'Dropped unknown card "mystery" from the active deck.',
      'Dropped unknown card "7" from the active deck.',
      'Dropped an unowned copy of "quick_jab" from the active deck.',
      'Dropped an unowned copy of "spark" from the active deck.',
    ]);
  });

  it('resets bad coins, boosters, match counter and RNG to a new player\'s values', () => {
    const result = loadProfile(saveText({ coins: -5, unopenedPacks: 'two', nextMatchId: 0, packRng: 2 ** 32 }), CARDS, 31);
    expect(result.status).toBe('repaired');
    expect(result.profile).toMatchObject({ coins: 0, unopenedPacks: 1, nextMatchId: 1, packRng: seedRng(31) });
    expect(result.notes).toEqual([
      'Reset a bad value for coins.',
      'Reset a bad value for unopenedPacks.',
      'Reset a bad value for nextMatchId.',
      'Reset the booster RNG.',
    ]);
    // Missing fields count as bad too.
    expect(loadProfile(JSON.stringify({ version: 2, profile: { collection: {}, activeDeck: [] } })).status).toBe('repaired');
  });

  it('keeps known unlocked rivals in ladder order, always with the first rival', () => {
    const result = loadProfile(saveText({ unlockedRivals: ['luna', 'ghost', 'luna', 'oliver'] }));
    expect(result.profile.unlockedRivals).toEqual(['max', 'oliver', 'luna']);
    expect(result.notes).toEqual(['Dropped unknown rival "ghost" from the unlocks.']);
    expect(loadProfile(saveText({ unlockedRivals: [] })).profile.unlockedRivals).toEqual(['max']);
    const broken = loadProfile(saveText({ unlockedRivals: 'all' }));
    expect(broken.profile.unlockedRivals).toEqual(['max']);
    expect(broken.notes).toEqual(['Reset the unlocked rivals.']);
  });

  it('keeps valid rival records in ladder order and drops the rest', () => {
    const records = { violet: { wins: 1, losses: 0 }, ghost: { wins: 1, losses: 1 }, max: { wins: 2, losses: 3 }, luna: { wins: -1, losses: 0 }, oliver: { wins: 0, losses: 0 } };
    const result = loadProfile(saveText({ rivalRecords: records }));
    expect(result.profile.rivalRecords).toEqual({ max: { wins: 2, losses: 3 }, violet: { wins: 1, losses: 0 } });
    expect(Object.keys(result.profile.rivalRecords)).toEqual(['max', 'violet']);
    expect(result.notes).toEqual(['Dropped the record of unknown rival "ghost".', 'Dropped a bad record for "luna".']);
    expect(loadProfile(saveText({ rivalRecords: [] })).notes).toEqual(['Reset the rival records.']);
  });

  it('a repaired profile always round-trips cleanly', () => {
    const repaired = loadProfile(saveText({ collection: { quick_jab: 1, gone: 1 }, activeDeck: ['quick_jab', 'quick_jab'], coins: 'lots', unlockedRivals: ['x'] })).profile;
    expect(loadProfile(serializeProfile(repaired))).toEqual({ profile: repaired, status: 'loaded', notes: [], upgradedFrom: null });
  });

  it('keeps an unfinished deck: the duel check refuses it, not the loader', () => {
    const profile: Profile = { ...startingProfile(), activeDeck: STARTER_DECK.cards.slice(0, 10) };
    const result = loadProfile(serializeProfile(profile));
    expect(result.status).toBe('loaded');
    expect(activeDeckProblems(result.profile).map((p) => p.kind)).toEqual(['wrong_size']);
  });
});

describe('save: display cabinet and day counter (version 3)', () => {
  it('keeps owned, known, distinct favourites in order, up to the cabinet size', () => {
    const collection = { quick_jab: 1, spark: 2, guard_up: 1, heavy_swing: 1, venom_needle: 1, resonance: 1, counterpoint: 1 };
    const favorites = ['spark', 'ghost', 'flicker', 'spark', 'quick_jab', 'guard_up', 'heavy_swing', 'venom_needle', 'resonance', 'counterpoint', 3];
    const result = loadProfile(saveText({ collection, activeDeck: [], favorites }));
    expect(result.status).toBe('repaired');
    expect(result.profile.favorites).toEqual(['spark', 'quick_jab', 'guard_up', 'heavy_swing', 'venom_needle', 'resonance']);
    expect(result.notes).toEqual([
      'Dropped unknown card "ghost" from the display.',
      'Dropped unowned card "flicker" from the display.',
      'Dropped a second "spark" from the display.',
      'Dropped "counterpoint" from the display: it holds 6 cards.',
      'Dropped unknown card "3" from the display.',
    ]);
  });

  it('resets a missing or broken cabinet and day', () => {
    const result = loadProfile(saveText({ favorites: 'all', day: 0 }));
    expect(result.profile).toMatchObject({ favorites: [], day: 1 });
    expect(result.notes).toEqual(['Reset the display cabinet.', 'Reset a bad value for day.']);
    expect(loadProfile(saveText({ day: 2.5 })).notes).toEqual(['Reset a bad value for day.']);
  });
});

describe('save: version 4 (decorating)', () => {
  const moved: RoomLayout = {
    ...DEFAULT_LAYOUT,
    placed: DEFAULT_LAYOUT.placed.filter((p) => p.def !== 'plant').map((p) => (p.def === 'stool' ? { ...p, x: 12, y: 12 } : p)),
    stored: ['plant'],
  };

  it('round-trips a rearranged room with a stored piece', () => {
    const profile = { ...PLAYED, room: moved };
    expect(loadProfile(serializeProfile(profile))).toEqual({ profile, status: 'loaded', notes: [], upgradedFrom: null });
  });

  it('round-trips a turned bed and leaves out a turn of "down"', () => {
    const turned: RoomLayout = { ...moved, placed: moved.placed.map((p) => (p.def === 'bed' ? { ...p, turn: 'up' } : p)) };
    const profile = { ...PLAYED, room: turned };
    expect(loadProfile(serializeProfile(profile))).toEqual({ profile, status: 'loaded', notes: [], upgradedFrom: null });
    const down = { ...moved, placed: moved.placed.map((p) => (p.def === 'bed' ? { ...p, turn: 'down' } : p)) };
    expect(loadProfile(saveText({ room: down }))).toMatchObject({ profile: { room: moved }, status: 'loaded', notes: [] });
  });

  it('puts the lamp (once part of the nightstand) on the nightstand of a save from before it, or in storage', () => {
    const withoutLamp = { ...moved, placed: moved.placed.filter((p) => p.uid < 22), nextUid: 22 };
    expect(loadProfile(saveText({ room: withoutLamp }))).toMatchObject({ profile: { room: moved }, status: 'loaded', notes: [] });
    const noNightstand = { ...withoutLamp, placed: withoutLamp.placed.filter((p) => p.def !== 'nightstand'), stored: ['plant', 'nightstand'] };
    const result = loadProfile(saveText({ room: noNightstand }));
    expect(result.profile.room.stored).toEqual(['plant', 'nightstand', 'lamp']);
    expect(result.notes).toEqual([]);
  });

  it('puts the desk chair (once part of the computer desk) in front of the computer in a save from before it', () => {
    const computer = { ...moved, placed: moved.placed.filter((p) => p.uid < 23).map((p) => (p.def === 'computer' ? { ...p, x: 15, y: 13 } : p)), nextUid: 23 };
    const chair = loadProfile(saveText({ room: computer })).profile.room.placed.find((p) => p.def === 'deskChair');
    expect(chair).toEqual({ uid: 23, def: 'deskChair', x: 18, y: 16 });
    const blocked = { ...computer, placed: computer.placed.map((p) => (p.def === 'stool' ? { ...p, x: 18, y: 17 } : p)) };
    const result = loadProfile(saveText({ room: blocked })).profile.room;
    expect(result.placed.some((p) => p.def === 'deskChair')).toBe(false);
    expect(result.stored).toContain('deskChair');
  });

  it('puts the plant and figures (once part of the two shelves) on their shelves in a save from before them', () => {
    const before = { ...moved, placed: moved.placed.filter((p) => p.uid < 24), nextUid: 24 };
    const room = loadProfile(saveText({ room: before })).profile.room;
    const shelfUid = (def: string): number | undefined => room.placed.find((p) => p.def === def)?.uid;
    const on = (def: string) => room.placed.find((p) => p.def === def)?.on;
    expect(on('shelfPlant')).toEqual({ uid: shelfUid('bookshelf'), slot: 0 });
    expect(on('foxFigure')).toEqual({ uid: shelfUid('bookshelf'), slot: 1 });
    expect(on('bearFigure')).toEqual({ uid: shelfUid('cabinet'), slot: 0 });
    expect(on('dogFigure')).toEqual({ uid: shelfUid('cabinet'), slot: 1 });
    expect(room).toEqual(moved);
  });

  it('puts the flower pot and lantern (once part of the low shelf) on it in a save from before them, or in storage', () => {
    const before = { ...moved, placed: moved.placed.filter((p) => p.uid < 28), nextUid: 28 };
    const room = loadProfile(saveText({ room: before })).profile.room;
    const shelf = room.placed.find((p) => p.def === 'lowShelf')?.uid;
    expect(room.placed.find((p) => p.def === 'flowerPot')?.on).toEqual({ uid: shelf, slot: 0 });
    expect(room.placed.find((p) => p.def === 'shelfLantern')?.on).toEqual({ uid: shelf, slot: 1 });
    expect(room).toEqual(moved);
    const stored = { ...before, placed: before.placed.filter((p) => p.def !== 'lowShelf'), stored: [...before.stored, 'lowShelf'] };
    expect(loadProfile(saveText({ room: stored })).profile.room.stored).toEqual([...before.stored, 'lowShelf', 'flowerPot', 'shelfLantern']);
  });

  it('upgrades a version 3 save to the default room, keeping everything else', () => {
    const { room: _room, ...rest } = (JSON.parse(serializeProfile({ ...PLAYED, favorites: ['spark'], day: 4 })) as { profile: Record<string, unknown> }).profile;
    const result = loadProfile(JSON.stringify({ version: 3, profile: rest }));
    expect(result).toEqual({ profile: { ...PLAYED, favorites: ['spark'], day: 4, room: DEFAULT_LAYOUT }, status: 'upgraded', notes: [], upgradedFrom: 3 });
  });

  it('replaces a room of the wrong shape with the default, saying so', () => {
    const cases: [unknown, string][] = [
      [undefined, 'missing'],
      [{ ...moved, placed: [...moved.placed, { uid: 50, def: 'throne', x: 1, y: 5 }], nextUid: 51 }, 'a bad piece'],
      [{ ...moved, placed: [...moved.placed, { uid: 50, def: 'stool', x: 1.5, y: 5 }], nextUid: 51 }, 'a bad piece'],
      [{ ...moved, placed: [...moved.placed, { uid: 3, def: 'stool', x: 1, y: 5 }] }, 'a repeated id'],
      [{ ...moved, nextUid: 5 }, 'a repeated id'],
      [{ ...moved, stored: ['plant', 'throne'] }, 'a bad stored piece'],
      [{ ...moved, placed: moved.placed.filter((p) => p.def !== 'bed') }, 'the bed is missing'],
      [{ ...moved, placed: moved.placed.map((p) => (p.def === 'stool' ? { ...p, turn: 'left' } : p)) }, 'a bad piece'],
      [{ ...moved, placed: moved.placed.map((p) => (p.def === 'bed' ? { ...p, turn: 'sideways' } : p)) }, 'a bad piece'],
      [{ ...moved, placed: moved.placed.map((p) => (p.def === 'lamp' ? { ...p, on: { uid: 99, slot: 0 } } : p)) }, 'a bad piece'],
      [{ ...moved, placed: moved.placed.map((p) => (p.def === 'lamp' ? { ...p, on: { uid: 2, slot: 1 } } : p)) }, 'a bad piece'],
      [{ ...moved, placed: moved.placed.map((p) => (p.def === 'stool' ? { ...p, on: { uid: 8, slot: 0 } } : p)) }, 'a bad piece'],
      [{ ...moved, placed: moved.placed.map((p) => (p.def === 'lamp' ? { uid: p.uid, def: p.def, x: 3, y: 9 } : p)) }, 'a bad piece'],
    ];
    for (const [room, why] of cases) {
      const result = loadProfile(saveText({ room }));
      expect(result.status, why).toBe('repaired');
      expect(result.profile.room, why).toEqual(DEFAULT_LAYOUT);
      expect(result.notes, why).toEqual([`Reset the room's furniture (${why}).`]);
    }
  });
});

describe('save: retired cards (2026-12-11 card swap)', () => {
  it('turns copies of retired cards into their replacements, in the collection, deck and cabinet', () => {
    const collection = { quick_jab: 3, field_remedy: 1, brace: 2, momentum: 1, reinforce: 3, grow: 1 };
    const activeDeck = ['quick_jab', 'reinforce', 'field_remedy', 'momentum', 'brace'];
    const favorites = ['brace', 'quick_jab', 'field_remedy'];
    const result = loadProfile(saveText({ collection, activeDeck, favorites }));
    expect(result.status).toBe('upgraded');
    expect(result.profile.collection).toEqual({ antidote: 1, grow: 2, haymaker: 2, quick_jab: 3, shatter: 3 });
    expect(result.profile.activeDeck).toEqual(['quick_jab', 'shatter', 'antidote', 'grow', 'haymaker']);
    expect(result.profile.favorites).toEqual(['haymaker', 'quick_jab', 'antidote']);
    expect(result.notes).toHaveLength(4);
    expect(result.notes[0]).toBe('Retired card "field_remedy": 1 copy became "antidote".');
  });

  it('drops a converted favourite quietly when its replacement is already on display', () => {
    const result = loadProfile(saveText({ collection: { brace: 1, haymaker: 1 }, activeDeck: [], favorites: ['brace', 'haymaker'] }));
    expect(result.status).toBe('upgraded');
    expect(result.profile.favorites).toEqual(['haymaker']);
  });

  it('a converted save then loads cleanly', () => {
    const first = loadProfile(saveText({ collection: { momentum: 2 }, activeDeck: ['momentum'] }));
    const again = loadProfile(serializeProfile(first.profile));
    expect(again).toMatchObject({ status: 'loaded', notes: [] });
    expect(again.profile).toEqual(first.profile);
  });

  it('converts version 1 saves too', () => {
    const result = loadProfile(v1Text({ reinforce: 2 }, ['reinforce']));
    expect(result.profile.collection).toEqual({ shatter: 2 });
    expect(result.profile.activeDeck).toEqual(['shatter']);
    expect(result.upgradedFrom).toBe(1);
  });
});

describe('save: version 2 (Phase 4) upgrade', () => {
  it('keeps everything and adds an empty cabinet on day 1', () => {
    const result = loadProfile(v2Text(), CARDS, 99);
    expect(result).toEqual({ profile: { ...PLAYED, favorites: [], day: 1, room: DEFAULT_LAYOUT }, status: 'upgraded', notes: [], upgradedFrom: 2 });
    expect(loadProfile(serializeProfile(result.profile)).status).toBe('loaded');
  });

  it('ignores version 3 fields in a version 2 file', () => {
    const text = JSON.stringify({ ...(JSON.parse(v2Text()) as object), version: 2 }).replace('"nextMatchId":7', '"nextMatchId":7,"favorites":["spark"],"day":40');
    expect(loadProfile(text).profile).toMatchObject({ favorites: [], day: 1 });
  });
});

describe('save: version 1 (Phase 3) upgrade', () => {
  it('keeps the cards and deck and adds a new player\'s coins, free booster and unlocks', () => {
    const collection = { ...collectionOf(STARTER_DECK.cards), spark: 3 };
    const deck = [...STARTER_DECK.cards.slice(0, 12), 'spark', 'spark', 'spark'];
    const result = loadProfile(v1Text(collection, deck), CARDS, 12);
    expect(result).toEqual({
      profile: { ...startingProfile(12), collection, activeDeck: deck },
      status: 'upgraded',
      notes: [],
      upgradedFrom: 1,
    });
    // Saving writes the current version, which then loads as it is.
    expect(loadProfile(serializeProfile(result.profile), CARDS, 99).status).toBe('loaded');
  });

  it('ignores version 2 fields in a version 1 file', () => {
    const text = JSON.stringify({ version: 1, profile: { collection: { quick_jab: 1 }, activeDeck: [], coins: 9999, unlockedRivals: ['violet'] } });
    expect(loadProfile(text).profile).toMatchObject({ coins: 0, unlockedRivals: ['max'] });
  });

  it('reports repairs when an upgraded save also needed them', () => {
    const result = loadProfile(v1Text({ quick_jab: 1, gone: 2 }, ['quick_jab']));
    expect(result.status).toBe('repaired');
    expect(result.upgradedFrom).toBe(1);
    expect(result.notes).toEqual(['Dropped unknown card "gone" from the collection.']);
  });
});

describe('dev collection presets', () => {
  it('starter is the starting profile', () => {
    expect(presetProfile('starter')).toEqual(startingProfile());
  });

  it('all gives three of every card on top of the starter cards', () => {
    const profile = presetProfile('all');
    expect(distinctOwned(profile.collection, CARDS)).toBe(CARDS.length);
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

  it('replaces only the collection and deck: coins, boosters, unlocks and records stay', () => {
    const profile = presetProfile('all', 1, CARDS, PLAYED);
    expect(profile).toMatchObject({
      coins: PLAYED.coins,
      unopenedPacks: PLAYED.unopenedPacks,
      unlockedRivals: PLAYED.unlockedRivals,
      rivalRecords: PLAYED.rivalRecords,
      packRng: PLAYED.packRng,
      nextMatchId: PLAYED.nextMatchId,
      favorites: PLAYED.favorites,
      day: PLAYED.day,
    });
    expect(ownedCount(profile.collection, 'resonance')).toBe(3);
    expect(presetProfile('starter', 1, CARDS, PLAYED).collection).toEqual(startingProfile().collection);
  });

  it('takes cards the new collection does not own off the display', () => {
    expect(presetProfile('starter', 1, CARDS, PLAYED).favorites).toEqual(['quick_jab']);
  });
});
