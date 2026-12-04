import type Phaser from 'phaser';
import { CARDS } from '../../content/cards';
import { profileStats, VOLUME_STEPS, withVolume } from '../../meta';
import { COLORS, FONT_FAMILY } from '../layout';
import { playSfx, sound } from '../audio/sound';
import { getProfile, saveBlocked } from '../profileStore';
import { getSettings, setSettings } from '../settingsStore';
import { Button } from '../ui/Button';
import { addText } from '../ui/text';
import type { AppArea, ComputerApp } from './apps';

const PAD = 24;
/** Where the Sound column starts, from the window's left edge. */
const SOUND_COLUMN = 540;

/** The reset asks twice (GDD §8: "an explicit reset option with confirmation"). */
type ResetStep = 'idle' | 'first' | 'final';

/**
 * The computer's Settings app (Phase 6 plan): fast duel animations, the
 * sound volume and mute, and starting a new game. Settings are saved at once, apart from the progress,
 * so a reset keeps them. The reset needs two confirmations; the old save is
 * kept under a backup key (`profileStore`).
 */
export class SettingsApp implements ComputerApp {
  private resetStep: ResetStep = 'idle';
  private readonly fastButton: Button;
  private readonly muteButton: Button;
  private readonly volumeText: Phaser.GameObjects.Text;
  private readonly resetButton: Button;
  private readonly cancelButton: Button;
  private readonly warning: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    area: AppArea,
    private readonly onReset: () => void,
  ) {
    const left = area.x + PAD;
    const heading = (y: number, text: string, x = left): void => {
      addText(scene, x, y, text, { fontFamily: FONT_FAMILY, fontSize: '20px', color: COLORS.gold, fontStyle: 'bold' });
    };
    const note = (y: number, text: string, color: string = COLORS.mutedText): Phaser.GameObjects.Text =>
      addText(scene, left, y, text, { fontFamily: FONT_FAMILY, fontSize: '14px', color, lineSpacing: 4, wordWrap: { width: area.width - 2 * PAD } });

    heading(area.y + PAD, 'Duels');
    this.fastButton = new Button(scene, { x: left, y: area.y + PAD + 34, width: 320, height: 44 }, '', () => {
      this.toggleFast();
    }, 16);
    addText(scene, left, area.y + PAD + 86, 'Shorter animations and quicker rival turns. F switches it during a duel too.', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: COLORS.mutedText,
      lineSpacing: 4,
      wordWrap: { width: SOUND_COLUMN - 2 * PAD },
    });

    // Sound, beside the duel settings: volume in tenths, and mute.
    const soundLeft = area.x + SOUND_COLUMN;
    const row = area.y + PAD + 34;
    heading(area.y + PAD, 'Sound', soundLeft);
    new Button(scene, { x: soundLeft, y: row, width: 44, height: 44 }, '-', () => {
      this.changeVolume(-1);
    }, 18);
    this.volumeText = addText(scene, soundLeft + 116, row + 22, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text, fontStyle: 'bold' }).setOrigin(0.5, 0.5);
    new Button(scene, { x: soundLeft + 188, y: row, width: 44, height: 44 }, '+', () => {
      this.changeVolume(1);
    }, 18);
    this.muteButton = new Button(scene, { x: soundLeft + 248, y: row, width: 180, height: 44 }, '', () => {
      this.toggleMute();
    }, 16);
    addText(scene, soundLeft, area.y + PAD + 86, 'Sound effects for duels, boosters, coins and the room.', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: COLORS.mutedText,
      wordWrap: { width: area.width - SOUND_COLUMN - PAD },
    });

    heading(area.y + 170, 'Your save');
    const stats = profileStats(getProfile(), CARDS);
    note(
      area.y + 204,
      `Day ${getProfile().day}  ·  ${stats.distinctCards} of ${stats.catalogSize} cards  ·  ${stats.coins} coins  ·  Record ${stats.wins}W ${stats.losses}L\n` +
        (saveBlocked()
          ? 'Your browser is not letting the game save: progress will be lost when you close it.'
          : 'The game saves by itself after every duel, purchase and change.'),
      saveBlocked() ? COLORS.damage : COLORS.text,
    );
    this.resetButton = new Button(scene, { x: left, y: area.y + 266, width: 320, height: 48 }, '', () => {
      this.advanceReset();
    }, 16);
    this.cancelButton = new Button(scene, { x: left + 336, y: area.y + 266, width: 160, height: 48 }, 'Cancel (Esc)', () => {
      this.cancelReset();
    }, 16);
    this.warning = note(area.y + 328, '', COLORS.warning);
    note(area.y + area.height - 40, 'F: fast animations   Left/Right or -/+: volume   M: mute   Esc: close the window');
    this.refresh();
  }

  onKey(key: string): boolean {
    if (key === 'Escape' && this.resetStep !== 'idle') {
      this.cancelReset();
      return true;
    }
    if (key === 'f' || key === 'F') {
      this.toggleFast();
      return true;
    }
    if (key === 'ArrowLeft' || key === '-' || key === '_') {
      this.changeVolume(-1);
      return true;
    }
    if (key === 'ArrowRight' || key === '+' || key === '=') {
      this.changeVolume(1);
      return true;
    }
    if (key === 'm' || key === 'M') {
      this.toggleMute();
      return true;
    }
    return false;
  }

  private toggleFast(): void {
    const settings = getSettings();
    setSettings({ ...settings, fastAnimations: !settings.fastAnimations });
    this.refresh();
  }

  /** One step of the volume; changing it unmutes, and a click plays at the new level. */
  private changeVolume(step: 1 | -1): void {
    const settings = getSettings();
    setSettings({ ...withVolume(settings, settings.volume + step / VOLUME_STEPS), muted: false });
    sound.applySettings();
    playSfx('click');
    this.refresh();
  }

  private toggleMute(): void {
    const settings = getSettings();
    setSettings({ ...settings, muted: !settings.muted });
    sound.applySettings();
    playSfx('click');
    this.refresh();
  }

  private advanceReset(): void {
    if (this.resetStep === 'idle') this.resetStep = 'first';
    else if (this.resetStep === 'first') this.resetStep = 'final';
    else {
      this.onReset();
      return;
    }
    this.refresh();
  }

  private cancelReset(): void {
    this.resetStep = 'idle';
    this.refresh();
  }

  private refresh(): void {
    const { volume, muted } = getSettings();
    this.volumeText.setText(`Volume ${Math.round(volume * 100)}%`).setColor(muted ? COLORS.mutedText : COLORS.text);
    this.muteButton.setText(muted ? 'Muted (M)' : 'Mute (M)').setSelected(muted);
    this.fastButton.setText(`Fast animations: ${getSettings().fastAnimations ? 'On' : 'Off'}`).setSelected(getSettings().fastAnimations);
    const labels: Record<ResetStep, string> = { idle: 'Start a new game…', first: 'Yes, delete my progress', final: 'Reset now' };
    this.resetButton.setText(labels[this.resetStep]).setSelected(this.resetStep !== 'idle');
    this.cancelButton.setEnabled(this.resetStep !== 'idle');
    const warnings: Record<ResetStep, string> = {
      idle: 'A new game starts again with the starter deck and a free booster. Your settings stay.',
      first: 'This deletes your cards, deck, coins, boosters, unlocked rivals, records, display cabinet and day.',
      final: 'Last chance: this cannot be undone in the game. Click "Reset now" to start over, or Cancel.',
    };
    this.warning.setText(warnings[this.resetStep]).setColor(this.resetStep === 'idle' ? COLORS.mutedText : COLORS.damage);
  }
}
