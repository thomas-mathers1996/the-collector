import type { CardGroup } from '../../engine';
import type { PortraitMood } from '../layout';

export const SCENE_KEYS = {
  boot: 'boot',
  cup: 'cup',
  menu: 'menu',
  battle: 'battle',
  binder: 'binder',
  deckbuilder: 'deckbuilder',
  room: 'room',
  computer: 'computer',
  desk: 'desk',
  cabinet: 'cabinet',
  title: 'title',
  decorate: 'decorate',
} as const;

/**
 * Texture keys. Placeholders are generated at boot; real art will later be
 * loaded under the same keys (CLAUDE.md, "Presentation").
 */
export const TEXTURE_KEYS = {
  cardBack: 'card-back',
  cardFrame: (group: CardGroup) => `card-frame-${group}`,
  typeRibbon: (group: CardGroup) => `card-type-ribbon-${group}`,
  cardArt: (artKey: string) => `card-art-${artKey}`,
  /** A neutral portrait keeps its old key; the other moods add theirs. */
  portrait: (who: string, mood: PortraitMood = 'neutral') => (mood === 'neutral' ? `portrait-${who}` : `portrait-${who}-${mood}`),
  sparkle: 'fx-sparkle',
  roomArrow: 'room-arrow',
  roomBase: 'room-base',
  roomShell: 'room-shell',
  playerSheet: 'player-sheet',
  /** A piece's sprite; a piece turned away from `down` has its own texture (`<id>-<turn>.png`). */
  furniture: (id: string, turn: string = 'down') => (turn === 'down' ? `furniture-${id}` : `furniture-${id}-${turn}`),
  player: (facing: string, frame: number) => `player-${facing}-${String(frame)}`,
  shadow: 'shadow',
  desktopIcon: (app: string) => `desktop-icon-${app}`,
  booster: 'booster',
  statusIcon: (kind: string) => `status-icon-${kind}`,
  rarityIcon: (rarity: string) => `rarity-icon-${rarity}`,
} as const;

export const PLAYER_PORTRAIT = 'player';
