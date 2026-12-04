import Phaser from 'phaser';

/**
 * The game draws at 1280×720 and the browser scales the canvas to the
 * window. `pixelArt: true` asks for nearest-neighbour scaling, which keeps
 * pixels sharp when the canvas is enlarged but drops whole rows and columns
 * when it is shrunk, and with them the one-pixel strokes of the pixel font.
 * So the canvas is smoothed only while it is shown smaller than its real
 * size, and stays pixel-sharp otherwise (Phase 6 readability, milestone 6.3).
 */
export function smoothWhenShrunk(game: Phaser.Game): void {
  const update = (): void => {
    const shownWidth = game.canvas.getBoundingClientRect().width * window.devicePixelRatio;
    game.canvas.style.imageRendering = shownWidth < game.scale.width ? 'auto' : 'pixelated';
  };
  game.scale.on(Phaser.Scale.Events.RESIZE, update);
  game.events.once(Phaser.Core.Events.READY, update);
  window.addEventListener('resize', update);
}
