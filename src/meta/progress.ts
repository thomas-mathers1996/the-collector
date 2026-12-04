import { CARDS } from '../content/cards';
import { RIVALS, type RivalDefinition } from '../content/rivals';
import type { CardDefinition } from '../engine';
import { distinctOwned, totalCopies } from './collection';
import { isRivalUnlocked, rivalRecord, type Profile, type RivalRecord } from './profile';

/**
 * Read-only progression summaries for the menu (GDD §6 "unlock order", §7
 * "track wins and losses"). Nothing here changes a profile.
 */

/** One step of the rival ladder as the player sees it. */
export interface LadderStep {
  rival: RivalDefinition;
  unlocked: boolean;
  record: RivalRecord;
  /** The rival to beat to unlock this one, or null if it is unlocked (or first on the ladder). */
  unlockedBy: RivalDefinition | null;
}

export function rivalLadder(profile: Profile, rivals: readonly RivalDefinition[] = RIVALS): LadderStep[] {
  return rivals.map((rival, i) => {
    const unlocked = isRivalUnlocked(profile, rival.id);
    return { rival, unlocked, record: rivalRecord(profile, rival.id), unlockedBy: unlocked ? null : (rivals[i - 1] ?? null) };
  });
}

/** True once the last rival on the ladder (the champion) has been beaten in a real match. */
export function isChampionDefeated(profile: Profile, rivals: readonly RivalDefinition[] = RIVALS): boolean {
  const champion = rivals[rivals.length - 1];
  return champion !== undefined && rivalRecord(profile, champion.id).wins > 0;
}

export interface ProfileStats {
  coins: number;
  unopenedPacks: number;
  distinctCards: number;
  catalogSize: number;
  totalCopies: number;
  wins: number;
  losses: number;
}

/** The numbers the menu's stats bar shows. */
export function profileStats(profile: Profile, catalog: readonly CardDefinition[] = CARDS): ProfileStats {
  let wins = 0;
  let losses = 0;
  for (const record of Object.values(profile.rivalRecords)) {
    wins += record.wins;
    losses += record.losses;
  }
  return {
    coins: profile.coins,
    unopenedPacks: profile.unopenedPacks,
    distinctCards: distinctOwned(profile.collection, catalog),
    catalogSize: catalog.length,
    totalCopies: totalCopies(profile.collection),
    wins,
    losses,
  };
}
