import type Phaser from 'phaser';
import { CARDS } from '../../content/cards';
import type { RivalDefinition } from '../../content/rivals';
import { activeDeckProblems, describePlayerDeckProblem, ECONOMY, isChampionDefeated, rivalLadder, type LadderStep } from '../../meta';
import { COLORS, FONT_FAMILY, PORTRAIT_SIZE } from '../layout';
import { getProfile } from '../profileStore';
import { Button } from '../ui/Button';
import { DIFFICULTY_LABEL } from '../ui/labels';
import { addText } from '../ui/text';
import { TEXTURE_KEYS } from '../scenes/keys';
import type { AppArea, ComputerApp } from './apps';
import { playSfx } from '../audio/sound';

const PAD = 16;
const ROW = { width: 330, height: 104, gap: 10 } as const;

interface Row {
  step: LadderStep;
  box: Phaser.GameObjects.Rectangle;
}

/**
 * The computer's Rivals app (GDD §3, §6): every rival on the ladder with a
 * portrait and record, locked ones greyed with who unlocks them. The picked
 * rival's introduction, rewards and deck, whether My deck is ready, and
 * Start duel. Duels from here are always real matches: My deck against the
 * rival's own deck on a fresh seed.
 */
export class RivalsApp implements ComputerApp {
  private readonly rows: Row[] = [];
  private picked: RivalDefinition;
  private readonly portrait: Phaser.GameObjects.Image;
  private readonly name: Phaser.GameObjects.Text;
  private readonly subtitle: Phaser.GameObjects.Text;
  private readonly details: Phaser.GameObjects.Text;
  private readonly deckStatus: Phaser.GameObjects.Text;
  private readonly message: Phaser.GameObjects.Text;
  private readonly startButton: Button;

  constructor(
    private readonly scene: Phaser.Scene,
    area: AppArea,
    pickedId: string | null,
    private readonly startDuel: (rival: RivalDefinition) => void,
  ) {
    const ladder = rivalLadder(getProfile());
    // Start on a newly unlocked rival not played yet (the next challenge), else the one picked last, else the newest unlocked.
    const unlocked = ladder.filter((s) => s.unlocked);
    const unplayed = unlocked.find((s) => s.record.wins + s.record.losses === 0);
    const first = unplayed ?? unlocked.find((s) => s.rival.id === pickedId) ?? unlocked[unlocked.length - 1] ?? ladder[0];
    if (first === undefined) throw new Error('No rivals');
    this.picked = first.rival;

    ladder.forEach((step, i) => {
      this.rows.push(this.addRow(step, area.x + PAD, area.y + PAD + i * (ROW.height + ROW.gap)));
    });
    // GDD §6, §11: beating the champion is a moment, and play continues.
    if (isChampionDefeated(getProfile())) {
      addText(scene, area.x + PAD, area.y + PAD + ladder.length * (ROW.height + ROW.gap), 'You beat the champion!\nKeep collecting and duelling.', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: COLORS.gold,
        fontStyle: 'bold',
        lineSpacing: 4,
      });
    }

    const left = area.x + PAD + ROW.width + 24;
    const width = area.x + area.width - PAD - left;
    this.portrait = scene.add.image(left + PORTRAIT_SIZE / 2, area.y + PAD + PORTRAIT_SIZE / 2, TEXTURE_KEYS.portrait(this.picked.id));
    this.name = addText(scene, left + PORTRAIT_SIZE + 20, area.y + PAD + 4, '', { fontFamily: FONT_FAMILY, fontSize: '28px', color: COLORS.gold, fontStyle: 'bold' });
    this.subtitle = addText(scene, left + PORTRAIT_SIZE + 20, area.y + PAD + 44, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.mutedText });
    this.details = addText(scene, left, area.y + PAD + PORTRAIT_SIZE + 20, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '16px',
      color: COLORS.text,
      lineSpacing: 6,
      wordWrap: { width },
    });
    this.deckStatus = addText(scene, left, area.y + 316, '', { fontFamily: FONT_FAMILY, fontSize: '15px', color: COLORS.text, lineSpacing: 4, wordWrap: { width } });
    this.message = addText(scene, left, area.y + area.height - 112, '', { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.warning, wordWrap: { width } });
    this.startButton = new Button(scene, { x: area.x + area.width - PAD - 280, y: area.y + area.height - PAD - 60, width: 280, height: 60 }, 'Start duel (Enter)', () => {
      this.start();
    }, 22);
    addText(scene, left, area.y + area.height - PAD - 40, 'Up/Down: pick a rival\nEnter: start the duel', {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.mutedText,
      lineSpacing: 4,
    });
    this.refresh();
  }

  onKey(key: string): boolean {
    switch (key) {
      case 'ArrowUp':
        this.step(-1);
        return true;
      case 'ArrowDown':
        this.step(1);
        return true;
      case 'Enter':
      case ' ':
        this.start();
        return true;
      default:
        return false;
    }
  }

  private addRow(step: LadderStep, x: number, y: number): Row {
    const { scene } = this;
    const { rival, unlocked, record, unlockedBy } = step;
    const box = scene.add.rectangle(x, y, ROW.width, ROW.height, COLORS.button).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge);
    const portrait = scene.add.image(x + 12 + PORTRAIT_SIZE / 2, y + ROW.height / 2, TEXTURE_KEYS.portrait(rival.id));
    const played = record.wins + record.losses > 0 ? `Record ${record.wins}W ${record.losses}L` : 'Not played yet';
    const third = unlocked ? played : `Locked: beat ${unlockedBy?.name ?? '?'}`;
    addText(scene, x + PORTRAIT_SIZE + 26, y + 14, rival.name, { fontFamily: FONT_FAMILY, fontSize: '20px', color: unlocked ? COLORS.text : COLORS.mutedText, fontStyle: 'bold' });
    addText(scene, x + PORTRAIT_SIZE + 26, y + 42, DIFFICULTY_LABEL[rival.difficulty], { fontFamily: FONT_FAMILY, fontSize: '14px', color: COLORS.mutedText });
    addText(scene, x + PORTRAIT_SIZE + 26, y + 66, third, { fontFamily: FONT_FAMILY, fontSize: '14px', color: unlocked ? COLORS.text : COLORS.warning });
    if (!unlocked) {
      box.setFillStyle(COLORS.buttonDisabled);
      portrait.setAlpha(0.35);
    }
    box.setInteractive({ useHandCursor: true });
    box.on('pointerdown', () => {
      this.pick(step);
    });
    return { step, box };
  }

  private pick(step: LadderStep): void {
    if (!step.unlocked) {
      playSfx('deny');
      this.message.setText(`${step.rival.name} is locked. Beat ${step.unlockedBy?.name ?? 'the rival before them'} to unlock them.`);
      return;
    }
    if (step.rival !== this.picked) playSfx('tick');
    this.picked = step.rival;
    this.message.setText('');
    this.refresh();
  }

  /** Moves the pick up or down the ladder, skipping locked rivals. */
  private step(direction: 1 | -1): void {
    const unlocked = this.rows.filter((r) => r.step.unlocked);
    const index = unlocked.findIndex((r) => r.step.rival.id === this.picked.id);
    const next = unlocked[(index + direction + unlocked.length) % unlocked.length];
    if (next !== undefined) this.pick(next.step);
  }

  private deckProblems(): string[] {
    return activeDeckProblems(getProfile()).map((p) => describePlayerDeckProblem(p, CARDS));
  }

  private start(): void {
    const problems = this.deckProblems();
    if (problems.length > 0) {
      this.message.setText('My deck is not ready yet. Fix it at your desk first.');
      return;
    }
    this.startDuel(this.picked);
  }

  /** The rival the app shows, so the computer can remember it. */
  pickedRival(): RivalDefinition {
    return this.picked;
  }

  private refresh(): void {
    const rival = this.picked;
    for (const row of this.rows) row.box.setStrokeStyle(row.step.rival.id === rival.id ? 3 : 2, row.step.rival.id === rival.id ? COLORS.activeEdge : COLORS.panelEdge);
    const step = this.rows.find((r) => r.step.rival.id === rival.id)?.step;
    const record = step?.record ?? { wins: 0, losses: 0 };
    this.portrait.setTexture(TEXTURE_KEYS.portrait(rival.id));
    this.name.setText(rival.name);
    this.subtitle.setText(`${DIFFICULTY_LABEL[rival.difficulty]}   ·   Record ${record.wins}W ${record.losses}L`);
    const bonus = record.wins === 0 ? ` (+${ECONOMY.firstWinBonus} the first time)` : '';
    this.details.setText(
      [
        rival.intro,
        '',
        `Their deck: ${rival.deck.description}`,
        `A win pays ${ECONOMY.winReward} coins${bonus}, a loss ${ECONOMY.lossReward}.`,
      ].join('\n'),
    );
    const problems = this.deckProblems();
    if (problems.length === 0) {
      this.deckStatus.setText(`My deck is ready: ${getProfile().activeDeck.length} cards.`).setColor(COLORS.heal);
    } else {
      this.deckStatus.setText(`My deck is not ready:\n${problems.map((p) => `  ${p}`).join('\n')}\nFix it at your desk.`).setColor(COLORS.warning);
    }
    this.startButton.setEnabled(problems.length === 0);
  }
}
