import type Phaser from 'phaser';

/** Runs a tween and resolves when it completes. */
export function tweenAsync(scene: Phaser.Scene, config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
  return new Promise((resolve) => {
    scene.tweens.add({ ...config, onComplete: () => { resolve(); } });
  });
}

/** Resolves after `ms` of game time. */
export function waitAsync(scene: Phaser.Scene, ms: number): Promise<void> {
  return new Promise((resolve) => {
    scene.time.delayedCall(ms, () => { resolve(); });
  });
}
