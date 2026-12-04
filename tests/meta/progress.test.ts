import { describe, expect, it } from 'vitest';
import { CARDS } from '../../src/content/cards';
import { RIVALS } from '../../src/content/rivals';
import {
  beginMatch,
  grantCards,
  isChampionDefeated,
  profileStats,
  rivalLadder,
  settleMatch,
  startingProfile,
  unlockAllRivals,
  type MatchOutcome,
  type Profile,
} from '../../src/meta';
import { deepFreeze } from '../engine/helpers';

const NEW = deepFreeze(startingProfile(1));

function play(profile: Profile, rivalId: string, outcome: MatchOutcome): Profile {
  const started = beginMatch(profile, rivalId);
  if (!started.ok) throw new Error(`beginMatch refused: ${started.reason}`);
  const settled = settleMatch(started.profile, started.matchId, outcome);
  if (!settled.ok) throw new Error('settleMatch refused');
  return settled.profile;
}

describe('rivalLadder', () => {
  it('a new player has only the first rival unlocked, and each locked rival names the one to beat', () => {
    const ladder = rivalLadder(NEW);
    expect(ladder.map((s) => s.rival.id)).toEqual(RIVALS.map((r) => r.id));
    expect(ladder.map((s) => s.unlocked)).toEqual([true, false, false, false]);
    expect(ladder.map((s) => s.unlockedBy?.id ?? null)).toEqual([null, 'max', 'oliver', 'luna']);
    expect(ladder.every((s) => s.record.wins === 0 && s.record.losses === 0)).toBe(true);
  });

  it('shows records and moves the lock along as rivals are beaten', () => {
    let profile = play(NEW, 'max', 'loss');
    profile = play(profile, 'max', 'win');
    const ladder = rivalLadder(profile);
    expect(ladder[0]?.record).toEqual({ wins: 1, losses: 1 });
    expect(ladder.map((s) => s.unlocked)).toEqual([true, true, false, false]);
    expect(ladder[2]?.unlockedBy?.id).toBe('oliver');
  });

  it('nothing is locked after unlock all', () => {
    expect(rivalLadder(unlockAllRivals(NEW)).every((s) => s.unlocked && s.unlockedBy === null)).toBe(true);
  });
});

describe('isChampionDefeated', () => {
  it('is false until the last rival is beaten in a real match, and stays true after a later loss', () => {
    let profile: Profile = unlockAllRivals(NEW);
    expect(isChampionDefeated(profile)).toBe(false);
    profile = play(profile, 'violet', 'loss');
    expect(isChampionDefeated(profile)).toBe(false);
    profile = play(profile, 'violet', 'win');
    expect(isChampionDefeated(profile)).toBe(true);
    profile = play(profile, 'violet', 'loss');
    expect(isChampionDefeated(profile)).toBe(true);
  });

  it('unlocking every rival does not count as beating the champion', () => {
    expect(isChampionDefeated(unlockAllRivals(NEW))).toBe(false);
  });
});

describe('profileStats', () => {
  it('counts coins, boosters, cards and the total record', () => {
    expect(profileStats(NEW)).toEqual({ coins: 0, unopenedPacks: 1, distinctCards: 6, catalogSize: CARDS.length, totalCopies: 15, wins: 0, losses: 0 });
    let profile = play(NEW, 'max', 'win');
    profile = play(profile, 'oliver', 'loss');
    profile = play(profile, 'oliver', 'loss');
    profile = grantCards(profile, ['spark', 'spark']);
    expect(profileStats(profile)).toMatchObject({ coins: 95, distinctCards: 7, totalCopies: 17, wins: 1, losses: 2 });
  });
});
