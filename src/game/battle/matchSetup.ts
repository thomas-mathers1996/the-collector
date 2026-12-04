import type { Action } from '../../engine';
import { DECKS, MAX_DECK, STARTER_DECK, type DeckDefinition } from '../../content/decks';
import { MAX, RIVALS, type RivalDefinition } from '../../content/rivals';
import { isRivalUnlocked, type Profile } from '../../meta';
import { getProfile } from '../profileStore';

/** Why a duel pays nothing (Phase 4 plan: only real matches pay). */
export type PracticeReason = 'player_deck' | 'rival_deck' | 'seed' | 'locked';

/**
 * A real match pays coins, counts in the rival's record and can unlock the
 * next rival. Everything else is practice.
 */
export type MatchMode = { kind: 'real' } | { kind: 'practice'; reason: PracticeReason };

export const PRACTICE_REASON_TEXT: Record<PracticeReason, string> = {
  player_deck: 'you are not using My deck',
  rival_deck: 'the rival is not using their own deck',
  seed: 'the seed was chosen',
  locked: 'this rival is still locked',
};

/** Everything needed to start (or restart) a duel. The human is always p1. */
export interface MatchSetup {
  seed: number;
  playerDeck: DeckDefinition;
  rival: RivalDefinition;
  rivalDeck: DeckDefinition;
  mode: MatchMode;
  /** Started from the computer in the room: leaving the duel goes back to the room, next to the computer. Otherwise to the dev menu. */
  fromRoom?: boolean;
}

/**
 * Only My deck against the rival's own deck, on a fresh random seed, against
 * an unlocked rival, is a real match. A chosen seed (the same-seed rematch or
 * a `?seed=` URL) is practice, so a known winning seed cannot be farmed.
 */
export function matchMode(
  setup: Pick<MatchSetup, 'playerDeck' | 'rival' | 'rivalDeck'>,
  freshSeed: boolean,
  profile: Profile = getProfile(),
): MatchMode {
  const practice = (reason: PracticeReason): MatchMode => ({ kind: 'practice', reason });
  if (setup.playerDeck.id !== MY_DECK_ID) return practice('player_deck');
  if (setup.rivalDeck.id !== setup.rival.deck.id) return practice('rival_deck');
  if (!freshSeed) return practice('seed');
  if (!isRivalUnlocked(profile, setup.rival.id)) return practice('locked');
  return { kind: 'real' };
}

/** A new duel on a fresh random seed. */
export function newMatch(base: Pick<MatchSetup, 'playerDeck' | 'rival' | 'rivalDeck' | 'fromRoom'>): MatchSetup {
  return { ...base, seed: randomSeed(), mode: matchMode(base, true) };
}

/** Copied to the clipboard with C. With the same code, it replays the match exactly. */
export interface ReplayRecord {
  version: 1;
  seed: number;
  aiSeed: number;
  playerDeck: string;
  /** The player's cards, since "My deck" changes as the player edits it. */
  playerCards: string[];
  rival: string;
  rivalDeck: string;
  actions: Action[];
}

/** The AI's own RNG is seeded from the match seed, so a seed replays the AI too. */
export function aiSeedFor(seed: number): number {
  return (seed ^ 0x5f3759df) >>> 0;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

export function findDeck(id: string | null, fallback: DeckDefinition): DeckDefinition {
  return DECKS.find((d) => d.id === id) ?? fallback;
}

export const MY_DECK_ID = 'my_deck';

/** The player's saved active deck (from the deckbuilder), as a deck the menu and battle can use. */
export function myDeck(): DeckDefinition {
  return { id: MY_DECK_ID, name: 'My deck', description: 'Your saved deck from the deckbuilder.', cards: getProfile().activeDeck };
}

/** Like `findDeck`, but also knows "My deck". */
export function findPlayerDeck(id: string | null, fallback: DeckDefinition): DeckDefinition {
  return id === MY_DECK_ID ? myDeck() : findDeck(id, fallback);
}

export function defaultSetup(): MatchSetup {
  return newMatch({ playerDeck: myDeck(), rival: MAX, rivalDeck: MAX_DECK });
}

/**
 * Debug aid: `?seed=123&deck=starter&vs=max&rival=max` starts that exact
 * match straight away (`deck=my_deck` uses the saved deck; the default is
 * the starter deck, so a URL always means the same match). It is always
 * practice. Returns null when there is no seed in the URL.
 */
export function setupFromUrl(search: string): MatchSetup | null {
  const params = new URLSearchParams(search);
  const seedText = params.get('seed');
  if (seedText === null) return null;
  const seed = Number.parseInt(seedText, 10);
  if (!Number.isFinite(seed)) return null;
  const rival: RivalDefinition = RIVALS.find((r) => r.id === params.get('rival')) ?? MAX;
  return {
    seed: seed >>> 0,
    playerDeck: findPlayerDeck(params.get('deck'), STARTER_DECK),
    rival,
    rivalDeck: findDeck(params.get('vs'), rival.deck),
    mode: { kind: 'practice', reason: 'seed' },
  };
}
