import { describe, expect, it } from 'vitest';
import { nextInt, seedRng, type CardId } from '../../src/engine';
import { CARDS, getCard } from '../../src/content/cards';
import { RIVALS } from '../../src/content/rivals';
import {
  beginMatch,
  buyPack,
  distinctOwned,
  ECONOMY,
  grantCoins,
  grantPacks,
  loadProfile,
  openPack,
  ownedCount,
  packSize,
  serializeProfile,
  settleMatch,
  startingProfile,
  totalCopies,
  unlockAllRivals,
  type MatchOutcome,
  type Profile,
} from '../../src/meta';
import { deepFreeze } from '../engine/helpers';

const NEW = deepFreeze(startingProfile(1));

/** Begins a real match against `rivalId` and returns the profile and match id; fails the test if refused. */
function begin(profile: Profile, rivalId = 'max'): { profile: Profile; matchId: number } {
  const result = beginMatch(profile, rivalId);
  if (!result.ok) throw new Error(`beginMatch refused: ${result.reason}`);
  return result;
}

function play(profile: Profile, outcome: MatchOutcome, rivalId = 'max') {
  const started = begin(profile, rivalId);
  const settled = settleMatch(started.profile, started.matchId, outcome);
  if (!settled.ok) throw new Error('settleMatch refused');
  return settled;
}

describe('economy numbers (GDD §7 suggestions)', () => {
  it('start from the GDD values', () => {
    expect(ECONOMY).toEqual({ startingCoins: 0, startingPacks: 1, winReward: 50, lossReward: 10, firstWinBonus: 25, packPrice: 50, commonSlots: 3, rareChance: 0.2 });
  });

  it('packSize counts every slot of an opened booster', () => {
    expect(packSize()).toBe(5);
    const opened = openPack(startingProfile(7));
    expect(opened.ok && opened.cards.length).toBe(packSize());
  });
});

describe('beginMatch', () => {
  it('opens a match against an unlocked rival and counts it', () => {
    const { profile, matchId } = begin(NEW);
    expect(matchId).toBe(1);
    expect(profile.openMatch).toEqual({ id: 1, rivalId: 'max' });
    expect(profile.nextMatchId).toBe(2);
    expect({ ...profile, openMatch: null, nextMatchId: 1 }).toEqual(NEW); // nothing else changes
  });

  it('refuses a locked or unknown rival and changes nothing', () => {
    expect(beginMatch(NEW, 'oliver')).toEqual({ ok: false, reason: 'locked' });
    expect(beginMatch(NEW, 'nobody')).toEqual({ ok: false, reason: 'unknown_rival' });
  });

  it('abandons a match that was still open: it can no longer be paid', () => {
    const first = begin(NEW);
    const second = begin(first.profile);
    expect(second.matchId).toBe(2);
    expect(settleMatch(second.profile, first.matchId, 'win')).toEqual({ ok: false, reason: 'not_open' });
  });
});

describe('settleMatch: rewards are paid exactly once (GDD §9)', () => {
  it('a first win pays the win reward plus the first-win bonus and unlocks the next rival', () => {
    const { profile, reward } = play(NEW, 'win');
    expect(reward).toEqual({ rivalId: 'max', outcome: 'win', coins: 75, baseCoins: 50, firstWinBonus: 25, unlocked: 'oliver', championDefeated: false });
    expect(profile).toMatchObject({ coins: 75, rivalRecords: { max: { wins: 1, losses: 0 } }, unlockedRivals: ['max', 'oliver'], openMatch: null });
  });

  it('a later win pays only the win reward and unlocks nothing new', () => {
    const { profile, reward } = play(play(NEW, 'win').profile, 'win');
    expect(reward).toMatchObject({ coins: 50, firstWinBonus: 0, unlocked: null });
    expect(profile).toMatchObject({ coins: 125, rivalRecords: { max: { wins: 2, losses: 0 } }, unlockedRivals: ['max', 'oliver'] });
  });

  it('a loss pays the loss reward, records it and unlocks nothing; the first-win bonus waits for the first win', () => {
    const lost = play(NEW, 'loss');
    expect(lost.reward).toMatchObject({ coins: 10, baseCoins: 10, firstWinBonus: 0, unlocked: null });
    expect(lost.profile).toMatchObject({ coins: 10, rivalRecords: { max: { wins: 0, losses: 1 } }, unlockedRivals: ['max'] });
    expect(play(lost.profile, 'win').reward.firstWinBonus).toBe(25);
  });

  it('a draw pays like a loss but is recorded as neither', () => {
    const { profile, reward } = play(NEW, 'draw');
    expect(reward.coins).toBe(10);
    expect(profile.rivalRecords).toEqual({});
  });

  it('settling the same match twice pays nothing and changes nothing', () => {
    const started = begin(NEW);
    const once = settleMatch(started.profile, started.matchId, 'win');
    if (!once.ok) throw new Error('first settle refused');
    const frozen = deepFreeze(once.profile);
    expect(settleMatch(frozen, started.matchId, 'win')).toEqual({ ok: false, reason: 'not_open' });
    expect(settleMatch(frozen, started.matchId, 'loss')).toEqual({ ok: false, reason: 'not_open' });
  });

  it('refuses a match id that was never opened, and an unsettled match lost to a reload', () => {
    expect(settleMatch(NEW, 1, 'win')).toEqual({ ok: false, reason: 'not_open' });
    const started = begin(NEW);
    const reloaded = loadProfile(serializeProfile(started.profile)).profile;
    expect(settleMatch(reloaded, started.matchId, 'win')).toEqual({ ok: false, reason: 'not_open' });
  });

  it('climbing the ladder unlocks each rival in turn, and beating the champion is reported once', () => {
    let profile: Profile = NEW;
    const unlocked: (string | null)[] = [];
    for (const rival of RIVALS) {
      const { profile: next, reward } = play(profile, 'win', rival.id);
      unlocked.push(reward.unlocked);
      expect(reward.championDefeated, rival.id).toBe(rival.id === 'violet');
      profile = next;
    }
    expect(unlocked).toEqual(['oliver', 'luna', 'violet', null]);
    expect(profile.unlockedRivals).toEqual(['max', 'oliver', 'luna', 'violet']);
    expect(profile.coins).toBe(4 * 75);
    expect(play(profile, 'win', 'violet').reward.championDefeated).toBe(false);
    // Records stay in ladder order however they were earned.
    expect(Object.keys(play(profile, 'loss', 'max').profile.rivalRecords)).toEqual(['max', 'oliver', 'luna', 'violet']);
  });

  it('a rival unlocked by the dev button is not unlocked again', () => {
    const all = deepFreeze(unlockAllRivals(NEW));
    expect(all.unlockedRivals).toEqual(['max', 'oliver', 'luna', 'violet']);
    expect(play(all, 'win', 'max').reward.unlocked).toBeNull();
    expect(play(all, 'win', 'luna').reward).toMatchObject({ unlocked: null, firstWinBonus: 25 });
  });
});

describe('buyPack', () => {
  it('turns the pack price into one unopened booster', () => {
    const result = buyPack(deepFreeze(grantCoins(NEW, 60)));
    expect(result).toEqual({ ok: true, profile: { ...NEW, coins: 10, unopenedPacks: 2 } });
  });

  it('refuses without enough coins and changes nothing', () => {
    expect(buyPack(deepFreeze(grantCoins(NEW, 49)))).toEqual({ ok: false, reason: 'not_enough_coins' });
    expect(buyPack(NEW)).toEqual({ ok: false, reason: 'not_enough_coins' });
  });
});

describe('openPack', () => {
  it('refuses with no booster to open', () => {
    expect(openPack(deepFreeze({ ...NEW, unopenedPacks: 0 }))).toEqual({ ok: false, reason: 'no_packs' });
  });

  it('gives five cards: three commons, an uncommon, then a rare or an uncommon', () => {
    for (let seed = 0; seed < 200; seed++) {
      const result = openPack(deepFreeze(startingProfile(seed)));
      if (!result.ok) throw new Error('refused');
      const rarities = result.cards.map((c) => c.rarity);
      expect(rarities.slice(0, 4)).toEqual(['common', 'common', 'common', 'uncommon']);
      expect(['uncommon', 'rare']).toContain(rarities[4]);
      for (const card of result.cards) expect(getCard(card.cardId).rarity).toBe(card.rarity);
    }
  });

  it('adds the cards, uses up the booster and advances the RNG', () => {
    const result = openPack(NEW);
    if (!result.ok) throw new Error('refused');
    const { profile, cards } = result;
    expect(profile.unopenedPacks).toBe(0);
    expect(totalCopies(profile.collection)).toBe(totalCopies(NEW.collection) + 5);
    for (const card of cards) expect(ownedCount(profile.collection, card.cardId)).toBeGreaterThan(0);
    expect(profile.packRng).not.toBe(NEW.packRng);
    expect({ ...profile, collection: NEW.collection, unopenedPacks: 1, packRng: NEW.packRng }).toEqual(NEW);
  });

  it('opens the same cards from the same save, so a reload cannot reroll a booster', () => {
    const a = openPack(NEW);
    const b = openPack(loadProfile(serializeProfile(NEW)).profile);
    expect(b).toEqual(a);
    // The next booster is different.
    if (!a.ok) throw new Error('refused');
    const next = openPack(grantPacks(a.profile, 1));
    if (!next.ok) throw new Error('refused');
    expect(next.cards).not.toEqual(a.cards);
  });

  it('marks the first copy of a card the player did not own as new', () => {
    // A collection without the commons, so most cards are new; a duplicate inside one booster is new only once.
    for (let seed = 0; seed < 100; seed++) {
      const profile = { ...startingProfile(seed), collection: { quick_jab: 1 } };
      const result = openPack(profile);
      if (!result.ok) throw new Error('refused');
      const seen = new Set<CardId>();
      for (const card of result.cards) {
        expect(card.isNew, `${seed} ${card.cardId}`).toBe(card.cardId !== 'quick_jab' && !seen.has(card.cardId));
        seen.add(card.cardId);
      }
    }
  });

  it('has the GDD odds over many boosters: 20% rare in the last slot, every card of a rarity equally likely', () => {
    const packs = 20_000;
    let profile: Profile = { ...NEW, unopenedPacks: packs };
    const pulls = new Map<CardId, number>();
    let rares = 0;
    for (let i = 0; i < packs; i++) {
      const result = openPack(profile);
      if (!result.ok) throw new Error('refused');
      profile = result.profile;
      if (result.cards[4]?.rarity === 'rare') rares++;
      for (const card of result.cards) pulls.set(card.cardId, (pulls.get(card.cardId) ?? 0) + 1);
    }
    expect(rares / packs).toBeCloseTo(0.2, 1);
    const byRarity = (rarity: string) => CARDS.filter((c) => c.rarity === rarity).map((c) => pulls.get(c.id) ?? 0);
    const commons = byRarity('common');
    const expectedCommon = (3 * packs) / commons.length;
    for (const count of commons) expect(Math.abs(count - expectedCommon) / expectedCommon).toBeLessThan(0.05);
    const rareCounts = byRarity('rare');
    for (const count of rareCounts) expect(Math.abs(count - rares / rareCounts.length) / (rares / rareCounts.length)).toBeLessThan(0.1);
    expect(distinctOwned(profile.collection, CARDS)).toBe(CARDS.length);
  });
});

describe('economy fuzz: random play never breaks the books', () => {
  it('keeps coins and boosters whole and never negative, and every coin is accounted for', () => {
    for (let seed = 0; seed < 50; seed++) {
      let rng = seedRng(seed);
      const roll = (n: number): number => {
        const [value, next] = nextInt(rng, n);
        rng = next;
        return value;
      };
      let profile: Profile = startingProfile(seed);
      let earned = 0;
      let spent = 0;
      let opened = 0;
      let openMatch: number | null = null;
      for (let step = 0; step < 300; step++) {
        const before = profile;
        switch (roll(5)) {
          case 0: {
            const rival = RIVALS[roll(RIVALS.length)]?.id ?? 'max';
            const result = beginMatch(profile, rival);
            if (result.ok) [profile, openMatch] = [result.profile, result.matchId];
            break;
          }
          case 1: {
            const outcome = (['win', 'loss', 'draw'] as const)[roll(3)] ?? 'win';
            const result = settleMatch(profile, openMatch ?? 0, outcome);
            if (result.ok) {
              profile = result.profile;
              earned += result.reward.coins;
            } else expect(profile).toBe(before);
            openMatch = null;
            break;
          }
          case 2: {
            const result = buyPack(profile);
            if (result.ok) [profile, spent] = [result.profile, spent + ECONOMY.packPrice];
            break;
          }
          default: {
            const result = openPack(profile);
            if (result.ok) [profile, opened] = [result.profile, opened + 1];
          }
        }
        expect(Number.isInteger(profile.coins) && profile.coins >= 0).toBe(true);
        expect(Number.isInteger(profile.unopenedPacks) && profile.unopenedPacks >= 0).toBe(true);
        expect(profile.coins).toBe(earned - spent);
        expect(totalCopies(profile.collection)).toBe(15 + 5 * opened);
        expect(profile.unopenedPacks).toBe(1 + spent / ECONOMY.packPrice - opened);
        expect(profile.unlockedRivals[0]).toBe('max');
      }
      // Whatever happened, the profile survives a save and load unchanged (apart from an open match).
      expect(loadProfile(serializeProfile(profile)).profile).toEqual({ ...profile, openMatch: null });
    }
  });
});
