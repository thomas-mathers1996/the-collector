import type { CardGroup, CardType, Rarity } from '../../engine';
import type { Difficulty } from '../../content/rivals';
import { COLORS } from '../layout';

/** Display names for card data, shared by the card view, binder and deckbuilder. */
export const TYPE_LABEL: Record<CardType, string> = { attack: 'Attack', skill: 'Skill', power: 'Power' };
export const GROUP_LABEL: Record<CardGroup, string> = { neutral: 'Neutral', poison: 'Poison', fortress: 'Fortress', spellcasting: 'Spellcasting' };
/** The group on a card's face, where "Attack · Spellcasting" is too wide for the type line at any crisp size. */
export const CARD_GROUP_LABEL: Record<CardGroup, string> = { ...GROUP_LABEL, spellcasting: 'Spell' };
export const RARITY_LABEL: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare' };
export const RARITY_COLOR: Record<Rarity, string> = { common: COLORS.mutedText, uncommon: COLORS.shield, rare: COLORS.gold };
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', champion: 'Champion' };
export const CARD_GROUPS: readonly CardGroup[] = ['neutral', 'poison', 'fortress', 'spellcasting'];
