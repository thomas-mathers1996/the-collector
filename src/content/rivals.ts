import type { CardId } from '../engine';
import { MAX_DECK, type DeckDefinition } from './decks';

/**
 * How an AI values the position at the end of its turn. Scores are in
 * "points"; a point of opponent health is the usual yardstick.
 */
export interface AiWeights {
  /** Per point of damage dealt to the opponent's health. */
  opponentHealth: number;
  /** Per point of own health kept. */
  ownHealth: number;
  /** Extra per point of own health below `lowHealthThreshold` (survival instinct). */
  lowHealthWeight: number;
  lowHealthThreshold: number;
  /** Per point of shield carried into the opponent's turn, up to `shieldCap`. */
  shield: number;
  shieldCap: number;
  /** Per point of damage the opponent's poison will still deal. */
  opponentPoison: number;
  /** Per point of damage our own poison will still deal to us. */
  ownPoison: number;
  /**
   * Per Power of ours in play, at the start of a match. Powers pay off over
   * later turns, so this shrinks as the match nears its end (see `evaluate`).
   */
  power: number;
  /** Per-card overrides of `power`, for rivals who favour a particular Power. */
  powerValues?: Readonly<Record<CardId, number>>;
}

/** A rival's personality is data, not code (CLAUDE.md, "AI"). */
export interface AiProfile {
  id: string;
  weights: AiWeights;
  /** Most actions looked ahead within one turn. */
  searchDepth: number;
  /** How many shuffles of its own draw pile it averages over per decision. */
  samples: number;
  /** Random noise, up to this many points, added to each option's score. 0 plays its best every time. */
  randomness: number;
  /** Most positions searched per sample for one decision (a safety limit for long combo turns). */
  maxNodes: number;
}

export type Difficulty = 'beginner' | 'intermediate' | 'advanced' | 'champion';

export interface RivalDefinition {
  id: string;
  name: string;
  difficulty: Difficulty;
  intro: string;
  deck: DeckDefinition;
  ai: AiProfile;
}

/** GDD §6: Max, the beginner. Direct aggression, a little careless about defence. */
export const MAX_AI: AiProfile = {
  id: 'max',
  weights: {
    opponentHealth: 1.2,
    ownHealth: 0.8,
    lowHealthWeight: 0.5,
    lowHealthThreshold: 12,
    shield: 0.5,
    shieldCap: 10,
    opponentPoison: 0.7,
    ownPoison: 0.7,
    power: 5,
  },
  searchDepth: 6,
  samples: 2,
  randomness: 1.5,
  maxNodes: 20_000,
};

export const MAX: RivalDefinition = {
  id: 'max',
  name: 'Max',
  difficulty: 'beginner',
  intro: "Max plays fast and hits hard. Defence? That's for later.",
  deck: MAX_DECK,
  ai: MAX_AI,
};

export const RIVALS: readonly RivalDefinition[] = [MAX];
