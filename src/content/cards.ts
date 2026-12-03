import type { CardDefinition, CardId } from '../engine';

/**
 * The Phase 1 card slice (GDD §5, first-pass values to tune). Ids are stable:
 * never rename one once saves exist. The art key is the id until real art
 * arrives.
 */
export const CARDS: readonly CardDefinition[] = [
  // Neutral
  {
    id: 'quick_jab',
    name: 'Quick Jab',
    cost: 1,
    type: 'attack',
    group: 'neutral',
    rarity: 'common',
    artKey: 'quick_jab',
    text: 'Deal 5 damage.',
    effects: [{ op: 'damage', amount: 5 }],
  },
  {
    id: 'heavy_swing',
    name: 'Heavy Swing',
    cost: 2,
    type: 'attack',
    group: 'neutral',
    rarity: 'common',
    artKey: 'heavy_swing',
    text: 'Deal 11 damage.',
    effects: [{ op: 'damage', amount: 11 }],
  },
  {
    id: 'guard_up',
    name: 'Guard Up',
    cost: 1,
    type: 'skill',
    group: 'neutral',
    rarity: 'common',
    artKey: 'guard_up',
    text: 'Gain 6 shield.',
    effects: [{ op: 'shield', amount: 6 }],
  },
  {
    id: 'deep_breath',
    name: 'Deep Breath',
    cost: 1,
    type: 'skill',
    group: 'neutral',
    rarity: 'common',
    artKey: 'deep_breath',
    text: 'Draw 2 cards.',
    effects: [{ op: 'draw', amount: 2 }],
  },
  {
    id: 'field_remedy',
    name: 'Field Remedy',
    cost: 1,
    type: 'skill',
    group: 'neutral',
    rarity: 'uncommon',
    artKey: 'field_remedy',
    text: 'Restore 4 health.',
    effects: [{ op: 'heal', amount: 4 }],
  },
  {
    id: 'counterpoint',
    name: 'Counterpoint',
    cost: 1,
    type: 'attack',
    group: 'neutral',
    rarity: 'uncommon',
    artKey: 'counterpoint',
    text: 'Deal 3 damage. Gain 3 shield.',
    effects: [
      { op: 'damage', amount: 3 },
      { op: 'shield', amount: 3 },
    ],
  },

  // Poison
  {
    id: 'venom_needle',
    name: 'Venom Needle',
    cost: 1,
    type: 'attack',
    group: 'poison',
    rarity: 'common',
    artKey: 'venom_needle',
    text: 'Deal 2 damage. Apply 3 poison.',
    effects: [
      { op: 'damage', amount: 2 },
      { op: 'poison', amount: 3 },
    ],
  },
  {
    id: 'bitter_brew',
    name: 'Bitter Brew',
    cost: 1,
    type: 'skill',
    group: 'poison',
    rarity: 'common',
    artKey: 'bitter_brew',
    text: 'Apply 4 poison.',
    effects: [{ op: 'poison', amount: 4 }],
  },
  {
    id: 'catalytic_burst',
    name: 'Catalytic Burst',
    cost: 2,
    type: 'attack',
    group: 'poison',
    rarity: 'uncommon',
    artKey: 'catalytic_burst',
    text: "Deal damage equal to the opponent's poison.",
    effects: [{ op: 'damage', amount: { stat: 'poison', of: 'opponent' } }],
  },

  // Fortress
  {
    id: 'stonewall',
    name: 'Stonewall',
    cost: 1,
    type: 'skill',
    group: 'fortress',
    rarity: 'common',
    artKey: 'stonewall',
    text: 'Gain 7 shield.',
    effects: [{ op: 'shield', amount: 7 }],
  },
  {
    id: 'reinforce',
    name: 'Reinforce',
    cost: 1,
    type: 'skill',
    group: 'fortress',
    rarity: 'common',
    artKey: 'reinforce',
    text: 'Gain 3 shield, plus 3 more if you already have shield.',
    // The bonus is checked first, so the card's own 3 shield cannot trigger it.
    effects: [
      { op: 'conditional', if: { stat: 'shield', of: 'self', atLeast: 1 }, then: [{ op: 'shield', amount: 3 }] },
      { op: 'shield', amount: 3 },
    ],
  },
  {
    id: 'ramplate',
    name: 'Ramplate',
    cost: 1,
    type: 'attack',
    group: 'fortress',
    rarity: 'uncommon',
    artKey: 'ramplate',
    text: 'Deal damage equal to your shield (at most 15).',
    effects: [{ op: 'damage', amount: { stat: 'shield', of: 'self', cap: 15 } }],
  },
];

export const CARD_BY_ID: ReadonlyMap<CardId, CardDefinition> = new Map(CARDS.map((card) => [card.id, card]));

export function getCard(id: CardId): CardDefinition {
  const card = CARD_BY_ID.get(id);
  if (card === undefined) throw new Error(`Unknown card "${id}".`);
  return card;
}
