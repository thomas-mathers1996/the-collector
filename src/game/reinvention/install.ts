import Phaser from 'phaser';
import { addText } from '../ui/text';
import { SCENE_KEYS, TEXTURE_KEYS } from '../scenes/keys';
import { StackScene, KEY } from './scene';

// Install only after the development game exists. No desktop or BootScene edits.
function attach() {
  const game = (window as Window & { game?: Phaser.Game }).game;
  if (!game) {
    requestAnimationFrame(attach);
    return;
  }
  let direct = new URLSearchParams(location.search).has('stacks');
  game.scene.add(KEY, StackScene, false);
  const desktop = game.scene.getScene(SCENE_KEYS.computer);
  function shortcut() {
    for (const [x, y, tint] of [
      [122, 546, 0xffbc8b],
      [134, 540, 0xffedc1],
      [146, 546, 0xb4e7ff],
    ] as const) {
      desktop.add.image(x, y, TEXTURE_KEYS.cardBack).setDisplaySize(40, 56).setTint(tint).setDepth(39);
    }
    addText(desktop, 134, 592, 'Practice Stacks', {
      fontStyle: 'bold',
      color: '#ffffff',
      backgroundColor: '#372944',
      fontSize: '16px',
      padding: { x: 5, y: 2 },
    })
      .setOrigin(0.5)
      .setDepth(40);
    const b = desktop.add.rectangle(134, 559, 138, 106, 0xffedc1, 0).setDepth(41);
    b.setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        b.setStrokeStyle(2, 0xffedc1);
      })
      .on('pointerout', () => {
        b.setStrokeStyle(0);
      })
      .on('pointerdown', () => {
        desktop.scene.start(KEY, { from: SCENE_KEYS.computer });
      });
  }
  desktop.events.on(Phaser.Scenes.Events.CREATE, shortcut);
  if (desktop.scene.isActive()) shortcut();
  const launch = () => {
    if (!direct || !game.scene.isActive(SCENE_KEYS.title)) return;
    direct = false;
    game.events.off('poststep', launch);
    game.scene.getScene(SCENE_KEYS.title).scene.start(KEY, { from: SCENE_KEYS.title });
  };
  if (direct) game.events.on('poststep', launch);
}
attach();
