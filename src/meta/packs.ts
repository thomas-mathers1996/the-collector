import { nextFloat, nextInt, type CardDefinition, type CardId, type Rarity } from '../engine';
import { CARDS } from '../content/cards';
import { ownedCount } from './collection';
import { ECONOMY, type Economy } from './economy';
import { grantCards, type Profile } from './profile';

/**
 * The shop and booster opening (GDD §7). Each function is one atomic
 * transaction: it returns the whole new profile, or a refusal and nothing
 * changes. Boosters draw from the profile's own seeded RNG, so the same save
 * always opens the same cards and a reload cannot reroll them.
 */
export type BuyPackResult = { ok: true; profile: Profile } | { ok: false; reason: 'not_enough_coins' };

export function buyPack(profile: Profile, economy: Economy = ECONOMY): BuyPackResult {
  if (profile.coins < economy.packPrice) return { ok: false, reason: 'not_enough_coins' };
  return { ok: true, profile: { ...profile, coins: profile.coins - economy.packPrice, unopenedPacks: profile.unopenedPacks + 1 } };
}

/** One revealed card. `isNew` is true for the first copy of a card the player did not own before this booster. */
export interface PackCard {
  cardId: CardId;
  rarity: Rarity;
  isNew: boolean;
}

export type OpenPackResult = { ok: true; profile: Profile; cards: PackCard[] } | { ok: false; reason: 'no_packs' };

/**
 * Opens one booster: `commonSlots` commons, one uncommon, then one slot that
 * is rare with `rareChance` and otherwise uncommon. Within a rarity every
 * card is equally likely, and duplicates are allowed.
 */
export function openPack(profile: Profile, catalog: readonly CardDefinition[] = CARDS, economy: Economy = ECONOMY): OpenPackResult {
  if (profile.unopenedPacks <= 0) return { ok: false, reason: 'no_packs' };
  let rng = profile.packRng;
  const draw = (rarity: Rarity): CardDefinition => {
    const pool = catalog.filter((c) => c.rarity === rarity);
    const [index, next] = nextInt(rng, pool.length);
    rng = next;
    const card = pool[index];
    if (card === undefined) throw new Error(`No ${rarity} cards to put in a booster.`);
    return card;
  };

  const slots: Rarity[] = [...Array.from({ length: economy.commonSlots }, (): Rarity => 'common'), 'uncommon'];
  const [roll, afterRoll] = nextFloat(rng);
  rng = afterRoll;
  slots.push(roll < economy.rareChance ? 'rare' : 'uncommon');

  const drawn = slots.map(draw);
  const seen = new Set<CardId>();
  const cards = drawn.map((card): PackCard => {
    const isNew = ownedCount(profile.collection, card.id) === 0 && !seen.has(card.id);
    seen.add(card.id);
    return { cardId: card.id, rarity: card.rarity, isNew };
  });

  const opened: Profile = { ...grantCards(profile, drawn.map((c) => c.id)), unopenedPacks: profile.unopenedPacks - 1, packRng: rng };
  return { ok: true, profile: opened, cards };
}

/** Dev aids (Phase 4 plan): extra coins and boosters for testing. */
export function grantCoins(profile: Profile, coins: number): Profile {
  return { ...profile, coins: profile.coins + Math.max(0, Math.floor(coins)) };
}

export function grantPacks(profile: Profile, packs: number): Profile {
  return { ...profile, unopenedPacks: profile.unopenedPacks + Math.max(0, Math.floor(packs)) };
}
