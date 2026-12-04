import { nextInt, seedRng, type CardDefinition, type CardId } from '../engine';
import { CARDS } from '../content/cards';
import { keepOwnedFavorites } from './display';
import { grantCards, startingProfile, type Profile } from './profile';

/**
 * Dev collection presets (Phase 3 plan), for testing the binder and
 * deckbuilder. Each replaces the collection of `base` with the starter cards
 * plus the preset's cards and makes the starter deck active, so the active
 * deck is always legal afterwards. Coins, boosters, unlocks and records are
 * kept from `base`; favourites the preset no longer owns leave the display.
 */
export type CollectionPreset = 'starter' | 'all' | 'random';

export const PRESET_RANDOM_CARDS = 30;

export function presetProfile(preset: CollectionPreset, seed = 1, catalog: readonly CardDefinition[] = CARDS, base: Profile = startingProfile()): Profile {
  return keepOwnedFavorites(presetCollection(preset, seed, catalog, base));
}

function presetCollection(preset: CollectionPreset, seed: number, catalog: readonly CardDefinition[], base: Profile): Profile {
  const starter = startingProfile();
  const start: Profile = { ...base, collection: starter.collection, activeDeck: starter.activeDeck };
  switch (preset) {
    case 'starter':
      return start;
    case 'all':
      return grantCards(start, catalog.flatMap((c) => [c.id, c.id, c.id]));
    case 'random':
      return grantCards(start, randomCards(PRESET_RANDOM_CARDS, seed, catalog));
    default: {
      const unknown: never = preset;
      throw new Error(`Unknown preset ${String(unknown)}`);
    }
  }
}

/** `count` cards drawn evenly from the catalogue with the seeded RNG (rarity weights arrive with packs). */
function randomCards(count: number, seed: number, catalog: readonly CardDefinition[]): CardId[] {
  let rng = seedRng(seed);
  const cards: CardId[] = [];
  for (let i = 0; i < count; i++) {
    const [index, next] = nextInt(rng, catalog.length);
    rng = next;
    const card = catalog[index];
    if (card !== undefined) cards.push(card.id);
  }
  return cards;
}
