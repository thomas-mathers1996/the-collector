// Brief 006: the Combo Playground's sandbox cards. Practice-only definitions, independent of the real
// card pool (src/content is not changed). Costs and numbers are the brief's experiment defaults.
// Imported basics keep their ordinary printed effects and costs.

/** A number, or a value read when the effect resolves. */
export type Amount =
  number | { stat: 'shield' | 'poison' | 'hand'; of: 'self' | 'foe'; times?: number; cap?: number };

/** A printed effect. `times` repeats it as separate events (each hit or gain on its own). */
export type Op =
  | { op: 'hit'; amount: Amount; times?: number }
  | { op: 'shield'; amount: Amount; times?: number }
  | { op: 'poison'; amount: Amount; times?: number }
  | { op: 'heal'; amount: number }
  | { op: 'cleanse'; amount: number }
  | { op: 'draw'; amount: number }
  | { op: 'energy'; amount: number }
  | { op: 'lose_hp'; amount: number }
  | { op: 'break_shield' }
  /** Shield Bash: spend all your shield, then one printed hit of that much. */
  | { op: 'spend_shield_hit' }
  /** Venom Rush: remove the opponent's poison (after the hit). */
  | { op: 'remove_foe_poison' }
  | { op: 'echo' }
  | { op: 'overcharge' }
  | { op: 'mirror' }
  /** Rummage: discard the chosen card. */
  | { op: 'discard_chosen' };

/** What a Power reacts to. Every event belongs to one side ("you"). */
export type TriggerOn =
  | 'shield_gain'
  | 'poison_applied'
  | 'healed'
  | 'hp_cost'
  | 'deliberate_discard'
  | 'paid_to_zero'
  | 'after_play'
  | 'unblocked_hit';

export interface TriggerInfo {
  /** The amount gained, applied, healed, lost or dealt. */
  amount: number;
  /** after_play: plays this turn; unblocked_hit: unblocked hits this turn. */
  count: number;
  /** after_play: the played card's kind. */
  kind?: Kind;
}
export interface Trigger {
  on: TriggerOn;
  ops: (x: TriggerInfo) => Op[];
}
export type Kind = 'attack' | 'skill' | 'power';
export type Theme = 'shield' | 'hits' | 'poison' | 'life' | 'cards' | 'basic';

export interface ComboCard {
  id: string;
  name: string;
  cost: number;
  kind: Kind;
  theme: Theme;
  text: string;
  /** Existing art and frame reused for the card face. */
  art: string;
  group: 'neutral' | 'poison' | 'fortress' | 'spellcasting';
  ops: Op[];
  triggers?: Trigger[];
  /** Additive bonus to each printed Attack hit (Aftershock). */
  hitBonus?: number;
  /** Multiplier on each shield gain (Fortress). */
  shieldTimes?: number;
  /** Share of shield kept at the start of your turn (Iron Memory, rival only). */
  keepShield?: number;
  /** Needs a target in hand (Rummage). */
  target?: boolean;
  /** Only in rival decks, not in the sandbox collection. */
  rivalOnly?: boolean;
}

const c = (card: ComboCard) => card;

export const SANDBOX: readonly ComboCard[] = [
  c({
    id: 'living_armour',
    name: 'Living Armour',
    cost: 1,
    kind: 'power',
    theme: 'shield',
    group: 'fortress',
    art: 'iron_memory',
    text: 'Whenever you gain shield, deal half the gain as damage (rounded down).',
    ops: [],
    triggers: [
      {
        on: 'shield_gain',
        ops: (x) => (x.amount >= 2 ? [{ op: 'hit', amount: Math.floor(x.amount / 2) }] : []),
      },
    ],
  }),
  c({
    id: 'fortress',
    name: 'Fortress',
    cost: 2,
    kind: 'power',
    theme: 'shield',
    group: 'fortress',
    art: 'stonewall',
    text: 'Double each shield gain.',
    ops: [],
    shieldTimes: 2,
  }),
  c({
    id: 'rapid_guard',
    name: 'Rapid Guard',
    cost: 1,
    kind: 'skill',
    theme: 'shield',
    group: 'fortress',
    art: 'guard_up',
    text: 'Gain 3 shield four times.',
    ops: [{ op: 'shield', amount: 3, times: 4 }],
  }),
  c({
    id: 'shield_bash',
    name: 'Shield Bash',
    cost: 1,
    kind: 'attack',
    theme: 'shield',
    group: 'fortress',
    art: 'ramplate',
    text: 'Spend all your shield. Deal that much damage.',
    ops: [{ op: 'spend_shield_hit' }],
  }),
  c({
    id: 'flurry',
    name: 'Flurry',
    cost: 1,
    kind: 'attack',
    theme: 'hits',
    group: 'neutral',
    art: 'quick_jab',
    text: 'Deal 2 damage five times.',
    ops: [{ op: 'hit', amount: 2, times: 5 }],
  }),
  c({
    id: 'aftershock',
    name: 'Aftershock',
    cost: 1,
    kind: 'power',
    theme: 'hits',
    group: 'neutral',
    art: 'shatter',
    text: 'Each hit printed on your Attacks deals 1 extra damage.',
    ops: [],
    hitBonus: 1,
  }),
  c({
    id: 'overcharge',
    name: 'Overcharge',
    cost: 1,
    kind: 'skill',
    theme: 'hits',
    group: 'spellcasting',
    art: 'spark',
    text: 'Double the damage of your next Attack this turn, every hit.',
    ops: [{ op: 'overcharge' }],
  }),
  c({
    id: 'blood_battery',
    name: 'Blood Battery',
    cost: 2,
    kind: 'power',
    theme: 'hits',
    group: 'spellcasting',
    art: 'resonance',
    text: 'Gain 1 energy after every 5th unblocked hit you deal each turn.',
    ops: [],
    triggers: [{ on: 'unblocked_hit', ops: (x) => (x.count % 5 === 0 ? [{ op: 'energy', amount: 1 }] : []) }],
  }),
  c({
    id: 'second_wind',
    name: 'Second Wind',
    cost: 1,
    kind: 'power',
    theme: 'cards',
    group: 'spellcasting',
    art: 'deep_breath',
    text: 'Draw 1 card after every 3rd card you play each turn.',
    ops: [],
    triggers: [{ on: 'after_play', ops: (x) => (x.count % 3 === 0 ? [{ op: 'draw', amount: 1 }] : []) }],
  }),
  c({
    id: 'brainwave',
    name: 'Brainwave',
    cost: 1,
    kind: 'skill',
    theme: 'cards',
    group: 'spellcasting',
    art: 'arcane_note',
    text: 'Draw 3 cards.',
    ops: [{ op: 'draw', amount: 3 }],
  }),
  c({
    id: 'hoarder',
    name: 'Hoarder',
    cost: 1,
    kind: 'attack',
    theme: 'cards',
    group: 'neutral',
    art: 'counterpoint',
    text: 'Deal 2 damage for each other card in your hand.',
    ops: [{ op: 'hit', amount: { stat: 'hand', of: 'self', times: 2 } }],
  }),
  c({
    id: 'unstable_reactor',
    name: 'Unstable Reactor',
    cost: 1,
    kind: 'power',
    theme: 'cards',
    group: 'spellcasting',
    art: 'flicker',
    text: 'When paying for a card takes your energy to 0, deal 5 damage.',
    ops: [],
    triggers: [{ on: 'paid_to_zero', ops: () => [{ op: 'hit', amount: 5 }] }],
  }),
  c({
    id: 'chain_reaction',
    name: 'Chain Reaction',
    cost: 1,
    kind: 'power',
    theme: 'poison',
    group: 'poison',
    art: 'spore_engine',
    text: 'Whenever you apply poison, deal that much damage.',
    ops: [],
    triggers: [{ on: 'poison_applied', ops: (x) => (x.amount > 0 ? [{ op: 'hit', amount: x.amount }] : []) }],
  }),
  c({
    id: 'needle_rain',
    name: 'Needle Rain',
    cost: 1,
    kind: 'attack',
    theme: 'poison',
    group: 'poison',
    art: 'venom_needle',
    text: 'Apply 1 poison three times.',
    ops: [{ op: 'poison', amount: 1, times: 3 }],
  }),
  c({
    id: 'toxic_bloom',
    name: 'Toxic Bloom',
    cost: 2,
    kind: 'skill',
    theme: 'poison',
    group: 'poison',
    art: 'cultivate',
    text: "Double the opponent's poison.",
    ops: [{ op: 'poison', amount: { stat: 'poison', of: 'foe' } }],
  }),
  c({
    id: 'venom_rush',
    name: 'Venom Rush',
    cost: 1,
    kind: 'attack',
    theme: 'poison',
    group: 'poison',
    art: 'catalytic_burst',
    text: "Deal damage equal to the opponent's poison, then remove it.",
    ops: [{ op: 'hit', amount: { stat: 'poison', of: 'foe' } }, { op: 'remove_foe_poison' }],
  }),
  c({
    id: 'echo',
    name: 'Echo',
    cost: 1,
    kind: 'skill',
    theme: 'hits',
    group: 'spellcasting',
    art: 'echo_pulse',
    text: 'Your next Attack this turn happens again, free.',
    ops: [{ op: 'echo' }],
  }),
  c({
    id: 'mirror_ink',
    name: 'Mirror Ink',
    cost: 1,
    kind: 'skill',
    theme: 'cards',
    group: 'spellcasting',
    art: 'arcane_note',
    text: 'Add a temporary copy of the last Attack you played this turn to your hand.',
    ops: [{ op: 'mirror' }],
  }),
  c({
    id: 'recycling',
    name: 'Recycling',
    cost: 1,
    kind: 'power',
    theme: 'cards',
    group: 'fortress',
    art: 'noxious_guard',
    text: 'Gain 1 shield for each card you choose to discard.',
    ops: [],
    triggers: [{ on: 'deliberate_discard', ops: () => [{ op: 'shield', amount: 1 }] }],
  }),
  c({
    id: 'rummage',
    name: 'Rummage',
    cost: 0,
    kind: 'skill',
    theme: 'cards',
    group: 'neutral',
    art: 'deep_breath',
    text: 'Discard another card from your hand, then draw 2.',
    ops: [{ op: 'discard_chosen' }, { op: 'draw', amount: 2 }],
    target: true,
  }),
  c({
    id: 'desperate_bargain',
    name: 'Desperate Bargain',
    cost: 0,
    kind: 'skill',
    theme: 'life',
    group: 'poison',
    art: 'catalytic_burst',
    text: 'Lose 3 health. Gain 1 energy.',
    ops: [
      { op: 'lose_hp', amount: 3 },
      { op: 'energy', amount: 1 },
    ],
  }),
  c({
    id: 'second_chance',
    name: 'Second Chance',
    cost: 1,
    kind: 'skill',
    theme: 'life',
    group: 'neutral',
    art: 'antidote',
    text: 'Restore 5 health. Draw 1 card.',
    ops: [
      { op: 'heal', amount: 5 },
      { op: 'draw', amount: 1 },
    ],
  }),
  c({
    id: 'red_ink',
    name: 'Red Ink',
    cost: 1,
    kind: 'power',
    theme: 'life',
    group: 'poison',
    art: 'bitter_brew',
    text: 'Whenever a card costs you health, gain 4 shield.',
    ops: [],
    triggers: [{ on: 'hp_cost', ops: () => [{ op: 'shield', amount: 4 }] }],
  }),
  c({
    id: 'renewed_strength',
    name: 'Renewed Strength',
    cost: 1,
    kind: 'power',
    theme: 'life',
    group: 'neutral',
    art: 'grow',
    text: 'Whenever you actually recover health, deal that much damage.',
    ops: [],
    triggers: [{ on: 'healed', ops: (x) => (x.amount > 0 ? [{ op: 'hit', amount: x.amount }] : []) }],
  }),
];

/** Familiar basics with their ordinary printed effects and costs. */
export const BASICS: readonly ComboCard[] = [
  basic('quick_jab', 'Quick Jab', 1, 'attack', 'neutral', 'Deal 4 damage.', [{ op: 'hit', amount: 4 }]),
  basic('guard_up', 'Guard Up', 1, 'skill', 'neutral', 'Gain 4 shield.', [{ op: 'shield', amount: 4 }]),
  basic('heavy_swing', 'Heavy Swing', 2, 'attack', 'neutral', 'Deal 8 damage.', [{ op: 'hit', amount: 8 }]),
  basic('deep_breath', 'Deep Breath', 1, 'skill', 'neutral', 'Draw 2 cards.', [{ op: 'draw', amount: 2 }]),
  basic('venom_needle', 'Venom Needle', 1, 'attack', 'poison', 'Deal 1 damage. Apply 2 poison.', [
    { op: 'hit', amount: 1 },
    { op: 'poison', amount: 2 },
  ]),
  basic('bitter_brew', 'Bitter Brew', 1, 'skill', 'poison', 'Apply 3 poison.', [{ op: 'poison', amount: 3 }]),
  basic('ramplate', 'Ramplate', 1, 'attack', 'fortress', 'Deal damage equal to your shield (at most 11).', [
    { op: 'hit', amount: { stat: 'shield', of: 'self', cap: 11 } },
  ]),
  basic('haymaker', 'Haymaker', 4, 'attack', 'neutral', 'Deal 18 damage.', [{ op: 'hit', amount: 18 }]),
];

/** The rest of the rivals' ordinary cards (Fortress and Venom decks), with their usual effects. */
export const RIVAL_CARDS: readonly ComboCard[] = [
  rival('stonewall', 'Stonewall', 1, 'skill', 'fortress', 'Gain 5 shield.', [{ op: 'shield', amount: 5 }]),
  rival('shield_tap', 'Shield Tap', 1, 'attack', 'fortress', 'Deal 3 damage. Gain 1 shield.', [
    { op: 'hit', amount: 3 },
    { op: 'shield', amount: 1 },
  ]),
  {
    ...rival(
      'iron_memory',
      'Iron Memory',
      2,
      'power',
      'fortress',
      'At the start of your turn, keep half your shield.',
      [],
    ),
    keepShield: 0.5,
  },
  rival('antidote', 'Antidote', 1, 'skill', 'neutral', 'Remove up to 3 of your poison. Restore 2 health.', [
    { op: 'cleanse', amount: 3 },
    { op: 'heal', amount: 2 },
  ]),
  rival('counterpoint', 'Counterpoint', 1, 'attack', 'neutral', 'Deal 2 damage. Gain 2 shield.', [
    { op: 'hit', amount: 2 },
    { op: 'shield', amount: 2 },
  ]),
  rival('shatter', 'Shatter', 1, 'attack', 'neutral', "Remove the opponent's shield. Deal 2 damage.", [
    { op: 'break_shield' },
    { op: 'hit', amount: 2 },
  ]),
  {
    ...rival(
      'spore_engine',
      'Spore Engine',
      2,
      'power',
      'poison',
      'After each Attack you play, apply 1 poison.',
      [],
    ),
    triggers: [{ on: 'after_play', ops: (x) => (x.kind === 'attack' ? [{ op: 'poison', amount: 1 }] : []) }],
  },
  rival(
    'cultivate',
    'Cultivate',
    1,
    'skill',
    'poison',
    "Increase the opponent's poison by 50%, rounded down.",
    [{ op: 'poison', amount: { stat: 'poison', of: 'foe', times: 0.5 } }],
  ),
  rival(
    'catalytic_burst',
    'Catalytic Burst',
    3,
    'attack',
    'poison',
    "Deal damage equal to the opponent's poison.",
    [{ op: 'hit', amount: { stat: 'poison', of: 'foe' } }],
  ),
  rival('noxious_guard', 'Noxious Guard', 1, 'skill', 'poison', 'Gain 3 shield. Apply 1 poison.', [
    { op: 'shield', amount: 3 },
    { op: 'poison', amount: 1 },
  ]),
  rival('arcane_note', 'Arcane Note', 1, 'skill', 'spellcasting', 'Draw 1 card. Deal 1 damage.', [
    { op: 'draw', amount: 1 },
    { op: 'hit', amount: 1 },
  ]),
];

function basic(
  id: string,
  name: string,
  cost: number,
  kind: Kind,
  group: ComboCard['group'],
  text: string,
  ops: Op[],
): ComboCard {
  return { id, name, cost, kind, theme: 'basic', group, art: id, text, ops };
}
function rival(
  id: string,
  name: string,
  cost: number,
  kind: Kind,
  group: ComboCard['group'],
  text: string,
  ops: Op[],
): ComboCard {
  return { ...basic(id, name, cost, kind, group, text, ops), rivalOnly: true };
}

const registry = new Map<string, ComboCard>([...SANDBOX, ...BASICS, ...RIVAL_CARDS].map((x) => [x.id, x]));
export function card(id: string): ComboCard {
  const found = registry.get(id);
  if (!found) throw new Error(`Unknown combo card "${id}".`);
  return found;
}
/** Tests only: add a card (e.g. an artificial loop) and get a function that removes it. */
export function defineTestCard(def: ComboCard): () => void {
  registry.set(def.id, def);
  return () => registry.delete(def.id);
}

/** The sandbox collection, in browse order: the 24 new cards, then the basics. */
export const COLLECTION: readonly string[] = [...SANDBOX, ...BASICS].map((x) => x.id);
export const THEMES: readonly { theme: Theme | 'all'; label: string }[] = [
  { theme: 'all', label: 'All' },
  { theme: 'shield', label: 'Shield' },
  { theme: 'hits', label: 'Hits' },
  { theme: 'poison', label: 'Poison' },
  { theme: 'life', label: 'Health' },
  { theme: 'cards', label: 'Cards' },
  { theme: 'basic', label: 'Basics' },
];

const n = (k: number, id: string) => Array.from({ length: k }, () => id);
/** Three editable starters of 15 cards; together they hold all 24 new cards. */
export const STARTERS: Readonly<Record<string, readonly string[]>> = {
  Bulwark: [
    'living_armour',
    'fortress',
    'recycling',
    ...n(2, 'rapid_guard'),
    ...n(2, 'shield_bash'),
    ...n(2, 'rummage'),
    ...n(2, 'guard_up'),
    ...n(2, 'quick_jab'),
    'heavy_swing',
    'deep_breath',
  ],
  Barrage: [
    'aftershock',
    'blood_battery',
    'second_wind',
    ...n(2, 'overcharge'),
    ...n(2, 'echo'),
    ...n(3, 'flurry'),
    'mirror_ink',
    'brainwave',
    'hoarder',
    ...n(2, 'quick_jab'),
  ],
  'Blood & Venom': [
    'chain_reaction',
    'red_ink',
    'renewed_strength',
    'unstable_reactor',
    ...n(2, 'needle_rain'),
    'toxic_bloom',
    ...n(2, 'venom_rush'),
    ...n(2, 'venom_needle'),
    ...n(2, 'desperate_bargain'),
    'second_chance',
    'bitter_brew',
  ],
};

/** The rivals: two existing practice decks on ordinary rules. */
export const RIVALS: Readonly<Record<string, { portrait: string; cards: readonly string[] }>> = {
  Fortress: {
    portrait: 'oliver',
    cards: [
      'stonewall',
      'guard_up',
      'shield_tap',
      'ramplate',
      'iron_memory',
      'stonewall',
      'heavy_swing',
      'quick_jab',
      'antidote',
      'counterpoint',
      'haymaker',
      'shatter',
    ],
  },
  Venom: {
    portrait: 'violet',
    cards: [
      'spore_engine',
      'bitter_brew',
      'bitter_brew',
      'cultivate',
      'venom_needle',
      'catalytic_burst',
      'noxious_guard',
      'quick_jab',
      'counterpoint',
      'arcane_note',
      'shatter',
      'deep_breath',
    ],
  },
};
