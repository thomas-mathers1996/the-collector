import { describe, expect, it } from 'vitest';
import {
  addFavorite,
  describeFavoriteRefusal,
  DISPLAY_SLOTS,
  grantCards,
  keepOwnedFavorites,
  removeFavorite,
  sleep,
  startingProfile,
  type Profile,
} from '../../src/meta';
import { deepFreeze } from '../engine/helpers';

const NEW = deepFreeze(startingProfile(1));
const COLLECTOR = deepFreeze(grantCards(NEW, ['spark', 'resonance', 'iron_memory', 'flicker', 'brace']));

function add(profile: Profile, cardId: string): Profile {
  const result = addFavorite(profile, cardId);
  if (!result.ok) throw new Error(`addFavorite refused ${cardId}: ${result.reason}`);
  return result.profile;
}

describe('display cabinet (GDD §3)', () => {
  it('a new player has an empty cabinet', () => {
    expect(NEW.favorites).toEqual([]);
  });

  it('adds owned cards in shelf order, each once', () => {
    const profile = add(add(COLLECTOR, 'resonance'), 'quick_jab');
    expect(profile.favorites).toEqual(['resonance', 'quick_jab']);
    expect(addFavorite(profile, 'resonance')).toEqual({ ok: false, reason: 'already_shown' });
  });

  it('refuses unowned and unknown cards', () => {
    expect(addFavorite(NEW, 'resonance')).toEqual({ ok: false, reason: 'not_owned' });
    expect(addFavorite(NEW, 'not_a_card')).toEqual({ ok: false, reason: 'unknown_card' });
  });

  it(`holds at most ${DISPLAY_SLOTS} cards`, () => {
    let profile: Profile = COLLECTOR;
    for (const id of ['spark', 'resonance', 'iron_memory', 'flicker', 'brace', 'quick_jab']) profile = add(profile, id);
    expect(profile.favorites).toHaveLength(DISPLAY_SLOTS);
    expect(addFavorite(profile, 'guard_up')).toEqual({ ok: false, reason: 'full' });
    expect(describeFavoriteRefusal('full')).toContain(String(DISPLAY_SLOTS));
  });

  it('removing a card closes the gap; removing one not shown changes nothing', () => {
    const profile = add(add(add(COLLECTOR, 'spark'), 'brace'), 'flicker');
    expect(removeFavorite(profile, 'brace').favorites).toEqual(['spark', 'flicker']);
    expect(removeFavorite(profile, 'guard_up')).toBe(profile);
  });

  it('keepOwnedFavorites drops cards that are no longer owned', () => {
    const shown = add(add(COLLECTOR, 'spark'), 'quick_jab');
    const lost: Profile = { ...shown, collection: NEW.collection };
    expect(keepOwnedFavorites(lost).favorites).toEqual(['quick_jab']);
    expect(keepOwnedFavorites(shown)).toBe(shown);
  });

  it('every refusal has a message', () => {
    for (const reason of ['unknown_card', 'not_owned', 'already_shown', 'full'] as const) expect(describeFavoriteRefusal(reason)).not.toBe('');
  });
});

describe('day counter (GDD §3)', () => {
  it('starts on day 1 and sleeping advances it by one, changing nothing else', () => {
    expect(NEW.day).toBe(1);
    const next = sleep(sleep(NEW));
    expect(next).toEqual({ ...NEW, day: 3 });
  });
});
