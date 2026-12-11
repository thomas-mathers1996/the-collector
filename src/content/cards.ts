import type { CardDefinition, CardId } from '../engine';

/**
 * The 24 cards (GDD §5). On 2026-12-11 Grow, Haymaker, Shatter and Antidote
 * replaced Field Remedy, Brace, Momentum and Reinforce (docs/RAMP_PROPOSAL.md);
 * `RETIRED_CARDS` maps the old ids for saves. First-pass values to tune. Ids are stable:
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
    text: 'Deal 4 damage.',
    effects: [{ op: 'damage', amount: 4 }],
  },
  {
    id: 'heavy_swing',
    name: 'Heavy Swing',
    cost: 2,
    type: 'attack',
    group: 'neutral',
    rarity: 'common',
    artKey: 'heavy_swing',
    text: 'Deal 8 damage.',
    effects: [{ op: 'damage', amount: 8 }],
  },
  {
    id: 'guard_up',
    name: 'Guard Up',
    cost: 1,
    type: 'skill',
    group: 'neutral',
    rarity: 'common',
    artKey: 'guard_up',
    text: 'Gain 4 shield.',
    effects: [{ op: 'shield', amount: 4 }],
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
    id: 'counterpoint',
    name: 'Counterpoint',
    cost: 1,
    type: 'attack',
    group: 'neutral',
    rarity: 'uncommon',
    artKey: 'counterpoint',
    text: 'Deal 2 damage. Gain 2 shield.',
    effects: [
      { op: 'damage', amount: 2 },
      { op: 'shield', amount: 2 },
    ],
  },
  {
    id: 'antidote',
    name: 'Antidote',
    cost: 1,
    type: 'skill',
    group: 'neutral',
    rarity: 'uncommon',
    artKey: 'antidote',
    text: 'Remove up to 3 of your poison. Restore 2 health.',
    effects: [
      { op: 'cleanse', amount: 3 },
      { op: 'heal', amount: 2 },
    ],
  },
  {
    id: 'grow',
    name: 'Grow',
    cost: 2,
    type: 'skill',
    group: 'neutral',
    rarity: 'common',
    artKey: 'grow',
    text: 'Gain 1 max energy from your next turn (up to 5).',
    // From the next turn on; RULES.maxEnergyCap is the 5.
    effects: [{ op: 'ramp', amount: 1 }],
  },
  {
    id: 'haymaker',
    name: 'Haymaker',
    cost: 4,
    type: 'attack',
    group: 'neutral',
    rarity: 'uncommon',
    artKey: 'haymaker',
    text: 'Deal 18 damage.',
    effects: [{ op: 'damage', amount: 18 }],
  },
  {
    id: 'shatter',
    name: 'Shatter',
    cost: 1,
    type: 'attack',
    group: 'neutral',
    rarity: 'common',
    artKey: 'shatter',
    text: "Remove the opponent's shield. Deal 2 damage.",
    effects: [{ op: 'break_shield' }, { op: 'damage', amount: 2 }],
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
    text: 'Deal 1 damage. Apply 2 poison.',
    effects: [
      { op: 'damage', amount: 1 },
      { op: 'poison', amount: 2 },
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
    text: 'Apply 3 poison.',
    effects: [{ op: 'poison', amount: 3 }],
  },
  {
    id: 'noxious_guard',
    name: 'Noxious Guard',
    cost: 1,
    type: 'skill',
    group: 'poison',
    rarity: 'common',
    artKey: 'noxious_guard',
    text: 'Gain 3 shield. Apply 1 poison.',
    effects: [
      { op: 'shield', amount: 3 },
      { op: 'poison', amount: 1 },
    ],
  },
  {
    id: 'cultivate',
    name: 'Cultivate',
    cost: 1,
    type: 'skill',
    group: 'poison',
    rarity: 'uncommon',
    artKey: 'cultivate',
    text: "Increase the opponent's poison by 50%, rounded down.",
    effects: [{ op: 'poison', amount: { stat: 'poison', of: 'opponent', times: 0.5 } }],
  },
  {
    id: 'catalytic_burst',
    name: 'Catalytic Burst',
    cost: 3,
    type: 'attack',
    group: 'poison',
    rarity: 'uncommon',
    artKey: 'catalytic_burst',
    text: "Deal damage equal to the opponent's poison.",
    effects: [{ op: 'damage', amount: { stat: 'poison', of: 'opponent' } }],
  },
  {
    id: 'spore_engine',
    name: 'Spore Engine',
    cost: 2,
    type: 'power',
    group: 'poison',
    rarity: 'rare',
    artKey: 'spore_engine',
    text: 'Power. After each Attack you play, apply 1 poison.',
    effects: [],
    triggers: [{ when: 'card_played', cardType: 'attack', effects: [{ op: 'poison', amount: 1 }] }],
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
    text: 'Gain 5 shield.',
    effects: [{ op: 'shield', amount: 5 }],
  },
  {
    id: 'shield_tap',
    name: 'Shield Tap',
    cost: 1,
    type: 'attack',
    group: 'fortress',
    rarity: 'common',
    artKey: 'shield_tap',
    text: 'Deal 3 damage. Gain 1 shield.',
    effects: [
      { op: 'damage', amount: 3 },
      { op: 'shield', amount: 1 },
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
    text: 'Deal damage equal to your shield (at most 11).',
    effects: [{ op: 'damage', amount: { stat: 'shield', of: 'self', cap: 11 } }],
  },
  {
    id: 'iron_memory',
    name: 'Iron Memory',
    cost: 2,
    type: 'power',
    group: 'fortress',
    rarity: 'rare',
    artKey: 'iron_memory',
    text: 'Power. At the start of your turn, keep half your shield (rounded down).',
    effects: [],
    passives: [{ kind: 'keep_shield', fraction: 0.5 }],
  },

  // Spellcasting
  {
    id: 'spark',
    name: 'Spark',
    cost: 0,
    type: 'attack',
    group: 'spellcasting',
    rarity: 'common',
    artKey: 'spark',
    text: 'Deal 1 damage.',
    effects: [{ op: 'damage', amount: 1 }],
  },
  {
    id: 'arcane_note',
    name: 'Arcane Note',
    cost: 1,
    type: 'skill',
    group: 'spellcasting',
    rarity: 'common',
    artKey: 'arcane_note',
    text: 'Draw 1 card. Deal 1 damage.',
    effects: [
      { op: 'draw', amount: 1 },
      { op: 'damage', amount: 1 },
    ],
  },
  {
    id: 'flicker',
    name: 'Flicker',
    cost: 1,
    type: 'attack',
    group: 'spellcasting',
    rarity: 'common',
    artKey: 'flicker',
    text: 'Deal 3 damage. If this is your third or later card this turn, gain 1 energy.',
    effects: [
      { op: 'damage', amount: 3 },
      // The play count already includes this card while it resolves.
      { op: 'conditional', if: { stat: 'cardsPlayedThisTurn', of: 'self', atLeast: 3 }, then: [{ op: 'energy', amount: 1 }] },
    ],
  },
  {
    id: 'echo_pulse',
    name: 'Echo Pulse',
    cost: 2,
    type: 'attack',
    group: 'spellcasting',
    rarity: 'uncommon',
    artKey: 'echo_pulse',
    text: 'Deal 2 damage for each other card you played this turn (at most 12).',
    // "Other" cards: the play count includes Echo Pulse itself, so subtract one.
    effects: [{ op: 'damage', amount: { stat: 'cardsPlayedThisTurn', of: 'self', plus: -1, times: 2, cap: 12 } }],
  },
  {
    id: 'resonance',
    name: 'Resonance',
    cost: 2,
    type: 'power',
    group: 'spellcasting',
    rarity: 'rare',
    artKey: 'resonance',
    text: 'Power. After every third card you play each turn, deal 2 damage.',
    effects: [],
    triggers: [{ when: 'card_played', everyNth: 3, effects: [{ op: 'damage', amount: 2 }] }],
  },
];

/**
 * Cards taken out of the game, and the card each saved copy becomes, so a
 * save never loses value (2026-12-11, docs/RAMP_PROPOSAL.md). Old ids are
 * never reused.
 */
export const RETIRED_CARDS: Readonly<Record<CardId, CardId>> = {
  field_remedy: 'antidote',
  brace: 'haymaker',
  momentum: 'grow',
  reinforce: 'shatter',
};

export const CARD_BY_ID: ReadonlyMap<CardId, CardDefinition> = new Map(CARDS.map((card) => [card.id, card]));

export function getCard(id: CardId): CardDefinition {
  const card = CARD_BY_ID.get(id);
  if (card === undefined) throw new Error(`Unknown card "${id}".`);
  return card;
}
