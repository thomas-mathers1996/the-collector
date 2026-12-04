import boldUrl from './PixelOperator-Bold.ttf?url';
import regularUrl from './PixelOperator.ttf?url';
import smallBoldUrl from './PixelOperator8-Bold.ttf?url';
import smallUrl from './PixelOperator8.ttf?url';

/** Pixel Operator (CC0, see README.md): a 16-pixel grid for body text. */
export const BODY_FONT = 'PixelOperator';
/** Pixel Operator 8: an 8-pixel grid, for small text at ×1 and headings at ×2 and up. */
export const BLOCK_FONT = 'PixelOperator8';

const FACES: readonly { family: string; url: string; weight: string }[] = [
  { family: BODY_FONT, url: regularUrl, weight: '400' },
  { family: BODY_FONT, url: boldUrl, weight: '700' },
  { family: BLOCK_FONT, url: smallUrl, weight: '400' },
  { family: BLOCK_FONT, url: smallBoldUrl, weight: '700' },
];

/**
 * Loads the pixel fonts before the game starts: Phaser measures a text when
 * it is created, so a font that arrives later would leave wrong sizes. A font
 * that fails to load is reported and replaced by the browser's monospace.
 */
export async function loadFonts(): Promise<void> {
  await Promise.all(
    FACES.map(async ({ family, url, weight }) => {
      try {
        const face = new FontFace(family, `url(${url})`, { weight });
        document.fonts.add(face);
        await face.load();
      } catch (error) {
        console.warn(`Font ${family} ${weight} did not load; using monospace instead.`, error);
      }
    }),
  );
}
