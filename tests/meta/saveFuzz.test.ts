import { describe, expect, it } from 'vitest';
import { nextInt, seedRng, type RngState } from '../../src/engine';
import { CARDS } from '../../src/content/cards';
import { RIVALS } from '../../src/content/rivals';
import {
  addFavorite,
  addToDeck,
  beginMatch,
  buyPack,
  grantCards,
  grantCoins,
  loadProfile,
  openPack,
  removeFavorite,
  removeFromDeck,
  serializeProfile,
  settleMatch,
  sleep,
  startingProfile,
  unlockAllRivals,
  type MatchOutcome,
  type Profile,
} from '../../src/meta';
import { furnitureDef } from '../../src/content/furniture';
import { candidateCells, movePiece, placeFromStorage, storePiece, type PlaceResult } from '../../src/world';

/**
 * Phase 6 plan, GDD §11 ("collection, deck, currency, unlocks and display
 * choices survive a game reload"): whatever a player does, saving and loading
 * gives the same profile back, apart from an unsettled match, which is never
 * saved. Rearranging the room (decorating) is part of it too.
 */
const OUTCOMES: readonly MatchOutcome[] = ['win', 'loss', 'draw'];
const STEPS = 60;
const CAREERS = 40;

type Step = (profile: Profile, pick: (n: number) => number) => Profile;

const STEP_KINDS: readonly Step[] = [
  (p, pick) => grantCoins(p, 10 * (1 + pick(10))),
  (p) => {
    const bought = buyPack(p);
    return bought.ok ? bought.profile : p;
  },
  (p) => {
    const opened = openPack(p);
    return opened.ok ? opened.profile : p;
  },
  (p, pick) => grantCards(p, [CARDS[pick(CARDS.length)]?.id ?? 'quick_jab']),
  (p, pick) => {
    const owned = Object.keys(p.collection);
    const edit = addToDeck(p.activeDeck, owned[pick(owned.length)] ?? 'quick_jab', p.collection, CARDS);
    return edit.ok ? { ...p, activeDeck: edit.deck } : p;
  },
  (p, pick) => {
    const edit = removeFromDeck(p.activeDeck, p.activeDeck[pick(p.activeDeck.length)] ?? 'quick_jab');
    return edit.ok ? { ...p, activeDeck: edit.deck } : p;
  },
  (p, pick) => {
    const rival = RIVALS[pick(RIVALS.length)]?.id ?? 'max';
    const begun = beginMatch(p, rival);
    if (!begun.ok) return p;
    // Sometimes the player reloads mid-duel: the match stays open, and the save must drop it.
    if (pick(4) === 0) return begun.profile;
    const settled = settleMatch(begun.profile, begun.matchId, OUTCOMES[pick(OUTCOMES.length)] ?? 'loss');
    return settled.ok ? settled.profile : begun.profile;
  },
  (p, pick) => {
    const owned = Object.keys(p.collection);
    const added = addFavorite(p, owned[pick(owned.length)] ?? 'quick_jab');
    return added.ok ? added.profile : p;
  },
  (p, pick) => removeFavorite(p, p.favorites[pick(Math.max(1, p.favorites.length))] ?? 'quick_jab'),
  (p) => sleep(p),
  (p, pick) => (pick(20) === 0 ? unlockAllRivals(p) : p),
  // Decorating: move a piece, store one or take one out (only moves the placement rules accept).
  (p, pick) => {
    const piece = p.room.placed[pick(p.room.placed.length)];
    if (piece === undefined) return p;
    const cells = candidateCells(furnitureDef(piece.def));
    const cell = cells[pick(cells.length)] ?? { x: piece.x, y: piece.y };
    return withLayout(p, movePiece(p.room, piece.uid, cell.x, cell.y));
  },
  (p, pick) => withLayout(p, storePiece(p.room, p.room.placed[pick(p.room.placed.length)]?.uid ?? 0)),
  (p, pick) => {
    const id = p.room.stored[pick(p.room.stored.length)];
    if (id === undefined) return p;
    const cells = candidateCells(furnitureDef(id));
    const cell = cells[pick(cells.length)] ?? { x: 0, y: 0 };
    return withLayout(p, placeFromStorage(p.room, id, cell.x, cell.y));
  },
];

function withLayout(profile: Profile, result: PlaceResult): Profile {
  return result.ok ? { ...profile, room: result.layout } : profile;
}

function playCareer(seed: number): Profile[] {
  let rng: RngState = seedRng(seed);
  const pick = (n: number): number => {
    const [value, next] = nextInt(rng, Math.max(1, n));
    rng = next;
    return value;
  };
  let profile = startingProfile(seed);
  const seen = [profile];
  for (let i = 0; i < STEPS; i++) {
    const step = STEP_KINDS[pick(STEP_KINDS.length)];
    if (step !== undefined) profile = step(profile, pick);
    seen.push(profile);
  }
  return seen;
}

describe('save round trip over random careers', () => {
  it('every profile along the way loads back unchanged', () => {
    let checked = 0;
    for (let seed = 1; seed <= CAREERS; seed++) {
      for (const profile of playCareer(seed)) {
        const loaded = loadProfile(serializeProfile(profile), CARDS, 999);
        expect(loaded.notes, `seed ${seed}`).toEqual([]);
        expect(loaded.status).toBe('loaded');
        expect(loaded.profile).toEqual({ ...profile, openMatch: null });
        checked++;
      }
    }
    expect(checked).toBe(CAREERS * (STEPS + 1));
  });

  it('the careers reach the interesting states', () => {
    const all = Array.from({ length: CAREERS }, (_, i) => playCareer(i + 1)).flat();
    expect(all.some((p) => p.openMatch !== null)).toBe(true);
    expect(all.some((p) => p.favorites.length > 0)).toBe(true);
    expect(all.some((p) => p.day > 3)).toBe(true);
    expect(all.some((p) => p.unlockedRivals.length > 1)).toBe(true);
    expect(all.some((p) => p.activeDeck.length < 15)).toBe(true);
    expect(all.some((p) => Object.keys(p.rivalRecords).length > 0)).toBe(true);
    expect(all.some((p) => p.room.stored.length > 0)).toBe(true);
    expect(all.some((p) => p.room.nextUid > 22)).toBe(true);
  });
});
