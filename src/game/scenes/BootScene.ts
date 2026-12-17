import Phaser from 'phaser';
import { assertNever, type CardGroup } from '../../engine';
import { CARDS } from '../../content/cards';
import { RIVALS } from '../../content/rivals';
import { CARD_HEIGHT, CARD_LAYOUT, CARD_WIDTH, COLORS, DEFAULT_RIVAL_LOOK, GROUP_COLORS, PORTRAIT_MOODS, PORTRAIT_SIZE, RIVAL_LOOKS, type PortraitFeature, type PortraitMood } from '../layout';
import { setupFromUrl } from '../battle/matchSetup';
import { makeComputerTextures } from '../computer/computerArt';
import { makeRoomTextures } from '../room/roomArt';
import { loadPlayerSprite, makePlayerTextures } from '../room/playerSprite';
import { checkRoomSprites, loadRoomSprites } from '../room/roomSprites';
import { CARD_ART_HEIGHT, CARD_ART_WIDTH, makeCardArtTextures } from '../ui/cardArt';
import { makeFxTextures } from '../ui/fx';
import { makeRarityIconTextures } from '../ui/rarityIcons';
import { makeStatusIconTextures } from '../ui/statusIcons';
import { PLAYER_PORTRAIT, SCENE_KEYS, TEXTURE_KEYS } from './keys';

const GROUPS: readonly CardGroup[] = ['neutral', 'poison', 'fortress', 'spellcasting'];

/** A colour with each channel multiplied by `factor` (below 1 darkens). */
function shade(color: number, factor: number): number {
  const channel = (shift: number): number => Math.min(255, Math.round(((color >> shift) & 0xff) * factor)) << shift;
  return channel(16) | channel(8) | channel(0);
}

/**
 * Generates placeholder textures, then opens the title screen (or, with
 * `?seed=` in the URL, goes straight to that match). Real art will later be
 * loaded under the same texture keys.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.boot);
  }

  /** Real room sprites, where they exist, load first; the code-drawn art fills in the rest. */
  preload(): void {
    loadRoomSprites(this);
    loadPlayerSprite(this);
  }

  create(): void {
    for (const group of GROUPS) this.makeCardFrame(group);
    this.makeCardBack();
    makeCardArtTextures(this, CARDS);
    this.makePortrait(PLAYER_PORTRAIT, COLORS.player, null, 0);
    for (const rival of RIVALS) {
      const look = RIVAL_LOOKS[rival.id] ?? DEFAULT_RIVAL_LOOK;
      this.makePortrait(rival.id, look.face, look.feature, look.detail);
    }

    makeStatusIconTextures(this);
    makeRarityIconTextures(this);
    makeFxTextures(this);
    checkRoomSprites(this);
    makePlayerTextures(this);
    makeRoomTextures(this);
    makeComputerTextures(this);

    // The title screen comes first, then the bedroom (GDD §3).
    // `?seed=` URLs are a dev aid: in a release build the game always starts at the title.
    const fromUrl = import.meta.env.DEV ? setupFromUrl(window.location.search) : null;
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('cup')) this.scene.start(SCENE_KEYS.cup, {});
    else if (fromUrl === null) this.scene.start(SCENE_KEYS.title);
    else this.scene.start(SCENE_KEYS.battle, fromUrl);
  }

  private draw(key: string, width: number, height: number, paint: (g: Phaser.GameObjects.Graphics) => void): void {
    const g = this.add.graphics();
    paint(g);
    g.generateTexture(key, width, height);
    g.destroy();
  }

  private makeCardFrame(group: CardGroup): void {
    const colors = GROUP_COLORS[group];
    this.draw(TEXTURE_KEYS.cardFrame(group), CARD_WIDTH, CARD_HEIGHT, (g) => {
      g.fillStyle(COLORS.cardEdge);
      g.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
      g.fillStyle(colors.accent);
      g.fillRect(3, 3, CARD_WIDTH - 6, CARD_HEIGHT - 6);
      g.fillStyle(colors.face);
      g.fillRect(6, 6, CARD_WIDTH - 12, CARD_HEIGHT - 12);
      // Name banner (the cost circle overlaps its left end), with a lit top edge.
      const { banner, art, rules } = CARD_LAYOUT;
      g.fillStyle(COLORS.cardEdge);
      g.fillRect(banner.x - 1, banner.y - 1, banner.width + 2, banner.height + 2);
      g.fillStyle(colors.banner);
      g.fillRect(banner.x, banner.y, banner.width, banner.height);
      g.fillStyle(colors.accent);
      g.fillRect(banner.x, banner.y, banner.width, 2);
      // A dark line around the art window.
      g.fillStyle(COLORS.cardEdge);
      g.fillRect(art.x - 1, art.y - 1, CARD_ART_WIDTH + 2, CARD_ART_HEIGHT + 2);
      // Rules panel: dark, with the group's accent as a rim.
      g.fillStyle(colors.accent);
      g.fillRect(rules.x - 1, rules.y - 1, rules.width + 2, rules.height + 2);
      g.fillStyle(COLORS.cardEdge);
      g.fillRect(rules.x, rules.y, rules.width, rules.height);
    });
    // The ribbon is its own texture, laid over the card's art (which covers the frame).
    this.draw(TEXTURE_KEYS.typeRibbon(group), CARD_WIDTH, CARD_HEIGHT, (g) => {
      this.paintTypeRibbon(g, colors);
    });
  }

  /**
   * The type ribbon between the art and the rules panel (CARD_LAYOUT.tag): a banner
   * with a lit top and a shaded bottom row, over two darker folded tails with
   * a notch cut in their outer ends. Outlined one pixel wide, edge to edge.
   */
  private paintTypeRibbon(g: Phaser.GameObjects.Graphics, colors: (typeof GROUP_COLORS)[CardGroup]): void {
    const { tag } = CARD_LAYOUT;
    const left = (CARD_WIDTH - tag.width) / 2;
    const right = left + tag.width;
    const tailTop = tag.y + tag.tailDrop;
    const tailRows = tag.height - 2;
    const middle = (tailRows - 1) / 2;
    const NOTCH = 3;
    // One span per tail row: [y, from x, to x) for the left and the right tail, each tucked one pixel under the body.
    const spans: [number, number, number][] = [];
    for (let row = 0; row < tailRows; row++) {
      const notch = Math.max(0, NOTCH - Math.abs(row - middle));
      spans.push([tailTop + row, left - tag.tail + notch, left + 1]);
      spans.push([tailTop + row, right - 1, right + tag.tail - notch]);
    }
    g.fillStyle(COLORS.cardEdge);
    for (const [y, from, to] of spans) {
      g.fillRect(from - 1, y, to - from + 2, 1);
      g.fillRect(from, y - 1, to - from, 3);
    }
    g.fillStyle(shade(colors.banner, 0.6));
    for (const [y, from, to] of spans) g.fillRect(from, y, to - from, 1);
    g.fillStyle(COLORS.cardEdge);
    g.fillRect(left - 1, tag.y - 1, tag.width + 2, tag.height + 2);
    g.fillStyle(colors.banner);
    g.fillRect(left, tag.y, tag.width, tag.height);
    g.fillStyle(colors.accent);
    g.fillRect(left, tag.y, tag.width, 1);
    g.fillStyle(shade(colors.banner, 0.75));
    g.fillRect(left, tag.y + tag.height - 1, tag.width, 1);
  }

  private makeCardBack(): void {
    this.draw(TEXTURE_KEYS.cardBack, CARD_WIDTH, CARD_HEIGHT, (g) => {
      g.fillStyle(COLORS.cardEdge);
      g.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
      g.fillStyle(COLORS.panelEdge);
      g.fillRect(6, 6, CARD_WIDTH - 12, CARD_HEIGHT - 12);
      g.fillStyle(COLORS.panel);
      for (let y = 14; y < CARD_HEIGHT - 14; y += 16) {
        for (let x = 14 + ((y / 16) % 2) * 8; x < CARD_WIDTH - 14; x += 16) g.fillRect(x, y, 6, 6);
      }
    });
  }

  /**
   * A square face in each mood (PORTRAIT_MOODS): the player looks calm and
   * each rival smirks, with one distinguishing feature. Happy squints and
   * grins, hurt winces with an open mouth, worried has a wobbly mouth and a
   * drop of sweat.
   */
  private makePortrait(who: string, fill: number, feature: PortraitFeature | null, detail: number): void {
    for (const mood of PORTRAIT_MOODS) {
      this.draw(TEXTURE_KEYS.portrait(who, mood), PORTRAIT_SIZE, PORTRAIT_SIZE, (g) => {
        this.paintFace(g, fill, feature === null, mood);
        if (feature !== null) this.paintFeature(g, fill, feature, detail);
      });
    }
  }

  private paintFace(g: Phaser.GameObjects.Graphics, fill: number, isPlayer: boolean, mood: PortraitMood): void {
    const s = PORTRAIT_SIZE;
    g.fillStyle(COLORS.panelEdge);
    g.fillRect(0, 0, s, s);
    g.fillStyle(fill);
    g.fillRect(4, 4, s - 8, s - 8);
    g.fillStyle(COLORS.background);
    for (const eyeX of [22, 49]) {
      switch (mood) {
        case 'neutral':
        case 'worried':
          g.fillRect(eyeX, 28, 9, 9);
          break;
        case 'happy':
          // ^ ^
          g.fillRect(eyeX, 33, 3, 3);
          g.fillRect(eyeX + 3, 30, 3, 3);
          g.fillRect(eyeX + 6, 33, 3, 3);
          break;
        case 'hurt': {
          // > <, pointing in
          const inward = eyeX < s / 2 ? 1 : -1;
          const tip = eyeX + 3 + inward * 3;
          g.fillRect(tip - inward * 3, 27, 3, 3);
          g.fillRect(tip, 30, 3, 3);
          g.fillRect(tip - inward * 3, 33, 3, 3);
          break;
        }
        default:
          assertNever(mood, 'portrait mood');
      }
    }
    switch (mood) {
      case 'neutral':
        if (isPlayer) g.fillRect(28, 54, 24, 5);
        else {
          g.fillRect(26, 56, 28, 5);
          g.fillRect(24, 52, 4, 4);
          g.fillRect(52, 52, 4, 4);
        }
        break;
      case 'happy':
        g.fillRect(24, 50, 4, 4);
        g.fillRect(52, 50, 4, 4);
        g.fillRect(27, 53, 26, 8);
        g.fillStyle(0xff8f8f);
        g.fillRect(33, 57, 14, 4);
        break;
      case 'hurt':
        g.fillRect(33, 51, 14, 11);
        g.fillStyle(0xff8f8f);
        g.fillRect(36, 57, 8, 5);
        break;
      case 'worried':
        for (let i = 0; i < 6; i++) g.fillRect(25 + i * 5, i % 2 === 0 ? 56 : 53, 5, 4);
        // A drop of sweat on the cheek, clear of every rival's feature.
        g.fillStyle(0xaedfe4);
        g.fillRect(9, 40, 4, 4);
        g.fillRect(8, 44, 6, 6);
        g.fillStyle(0xfffdf4);
        g.fillRect(9, 45, 2, 2);
        break;
      default:
        assertNever(mood, 'portrait mood');
    }
  }

  private paintFeature(g: Phaser.GameObjects.Graphics, fill: number, feature: PortraitFeature, detail: number): void {
    const s = PORTRAIT_SIZE;
    g.fillStyle(detail);
    switch (feature) {
      case 'spikes':
        for (let x = 8; x < s - 8; x += 12) g.fillTriangle(x, 12, x + 6, 2, x + 12, 12);
        break;
      case 'glasses':
        g.fillRect(4, 4, s - 8, 10);
        g.lineStyle(3, detail);
        g.strokeRect(17, 23, 19, 19);
        g.strokeRect(44, 23, 19, 19);
        g.fillRect(36, 30, 8, 3);
        break;
      case 'moon':
        g.fillCircle(s - 18, 17, 9);
        g.fillStyle(fill);
        g.fillCircle(s - 14, 14, 8);
        break;
      case 'crown':
        g.fillRect(18, 10, 44, 6);
        g.fillTriangle(18, 10, 24, 1, 30, 10);
        g.fillTriangle(34, 10, 40, 1, 46, 10);
        g.fillTriangle(50, 10, 56, 1, 62, 10);
        break;
      default:
        assertNever(feature, 'portrait feature');
    }
  }
}
