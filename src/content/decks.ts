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


/** Oliver (GDD §6, intermediate): shields, then turns them into damage. */
export const OLIVER_DECK: DeckDefinition = {
  id: 'oliver',
  name: 'Oliver',
  description: 'Stack shield, keep it with Iron Memory, then ram it home.',
  cards: [
    ...copies(3, 'stonewall'),
    ...copies(2, 'reinforce'),
    ...copies(3, 'ramplate'),
    ...copies(2, 'shield_tap'),
    ...copies(1, 'iron_memory'),
    ...copies(1, 'brace'),
    ...copies(1, 'counterpoint'),
    ...copies(2, 'heavy_swing'),
  ],
};

/** Luna (GDD §6, advanced): energy, draw and long combo turns. */
export const LUNA_DECK: DeckDefinition = {
  id: 'luna',
  name: 'Luna',
  description: 'Chain cheap spells into Echo Pulse, with Resonance humming along.',
  cards: [
    ...copies(3, 'spark'),
    ...copies(3, 'flicker'),
    ...copies(2, 'arcane_note'),
    ...copies(1, 'momentum'),
    ...copies(2, 'echo_pulse'),
    ...copies(1, 'resonance'),
    ...copies(2, 'quick_jab'),
    ...copies(1, 'deep_breath'),
  ],
};

/** Violet (GDD §6, champion): a tuned hybrid of the strongest pieces. */
export const VIOLET_DECK: DeckDefinition = {
  id: 'violet',
  name: 'Violet',
  description: 'A bit of every strategy, and the best of each.',
  cards: [
    ...copies(2, 'heavy_swing'),
    ...copies(2, 'quick_jab'),
    ...copies(2, 'venom_needle'),
    ...copies(2, 'stonewall'),
    ...copies(2, 'ramplate'),
    ...copies(2, 'flicker'),
    ...copies(2, 'spark'),
    ...copies(1, 'echo_pulse'),
  ],
};

/** Development deck: stack poison, grow it, then cash it in with Catalytic Burst. */
export const POISON_DECK: DeckDefinition = {
  id: 'dev_poison',
  name: 'Poison (dev)',
  description: 'Stack poison, grow it with Cultivate, then cash it in with Catalytic Burst.',
  cards: [
    ...copies(3, 'venom_needle'),
    ...copies(2, 'bitter_brew'),
    ...copies(2, 'noxious_guard'),
    ...copies(2, 'cultivate'),
    ...copies(3, 'catalytic_burst'),
    ...copies(1, 'spore_engine'),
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
    ...copies(2, 'reinforce'),
    ...copies(3, 'ramplate'),
    ...copies(3, 'shield_tap'),
    ...copies(1, 'iron_memory'),
    ...copies(1, 'brace'),
    ...copies(2, 'heavy_swing'),
  ],
};

/** Development deck: chain cheap spells for Echo Pulse, Flicker and Resonance. */
export const SPELLCASTING_DECK: DeckDefinition = {
  id: 'dev_spellcasting',
  name: 'Spellcasting (dev)',
  description: 'Chain cheap spells, then finish with Echo Pulse.',
  cards: [
    ...copies(3, 'spark'),
    ...copies(3, 'arcane_note'),
    ...copies(3, 'flicker'),
    ...copies(2, 'momentum'),
    ...copies(2, 'echo_pulse'),
    ...copies(1, 'resonance'),
    ...copies(1, 'quick_jab'),
  ],
};

/** Development deck: the starter with Grow, Haymaker and Shatter (docs/RAMP_PROPOSAL.md). */
export const RAMP_DECK: DeckDefinition = {
  id: 'dev_ramp',
  name: 'Ramp (dev)',
  description: 'The starter deck with Grow, Haymaker and Shatter.',
  cards: [
    ...copies(2, 'quick_jab'),
    ...copies(1, 'guard_up'),
    ...copies(2, 'venom_needle'),
    ...copies(2, 'heavy_swing'),
    ...copies(2, 'deep_breath'),
    ...copies(2, 'counterpoint'),
    ...copies(2, 'grow'),
    ...copies(1, 'haymaker'),
    ...copies(1, 'shatter'),
  ],
};

/** Decks that can be picked before a match (the dev menu, until the deckbuilder arrives). */
export const DECKS: readonly DeckDefinition[] = [
  STARTER_DECK,
  MAX_DECK,
  OLIVER_DECK,
  LUNA_DECK,
  VIOLET_DECK,
  POISON_DECK,
  FORTRESS_DECK,
  SPELLCASTING_DECK,
  RAMP_DECK,
];
