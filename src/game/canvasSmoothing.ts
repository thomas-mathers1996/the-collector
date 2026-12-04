import Phaser from 'phaser';

/** How close a scale must be to a whole number to count as one. */
const WHOLE = 0.01;

type Mode = 'smooth' | 'pixelated' | 'sharp';

/**
 * The game draws at 1280×720 and the browser scales the canvas to the
 * window. Each way of scaling suits a different size:
 * - Shown smaller than its real size, the canvas is smoothed: nearest
 *   neighbour would drop whole rows and columns, and with them the pixel
 *   font's one-pixel strokes (milestone 6.3).
 * - At a whole-number scale (1×, 2×), nearest neighbour keeps every pixel sharp.
 * - At any other scale (1.18× in a window a little larger than the game),
 *   nearest neighbour makes some pixel columns one screen pixel wider than
 *   others, so thin letters look uneven. There the frame is copied, after each
 *   render, onto a second canvas enlarged by the next whole number with
 *   nearest neighbour, and the browser smoothly shrinks that to the window
 *   ("sharp bilinear"): every pixel the same width, edges soft by at most one
 *   screen pixel. The game's own canvas stays underneath, invisible, so
 *   pointer input still lands on it.
 */
export function sharpScaling(game: Phaser.Game): void {
  const source = game.canvas;
  const view = document.createElement('canvas');
  view.setAttribute('aria-hidden', 'true');
  view.style.position = 'fixed';
  view.style.pointerEvents = 'none';
  view.style.imageRendering = 'auto';
  view.style.display = 'none';
  document.body.appendChild(view);
  const context = view.getContext('2d');

  let mode: Mode | null = null;
  let layout = '';

  const configure = (): void => {
    const rect = source.getBoundingClientRect();
    const key = `${String(rect.left)},${String(rect.top)},${String(rect.width)},${String(rect.height)},${String(window.devicePixelRatio)}`;
    if (key === layout) return;
    layout = key;
    const scale = (rect.width * window.devicePixelRatio) / game.scale.width;
    const next: Mode = scale < 1 - WHOLE ? 'smooth' : Math.abs(scale - Math.round(scale)) < WHOLE || context === null ? 'pixelated' : 'sharp';
    mode = next;
    if (next !== 'sharp') {
      source.style.imageRendering = next === 'smooth' ? 'auto' : 'pixelated';
      source.style.opacity = '1';
      view.style.display = 'none';
      return;
    }
    const factor = Math.ceil(scale);
    view.width = game.scale.width * factor;
    view.height = game.scale.height * factor;
    Object.assign(view.style, {
      display: 'block',
      left: `${String(rect.left)}px`,
      top: `${String(rect.top)}px`,
      width: `${String(rect.width)}px`,
      height: `${String(rect.height)}px`,
    });
    source.style.opacity = '0';
  };

  // Checked after every render, so a resize from the window, the browser's zoom or Phaser's own scaling is caught the same frame.
  game.events.on(Phaser.Core.Events.POST_RENDER, () => {
    configure();
    if (mode !== 'sharp' || context === null) return;
    context.imageSmoothingEnabled = false;
    context.drawImage(source, 0, 0, view.width, view.height);
  });
}
