import Phaser from 'phaser';

/** How long a screen fades in or out when the player moves between screens. */
export const FADE_MS = 160;

/** Fades the screen in from black (the start of every screen opened with `fadeToScene`). */
export function fadeIn(scene: Phaser.Scene, ms: number = FADE_MS): void {
  scene.cameras.main.fadeIn(ms);
}

/**
 * Fades the screen to black, then starts `key` with `data`. Callers keep
 * their own "leaving" flag so a second key press during the fade does nothing.
 * Pass data (`{}` at least) when starting the room: Phaser reuses the last
 * start's data otherwise (CLAUDE.md, "Presentation").
 */
export function fadeToScene(scene: Phaser.Scene, key: string, data: object, ms: number = FADE_MS): void {
  scene.cameras.main.fadeOut(ms);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
    scene.scene.start(key, data);
  });
}
