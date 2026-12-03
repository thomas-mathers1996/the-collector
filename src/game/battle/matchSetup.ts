import type { Action } from '../../engine';
import { DECKS, MAX_DECK, STARTER_DECK, type DeckDefinition } from '../../content/decks';
import { MAX, RIVALS, type RivalDefinition } from '../../content/rivals';

/** Everything needed to start (or restart) a duel. The human is always p1. */
export interface MatchSetup {
  seed: number;
  playerDeck: DeckDefinition;
  rival: RivalDefinition;
  rivalDeck: DeckDefinition;
}

/** Copied to the clipboard with C. With the same code, it replays the match exactly. */
export interface ReplayRecord {
  version: 1;
  seed: number;
  aiSeed: number;
  playerDeck: string;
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

export function defaultSetup(seed = randomSeed()): MatchSetup {
  return { seed, playerDeck: STARTER_DECK, rival: MAX, rivalDeck: MAX_DECK };
}

/**
 * Debug aid: `?seed=123&deck=starter&vs=max&rival=max` starts that exact
 * match straight away. Returns null when there is no seed in the URL.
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
    playerDeck: findDeck(params.get('deck'), STARTER_DECK),
    rival,
    rivalDeck: findDeck(params.get('vs'), rival.deck),
  };
}
