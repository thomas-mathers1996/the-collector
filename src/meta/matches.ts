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

/** The deck id the player's saved active deck goes by when a duel is set up. */
export const MY_DECK_ID = 'my_deck';

/** Why a duel pays nothing (Phase 4 plan: only real matches pay). */
export type PracticeReason = 'player_deck' | 'rival_deck' | 'seed' | 'locked';

/**
 * A real match pays coins, counts in the rival's record and can unlock the
 * next rival. Everything else is practice.
 */
export type MatchMode = { kind: 'real' } | { kind: 'practice'; reason: PracticeReason };

/** The choices behind a duel that decide whether it pays. */
export interface MatchChoice {
  playerDeckId: string;
  rivalId: string;
  rivalDeckId: string;
  /** False for a chosen seed (the same-seed rematch or a `?seed=` URL). */
  freshSeed: boolean;
}

/**
 * Only My deck against the rival's own deck, on a fresh random seed, against
 * an unlocked rival, is a real match. A chosen seed is practice, so a known
 * winning seed cannot be farmed. An unknown rival counts as locked.
 */
export function matchMode(profile: Profile, choice: MatchChoice, rivals: readonly RivalDefinition[] = RIVALS): MatchMode {
  const practice = (reason: PracticeReason): MatchMode => ({ kind: 'practice', reason });
  const rival = rivals.find((r) => r.id === choice.rivalId);
  if (choice.playerDeckId !== MY_DECK_ID) return practice('player_deck');
  if (rival !== undefined && choice.rivalDeckId !== rival.deck.id) return practice('rival_deck');
  if (!choice.freshSeed) return practice('seed');
  if (rival === undefined || !isRivalUnlocked(profile, rival.id)) return practice('locked');
  return { kind: 'real' };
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
