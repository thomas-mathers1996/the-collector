import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH } from './game/layout';
import { BattleScene } from './game/scenes/BattleScene';
import { MenuScene } from './game/scenes/MenuScene';
import { BootScene } from './game/scenes/BootScene';
import { BinderScene } from './game/scenes/BinderScene';
import { DeckbuilderScene } from './game/scenes/DeckbuilderScene';
import { ShopScene } from './game/scenes/ShopScene';
import { RoomScene } from './game/scenes/RoomScene';
import { ComputerScene } from './game/scenes/ComputerScene';
import { DeskScene } from './game/scenes/DeskScene';
import { CabinetScene } from './game/scenes/CabinetScene';
import { TitleScene } from './game/scenes/TitleScene';
import './game/profileStore';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: COLORS.background,
  pixelArt: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, MenuScene, BattleScene, BinderScene, DeckbuilderScene, ShopScene, RoomScene, ComputerScene, DeskScene, CabinetScene],
});

// Handy when poking at scenes from the browser console during development.
if (import.meta.env.DEV) {
  (window as unknown as { game: Phaser.Game }).game = game;
}
