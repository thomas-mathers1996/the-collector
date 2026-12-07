/**
 * Every tuning number of the economy (GDD §7 suggestions, to tune with
 * `npm run sim -- --economy` and playtests). Like the duel's `RULES`, one
 * object holds them all. The rules that use them are in `matches.ts`
 * (rewards and unlocks) and `packs.ts` (the shop and booster opening).
 */
export interface Economy {
  /** A new player's coins and unopened boosters (GDD §7: "zero coins and one free booster"). */
  startingCoins: number;
  startingPacks: number;
  winReward: number;
  lossReward: number;
  /** Paid on top of the win reward the first time the player beats each rival. */
  firstWinBonus: number;
  packPrice: number;
  /** A booster: this many common slots, one uncommon slot, and one slot that is rare with `rareChance`, otherwise uncommon. */
  commonSlots: number;
  rareChance: number;
}

export const ECONOMY: Readonly<Economy> = {
  startingCoins: 0,
  startingPacks: 1,
  winReward: 50,
  lossReward: 10,
  firstWinBonus: 25,
  packPrice: 50,
  commonSlots: 3,
  rareChance: 0.2,
};

/** How many cards a booster holds: the common slots, the uncommon slot and the rare-or-uncommon slot. */
export function packSize(economy: Economy = ECONOMY): number {
  return economy.commonSlots + 2;
}
