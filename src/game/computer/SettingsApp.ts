import type Phaser from 'phaser';
import { CARDS } from '../../content/cards';
import { profileStats } from '../../meta';
import { COLORS, FONT_FAMILY } from '../layout';
import { getProfile, saveBlocked } from '../profileStore';
import { getSettings, setSettings } from '../settingsStore';
import { Button } from '../ui/Button';
import { addText } from '../ui/text';
import type { AppArea, ComputerApp } from './apps';

const PAD = 24;

/** The reset asks twice (GDD §8: "an explicit reset option with confirmation"). */
type ResetStep = 'idle' | 'first' | 'final';

/**
 * The computer's Settings app (Phase 6 plan): fast duel animations, and
 * starting a new game. Settings are saved at once, apart from the progress,
 * so a reset keeps them. The reset needs two confirmations; the old save is
 * kept under a backup key (`profileStore`).
 */
export class SettingsApp implements ComputerApp {
  private resetStep: ResetStep = 'idle';
  private readonly fastButton: Button;
  private readonly resetButton: Button;
  private readonly cancelButton: Button;
  private readonly warning: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    area: AppArea,
    private readonly onReset: () => void,
  ) {
    const left = area.x + PAD;
    const heading = (y: number, text: string): void => {
      addText(scene, left, y, text, { fontFamily: FONT_FAMILY, fontSize: '20px', color: COLORS.gold, fontStyle: 'bold' });
    };
    const note = (y: number, text: string, color: string = COLORS.mutedText): Phaser.GameObjects.Text =>
      addText(scene, left, y, text, { fontFamily: FONT_FAMILY, fontSize: '14px', color, lineSpacing: 4, wordWrap: { width: area.width - 2 * PAD } });

    heading(area.y + PAD, 'Duels');
    this.fastButton = new Button(scene, { x: left, y: area.y + PAD + 34, width: 320, height: 44 }, '', () => {
      this.toggleFast();
    }, 16);
    note(area.y + PAD + 86, 'Shorter animations and quicker rival turns. F switches it during a duel too.');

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
    note(area.y + area.height - 40, 'F: fast animations   Esc: close the window');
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
    return false;
  }

  private toggleFast(): void {
    const settings = getSettings();
    setSettings({ ...settings, fastAnimations: !settings.fastAnimations });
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
