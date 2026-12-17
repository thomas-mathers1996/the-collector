import Phaser from 'phaser';
import { addText } from '../ui/text';
import { SCENE_KEYS } from '../scenes/keys';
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
    const b = addText(desktop, 134, 559, 'Practice\nStacks', {
      color: '#ffdc88',
      backgroundColor: '#372944',
      align: 'center',
      fontSize: '16px',
      padding: { x: 12, y: 7 },
    })
      .setOrigin(0.5)
      .setDepth(40);
    b.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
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
