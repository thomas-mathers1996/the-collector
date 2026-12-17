import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './game/layout';
import { CupScene } from './game/scenes/CupScene';
import { BattleScene } from './game/scenes/BattleScene';
import { MenuScene } from './game/scenes/MenuScene';
import { BootScene } from './game/scenes/BootScene';
import { BinderScene } from './game/scenes/BinderScene';
import { DeckbuilderScene } from './game/scenes/DeckbuilderScene';
import { RoomScene } from './game/scenes/RoomScene';
import { ComputerScene } from './game/scenes/ComputerScene';
import { DeskScene } from './game/scenes/DeskScene';
import { CabinetScene } from './game/scenes/CabinetScene';
import { DecorateScene } from './game/scenes/DecorateScene';
import { TitleScene } from './game/scenes/TitleScene';
import './game/profileStore';
import { sound } from './game/audio/sound';
import { sharpScaling } from './game/canvasSmoothing';
import { loadFonts } from './game/fonts/loadFonts';

function startGame(): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: COLORS.background,
    pixelArt: true,
    // Sound effects are synthesised by our own player (src/game/audio/sound.ts), so Phaser opens no audio context of its own.
    audio: { noAudio: true },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, TitleScene, CupScene, MenuScene, BattleScene, BinderScene, DeckbuilderScene, RoomScene, ComputerScene, DeskScene, CabinetScene, DecorateScene],
  });
}

// Phaser measures text when it is created, so the pixel fonts load first.
void loadFonts().then(() => {
  const game = startGame();
  sharpScaling(game);
  if (import.meta.env.DEV) {
    void import('./game/dev/spriteHotReload').then((m) => {
      m.enableSpriteHotReload(game);
    });
    void import('./game/dev/tweakPanel').then((m) => {
      m.enableTweakPanel(game);
    });
  }
  sound.listen();
  // Handy when poking at scenes from the browser console during development.
  if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
});
