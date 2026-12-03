import type { CardId } from '../engine';

export interface DeckDefinition {
  id: string;
  name: string;
  description: string;
  cards: readonly CardId[];
}

function copies(count: number, cardId: CardId): CardId[] {
  return Array.from({ length: count }, () => cardId);
}

/** GDD §5: the player's starter deck. */
export const STARTER_DECK: DeckDefinition = {
  id: 'starter',
  name: 'Starter',
  description: 'A bit of everything: jabs, guards and a touch of poison.',
  cards: [
    ...copies(3, 'quick_jab'),
    ...copies(3, 'guard_up'),
    ...copies(3, 'venom_needle'),
    ...copies(2, 'heavy_swing'),
    ...copies(2, 'deep_breath'),
    ...copies(2, 'counterpoint'),
  ],
};

/** Max (GDD §6, beginner): direct aggression and affordable attacks. */
export const MAX_DECK: DeckDefinition = {
  id: 'max',
  name: 'Max',
  description: 'Cheap attacks, all the time.',
  cards: [
    ...copies(3, 'quick_jab'),
    ...copies(3, 'heavy_swing'),
    ...copies(3, 'counterpoint'),
    ...copies(3, 'venom_needle'),
    ...copies(2, 'guard_up'),
    ...copies(1, 'field_remedy'),
  ],
};

/** Development deck: stack poison, then cash it in with Catalytic Burst. */
export const POISON_DECK: DeckDefinition = {
  id: 'dev_poison',
  name: 'Poison (dev)',
  description: 'Stack poison, then cash it in with Catalytic Burst.',
  cards: [
    ...copies(3, 'venom_needle'),
    ...copies(3, 'bitter_brew'),
    ...copies(3, 'catalytic_burst'),
    ...copies(2, 'guard_up'),
    ...copies(2, 'deep_breath'),
    ...copies(2, 'quick_jab'),
  ],
};

/** Development deck: build shield, then swing it with Ramplate. */
export const FORTRESS_DECK: DeckDefinition = {
  id: 'dev_fortress',
  name: 'Fortress (dev)',
  description: 'Build shield, then swing it with Ramplate and heavy hits.',
  cards: [
    ...copies(3, 'stonewall'),
    ...copies(3, 'reinforce'),
    ...copies(3, 'ramplate'),
    ...copies(3, 'guard_up'),
    ...copies(2, 'heavy_swing'),
    ...copies(1, 'quick_jab'),
  ],
};

/** Decks that can be picked before a match during Phase 1. */
export const DECKS: readonly DeckDefinition[] = [STARTER_DECK, MAX_DECK, POISON_DECK, FORTRESS_DECK];
