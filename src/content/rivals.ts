import type { CardId } from '../engine';
import { LUNA_DECK, MAX_DECK, OLIVER_DECK, VIOLET_DECK, type DeckDefinition } from './decks';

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
  /**
   * Per point of max energy above the starting amount (Grow), at the start of
   * a match; it shrinks as the match nears its end, like `power`. Too low and
   * the AI never plays Grow (2026-12-11 sims: 3 was far worse than 15).
   */
  ramp: number;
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
    ramp: 15,
  },
  searchDepth: 6,
  samples: 2,
  randomness: 1.5,
  maxNodes: 50_000,
};

export const MAX: RivalDefinition = {
  id: 'max',
  name: 'Max',
  difficulty: 'beginner',
  intro: "Max plays fast and hits hard. Defence? That's for later.",
  deck: MAX_DECK,
  ai: MAX_AI,
};

/** GDD §6: Oliver, intermediate. Patient: values shield and his own health, sets up Iron Memory. */
export const OLIVER_AI: AiProfile = {
  id: 'oliver',
  weights: {
    opponentHealth: 1.0,
    ownHealth: 1.0,
    lowHealthWeight: 0.8,
    lowHealthThreshold: 14,
    shield: 0.6,
    shieldCap: 15,
    opponentPoison: 0.8,
    ownPoison: 0.8,
    power: 10,
    ramp: 15,
  },
  searchDepth: 6,
  samples: 2,
  randomness: 1.0,
  maxNodes: 50_000,
};

export const OLIVER: RivalDefinition = {
  id: 'oliver',
  name: 'Oliver',
  difficulty: 'intermediate',
  intro: 'Oliver builds a wall, waits, then brings the wall down on you.',
  deck: OLIVER_DECK,
  ai: OLIVER_AI,
};

/** GDD §6: Luna, advanced. Plans long combo turns and values her Powers. */
export const LUNA_AI: AiProfile = {
  id: 'luna',
  weights: {
    opponentHealth: 1.1,
    ownHealth: 0.9,
    lowHealthWeight: 0.8,
    lowHealthThreshold: 12,
    shield: 0.5,
    shieldCap: 10,
    opponentPoison: 0.8,
    ownPoison: 0.8,
    power: 12,
    ramp: 15,
  },
  searchDepth: 8,
  samples: 3,
  randomness: 0.6,
  maxNodes: 50_000,
};

export const LUNA: RivalDefinition = {
  id: 'luna',
  name: 'Luna',
  difficulty: 'advanced',
  intro: 'Luna rarely plays one card when she could play six.',
  deck: LUNA_DECK,
  ai: LUNA_AI,
};

/** GDD §6: Violet, the champion. Balanced judgement, deep search, almost no mistakes. */
export const VIOLET_AI: AiProfile = {
  id: 'violet',
  weights: {
    opponentHealth: 1.0,
    ownHealth: 1.0,
    lowHealthWeight: 1.0,
    lowHealthThreshold: 15,
    shield: 0.7,
    shieldCap: 15,
    opponentPoison: 0.9,
    ownPoison: 0.9,
    power: 8,
    ramp: 15,
  },
  searchDepth: 8,
  samples: 4,
  randomness: 0.2,
  maxNodes: 50_000,
};

export const VIOLET: RivalDefinition = {
  id: 'violet',
  name: 'Violet',
  difficulty: 'champion',
  intro: 'The champion. Violet has seen every trick, and has a few of her own.',
  deck: VIOLET_DECK,
  ai: VIOLET_AI,
};

/** In GDD §6 order: each is unlocked by beating the one before (Phase 4). */
export const RIVALS: readonly RivalDefinition[] = [MAX, OLIVER, LUNA, VIOLET];
