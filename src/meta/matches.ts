import { RIVALS, type RivalDefinition } from '../content/rivals';
import { ECONOMY, type Economy } from './economy';
import { isRivalUnlocked, rivalRecord, type Profile } from './profile';

/**
 * Match rewards and rival unlocks (GDD §6 and §7). A real match is opened
 * with `beginMatch` when it starts and paid by `settleMatch` when it ends.
 * Settling needs the id of the match that is open right now, so a result is
 * paid exactly once (GDD §9: "prevent duplicate claims"): settling again, or
 * settling an earlier match after a new one began, changes nothing.
 * Practice matches never call these.
 */
export type MatchOutcome = 'win' | 'loss' | 'draw';

export type BeginMatchResult = { ok: true; profile: Profile; matchId: number } | { ok: false; reason: 'locked' | 'unknown_rival' };

/** Opens a real match against an unlocked rival. A match that was still open is abandoned: it earns nothing. */
export function beginMatch(profile: Profile, rivalId: string, rivals: readonly RivalDefinition[] = RIVALS): BeginMatchResult {
  if (!rivals.some((r) => r.id === rivalId)) return { ok: false, reason: 'unknown_rival' };
  if (!isRivalUnlocked(profile, rivalId)) return { ok: false, reason: 'locked' };
  const matchId = profile.nextMatchId;
  return { ok: true, matchId, profile: { ...profile, nextMatchId: matchId + 1, openMatch: { id: matchId, rivalId } } };
}

/** What a settled match paid and changed, for the results screen. */
export interface MatchReward {
  rivalId: string;
  outcome: MatchOutcome;
  /** Total coins paid: `baseCoins` plus `firstWinBonus`. */
  coins: number;
  baseCoins: number;
  firstWinBonus: number;
  /** The rival this win unlocked, if any. */
  unlocked: string | null;
  /** True the first time the last rival on the ladder (the champion) is beaten. */
  championDefeated: boolean;
}

export type SettleMatchResult = { ok: true; profile: Profile; reward: MatchReward } | { ok: false; reason: 'not_open' };

/**
 * Pays a finished match once. A win pays `winReward`, plus `firstWinBonus`
 * the first time this rival is beaten, and unlocks the next rival. A loss
 * pays `lossReward`. A draw (only the simulation turn cap makes one) pays
 * like a loss but is recorded as neither.
 */
export function settleMatch(
  profile: Profile,
  matchId: number,
  outcome: MatchOutcome,
  rivals: readonly RivalDefinition[] = RIVALS,
  economy: Economy = ECONOMY,
): SettleMatchResult {
  const open = profile.openMatch;
  if (open?.id !== matchId) return { ok: false, reason: 'not_open' };
  const { rivalId } = open;
  const before = rivalRecord(profile, rivalId);
  const won = outcome === 'win';
  const firstWin = won && before.wins === 0;

  const baseCoins = won ? economy.winReward : economy.lossReward;
  const firstWinBonus = firstWin ? economy.firstWinBonus : 0;
  const index = rivals.findIndex((r) => r.id === rivalId);
  const next = won ? rivals[index + 1] : undefined;
  const unlocked = next !== undefined && !isRivalUnlocked(profile, next.id) ? next.id : null;

  const record = outcome === 'draw' ? before : { wins: before.wins + (won ? 1 : 0), losses: before.losses + (won ? 0 : 1) };
  const rivalRecords = outcome === 'draw' ? profile.rivalRecords : orderedRecords({ ...profile.rivalRecords, [rivalId]: record }, rivals);
  const unlockedRivals = unlocked === null ? profile.unlockedRivals : rivals.filter((r) => r.id === unlocked || isRivalUnlocked(profile, r.id)).map((r) => r.id);

  return {
    ok: true,
    profile: { ...profile, coins: profile.coins + baseCoins + firstWinBonus, rivalRecords, unlockedRivals, openMatch: null },
    reward: {
      rivalId,
      outcome,
      coins: baseCoins + firstWinBonus,
      baseCoins,
      firstWinBonus,
      unlocked,
      championDefeated: firstWin && index === rivals.length - 1,
    },
  };
}

/** Dev aid (Phase 4 plan): every rival unlocked, keeping records and everything else. */
export function unlockAllRivals(profile: Profile, rivals: readonly RivalDefinition[] = RIVALS): Profile {
  return { ...profile, unlockedRivals: rivals.map((r) => r.id) };
}

/** Records in ladder order, so saves stay stable. */
function orderedRecords(records: Profile['rivalRecords'], rivals: readonly RivalDefinition[]): Profile['rivalRecords'] {
  const ordered: Record<string, (typeof records)[string]> = {};
  for (const rival of rivals) {
    const record = records[rival.id];
    if (record !== undefined) ordered[rival.id] = record;
  }
  return ordered;
}
