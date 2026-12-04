import Phaser from 'phaser';
import { BLOCK_FONT, BODY_FONT } from '../fonts/loadFonts';

/** A pixel font at one of its crisp sizes, with the height of its capitals in pixels. */
export interface PixelFace {
  family: string;
  size: number;
  caps: number;
}

const fallback = (family: string): string => `${family}, monospace`;

/**
 * Every size the game draws text at, smallest first (STYLE_GUIDE.md §6.6:
 * pixel fonts only at whole multiples of their design size). Pixel Operator
 * has a 16-pixel grid, Pixel Operator 8 an 8-pixel one.
 */
export const PIXEL_FACES: readonly PixelFace[] = [
  { family: fallback(BLOCK_FONT), size: 8, caps: 7 },
  { family: fallback(BODY_FONT), size: 16, caps: 9 },
  { family: fallback(BLOCK_FONT), size: 16, caps: 14 },
  { family: fallback(BODY_FONT), size: 32, caps: 18 },
  { family: fallback(BLOCK_FONT), size: 24, caps: 21 },
  { family: fallback(BLOCK_FONT), size: 32, caps: 28 },
  { family: fallback(BLOCK_FONT), size: 40, caps: 35 },
  { family: fallback(BLOCK_FONT), size: 48, caps: 42 },
];

/** Capital height of the old monospace placeholder at a given size, which the layouts were tuned for. */
const MONOSPACE_CAPS = 0.7;
const SMALL_LIMIT = 10;
const BODY_LIMIT = 16;

/**
 * The crisp face for a size written in the old placeholder font's pixels:
 * 10 and below is the small face, 11–16 body text, and anything larger the
 * face whose capitals are closest in height.
 */
export function pixelFaceIndex(requested: number): number {
  if (requested <= SMALL_LIMIT) return 0;
  if (requested <= BODY_LIMIT) return 1;
  const caps = requested * MONOSPACE_CAPS;
  let best = 2;
  for (let i = 3; i < PIXEL_FACES.length; i++) {
    const face = PIXEL_FACES[i];
    const current = PIXEL_FACES[best];
    if (face !== undefined && current !== undefined && Math.abs(face.caps - caps) < Math.abs(current.caps - caps)) best = i;
  }
  return best;
}

function faceAt(index: number): PixelFace {
  const face = PIXEL_FACES[Math.max(0, Math.min(PIXEL_FACES.length - 1, index))];
  if (face === undefined) throw new Error('No pixel faces');
  return face;
}

function requestedSize(size: string | number | undefined): number {
  return typeof size === 'number' ? size : Number.parseInt(size ?? String(BODY_LIMIT), 10);
}

/**
 * Adds a text object in the pixel font. The style's `fontSize` is read in the
 * old placeholder's pixels and snapped to the nearest crisp face, and any
 * `fontFamily` is replaced. Text is rendered at double resolution and
 * filtered smoothly, so scaled text (the 2× card previews) and text that
 * tweens move between pixels stay clean. A window smaller than 1280×720 is
 * handled for the whole canvas by `sharpScaling` (`src/game/canvasSmoothing.ts`).
 */
export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle,
): Phaser.GameObjects.Text {
  const face = faceAt(pixelFaceIndex(requestedSize(style.fontSize)));
  const label = scene.add.text(x, y, text, { resolution: 2, ...style, fontFamily: face.family, fontSize: `${String(face.size)}px` });
  label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return label;
}

function applyFace(label: Phaser.GameObjects.Text, face: PixelFace): Phaser.GameObjects.Text {
  return label.setFontFamily(face.family).setFontSize(face.size);
}

/** Changes a text's size, snapped like `addText`. */
export function setTextSize(label: Phaser.GameObjects.Text, requested: number): Phaser.GameObjects.Text {
  return applyFace(label, faceAt(pixelFaceIndex(requested)));
}

function currentFaceIndex(label: Phaser.GameObjects.Text): number {
  const size = requestedSize(label.style.fontSize);
  const index = PIXEL_FACES.findIndex((face) => face.size === size && face.family === label.style.fontFamily);
  return index >= 0 ? index : pixelFaceIndex(size);
}

/**
 * Moves a one-line text so its capitals sit `capsTop` pixels down, on a whole
 * pixel. The line box has room above for accents and below for descenders,
 * so centring the box puts the letters off-centre in a tight space.
 */
export function placeCapsTop(label: Phaser.GameObjects.Text, capsTop: number): Phaser.GameObjects.Text {
  const caps = faceAt(currentFaceIndex(label)).caps;
  const ascent = label.style.getTextMetrics().ascent;
  return label.setY(Math.round(capsTop - (ascent - caps) + label.displayOriginY));
}

/** The height of a text's capitals in pixels. */
export function capsHeight(label: Phaser.GameObjects.Text): number {
  return faceAt(currentFaceIndex(label)).caps;
}

/**
 * Steps a text down through the crisp faces until it fits inside
 * `maxWidth` × `maxHeight` or reaches the face for `minSize`. Word-wrapped
 * text keeps its wrap width, so only the height matters for it.
 */
export function fitText(label: Phaser.GameObjects.Text, maxWidth: number, maxHeight: number, minSize: number): Phaser.GameObjects.Text {
  const smallest = pixelFaceIndex(minSize);
  let index = currentFaceIndex(label);
  while ((label.width > maxWidth || label.height > maxHeight) && index > smallest) {
    index -= 1;
    applyFace(label, faceAt(index));
  }
  return label;
}
