import type { CardDefinition, CardId } from '../engine';
import { CARDS } from '../content/cards';
import { ownedCount } from './collection';
import type { Profile } from './profile';

/**
 * The display cabinet and the day counter (GDD §3, §7: "cards selected for
 * display", "advance the day counter"). Like the rest of `meta`, every
 * function returns new data or a refusal that changes nothing.
 */

/** How many favourite cards the cabinet holds (GDD §3: "a small number"; Phase 5 plan default). */
export const DISPLAY_SLOTS = 6;

export type FavoriteRefusal = 'unknown_card' | 'not_owned' | 'already_shown' | 'full';

export type AddFavoriteResult = { ok: true; profile: Profile } | { ok: false; reason: FavoriteRefusal };

/** Puts an owned card on the next free shelf. Each card is shown once. */
export function addFavorite(profile: Profile, cardId: CardId, catalog: readonly CardDefinition[] = CARDS): AddFavoriteResult {
  if (!catalog.some((c) => c.id === cardId)) return { ok: false, reason: 'unknown_card' };
  if (ownedCount(profile.collection, cardId) === 0) return { ok: false, reason: 'not_owned' };
  if (profile.favorites.includes(cardId)) return { ok: false, reason: 'already_shown' };
  if (profile.favorites.length >= DISPLAY_SLOTS) return { ok: false, reason: 'full' };
  return { ok: true, profile: { ...profile, favorites: [...profile.favorites, cardId] } };
}

/** Takes a card off the shelves; the others close the gap. Removing a card that is not shown changes nothing. */
export function removeFavorite(profile: Profile, cardId: CardId): Profile {
  if (!profile.favorites.includes(cardId)) return profile;
  return { ...profile, favorites: profile.favorites.filter((id) => id !== cardId) };
}

/** Drops favourites the player no longer owns (after a dev collection preset, for example). */
export function keepOwnedFavorites(profile: Profile): Profile {
  const kept = profile.favorites.filter((id) => ownedCount(profile.collection, id) > 0);
  return kept.length === profile.favorites.length ? profile : { ...profile, favorites: kept };
}

export function describeFavoriteRefusal(reason: FavoriteRefusal): string {
  switch (reason) {
    case 'unknown_card':
      return 'That card does not exist.';
    case 'not_owned':
      return "You don't own that card yet.";
    case 'already_shown':
      return 'That card is already on display.';
    case 'full':
      return `The cabinet holds ${DISPLAY_SLOTS} cards. Take one off first.`;
    default: {
      const unknown: never = reason;
      throw new Error(`Unknown refusal ${String(unknown)}`);
    }
  }
}

/** Sleeping in the bed starts the next day. Nothing else depends on the day yet (Phase 5 plan). */
export function sleep(profile: Profile): Profile {
  return { ...profile, day: profile.day + 1 };
}
