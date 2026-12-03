import { CARDS } from '../content/cards';
import { grantCards, startingProfile, type Profile } from '../meta';

/**
 * The player's profile while the game runs. Scenes read it and replace it
 * with new values from `src/meta`; they never change it in place. It lives
 * in memory only until the local save arrives (milestone 3.5).
 */
let current: Profile = startingProfile();

export function getProfile(): Profile {
  return current;
}

export function setProfile(next: Profile): void {
  current = next;
}

// Development aid until the dev collection presets arrive (3.5):
// `profile.grantAll()` in the browser console gives three of every card.
if (import.meta.env.DEV) {
  (window as unknown as { profile: unknown }).profile = {
    get: getProfile,
    set: setProfile,
    grantAll: () => {
      setProfile(grantCards(startingProfile(), CARDS.flatMap((c) => [c.id, c.id, c.id])));
    },
  };
}
