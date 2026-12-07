import { ROOM } from '../world';
import type { CardGroup } from '../engine';

/** Logical resolution. The canvas is scaled to fit the window (CLAUDE.md, "Presentation"). */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/** Room pixels are drawn at ×3 (STYLE_GUIDE.md §4), centred between the room's status line and its prompt. */
export const ROOM_SCALE = 3;
export const ROOM_ORIGIN = { x: (GAME_WIDTH - ROOM.width * ROOM_SCALE) / 2, y: 72 } as const;

export const COLORS = {
  background: 0x1b1726,
  panel: 0x2d2640,
  panelEdge: 0x5b4d80,
  activeEdge: 0xf2c14e,
  player: 0x4f9d69,
  rival: 0xc0504d,
  cardEdge: 0x2a2238,
  cardText: '#2a2238',
  healthBar: 0xc0504d,
  healthBarBack: 0x4a2a35,
  button: 0x4a3f6b,
  buttonHover: 0x6a5a99,
  buttonDisabled: 0x3a3450,
  overlay: 0x0d0b14,
  text: '#f2ead3',
  mutedText: '#a89cc8',
  damage: '#ff6b6b',
  shield: '#7fb2ff',
  heal: '#7ddc8a',
  poison: '#b98cff',
  warning: '#ffb35c',
  gold: '#f2c14e',
} as const;

/** Card colours per group: the face, the art's background, the frame accent and the dark name banner. */
export const GROUP_COLORS: Record<CardGroup, { face: number; art: number; accent: number; banner: number }> = {
  neutral: { face: 0xe8dcc0, art: 0xb8a888, accent: 0x8a7a5a, banner: 0x5c4c34 },
  poison: { face: 0xcfe3b8, art: 0x7fa35a, accent: 0x4f6b35, banner: 0x354b24 },
  fortress: { face: 0xc8d4e3, art: 0x7a8fa8, accent: 0x4a5a70, banner: 0x33425a },
  spellcasting: { face: 0xdcc8e8, art: 0x9a7ab8, accent: 0x5e4680, banner: 0x45326a },
};

/**
 * Where things sit on a card (top-left origin), after the readability pass:
 * a name banner beside the cost, the art window, a type tag on the art's
 * lower edge and a dark rules panel with centred light text.
 */
export const CARD_LAYOUT = {
  banner: { x: 22, y: 7, width: 112, height: 20 },
  art: { x: 10, y: 31 },
  /**
   * The type ribbon, centred in the gap between the art and the rules panel
   * so it covers neither: a body `width` × `height` from `y`, and a darker
   * folded tail `tail` pixels long behind each end, `tailDrop` pixels lower,
   * with a notch cut in it.
   */
  tag: { width: 60, height: 13, y: 98, tail: 6, tailDrop: 3 },
  /** The rarity symbol's top-left corner, inside the art's lower right corner. */
  rarity: { x: 110, y: 75 },
  rules: { x: 8, y: 116, width: 124, height: 72 },
} as const;

/** Light text on a card's dark banner, tag and rules panel. */
export const CARD_LIGHT_TEXT = '#fff8e6';

/** The pixel font (see src/game/fonts). `addText` sets the family and a crisp size itself. */
export const FONT_FAMILY = 'PixelOperator, monospace';

export const CARD_WIDTH = 140;
export const CARD_HEIGHT = 196;
export const PORTRAIT_SIZE = 80;

/** A Power in play, shown as a chip in its owner's Powers row. Six fit (two copies of each of the three Powers). */
export const POWER_CHIP = { width: 118, height: 24, gap: 6 } as const;

/** Screen regions of the battle layout. */
export const BATTLE_LAYOUT = {
  rivalPanel: { x: 24, y: 12, width: 896, height: 100 },
  playerPanel: { x: 24, y: 336, width: 896, height: 100 },
  // Powers rows sit in the gap between each panel and the play zone.
  rivalPowers: { x: 128, y: 118 },
  playerPowers: { x: 128, y: 306 },
  playZone: { x: 472, y: 224 },
  hand: { left: 24, right: 920, top: 466, hoverLift: 22 },
  log: { x: 936, y: 12, width: 320, height: 540 },
  endTurn: { x: 936, y: 562, width: 320, height: 56 },
  info: { x: 936, y: 630 },
} as const;

/** Placeholder portrait looks, by rival id. Real portraits replace these later (looked up by the same key). */
export type PortraitFeature = 'spikes' | 'glasses' | 'moon' | 'crown';
export const RIVAL_LOOKS: Readonly<Record<string, { face: number; feature: PortraitFeature; detail: number }>> = {
  max: { face: 0xc0504d, feature: 'spikes', detail: 0x7a2e2c },
  oliver: { face: 0x5b8fb9, feature: 'glasses', detail: 0x2a2238 },
  luna: { face: 0x8c6bc8, feature: 'moon', detail: 0xf2ead3 },
  violet: { face: 0xb0487f, feature: 'crown', detail: 0xf2c14e },
};
/** Portrait expressions for duels (Phase 6): neutral, pleased, in pain, and worried at low health. */
export type PortraitMood = 'neutral' | 'happy' | 'hurt' | 'worried';
export const PORTRAIT_MOODS: readonly PortraitMood[] = ['neutral', 'happy', 'hurt', 'worried'];
export const DEFAULT_RIVAL_LOOK =RIVAL_LOOKS.max ?? { face: 0xc0504d, feature: 'spikes', detail: 0x7a2e2c };
