import Phaser from 'phaser';
import { FONT_FAMILY } from '../layout';

/**
 * Adds a text object that stays readable at any window size. The game uses
 * `pixelArt: true` (nearest-neighbour scaling), which keeps sprites crisp but
 * drops thin strokes from text when the canvas is shown smaller than
 * 1280×720. Text is therefore rendered at double resolution and filtered
 * smoothly, while pixel art stays sharp.
 */
export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): Phaser.GameObjects.Text {
  const label = scene.add.text(x, y, text, { fontFamily: FONT_FAMILY, resolution: 2, ...style });
  label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return label;
}
