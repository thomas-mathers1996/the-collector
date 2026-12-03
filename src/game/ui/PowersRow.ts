import Phaser from 'phaser';
import type { CardDefinition, CardInstance } from '../../engine';
import { COLORS, FONT_FAMILY, GROUP_COLORS, POWER_CHIP } from '../layout';
import { addText, fitText } from './text';

interface Chip {
  instanceId: number;
  box: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
}

/**
 * One player's Powers in play (GDD §4: the active effect zone), as a row of
 * small chips. Hovering a chip shows its rules text; a chip pulses when its
 * Power triggers. The tooltip opens downwards for the rival's row and upwards
 * for the player's.
 */
export class PowersRow {
  private chips: Chip[] = [];
  private tooltip: Phaser.GameObjects.Container | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly origin: { x: number; y: number },
    private readonly tooltipDirection: 'down' | 'up',
    private readonly lookup: (cardId: string) => CardDefinition | undefined,
  ) {}

  /** Where the next chip goes: played Power cards fly here. */
  get nextSlot(): { x: number; y: number } {
    return this.slot(this.chips.length);
  }

  /** Adds a chip for a Power that just entered play. */
  add(instance: CardInstance, animate: boolean): void {
    const chip = this.makeChip(instance, this.chips.length);
    this.chips.push(chip);
    if (animate) {
      for (const part of [chip.box, chip.label]) part.setAlpha(0);
      this.scene.tweens.add({ targets: [chip.box, chip.label], alpha: 1, duration: 200 });
    }
  }

  /** Brings the row in line with the engine's view (used when events stop). */
  sync(powers: readonly CardInstance[]): void {
    const shown = this.chips.map((c) => c.instanceId).join(',');
    if (shown === powers.map((c) => c.instanceId).join(',')) return;
    this.clear();
    for (const power of powers) this.add(power, false);
  }

  /** Flashes the chip of a Power that just triggered. */
  pulse(instanceId: number, durationMs: number): void {
    const chip = this.chips.find((c) => c.instanceId === instanceId);
    if (chip === undefined) return;
    chip.box.setStrokeStyle(2, COLORS.activeEdge);
    this.scene.tweens.add({
      targets: [chip.box, chip.label],
      scale: 1.15,
      duration: durationMs / 2,
      yoyo: true,
      onComplete: () => {
        chip.box.setStrokeStyle(1, COLORS.cardEdge);
      },
    });
  }

  clear(): void {
    this.hideTooltip();
    for (const chip of this.chips) {
      chip.box.destroy();
      chip.label.destroy();
    }
    this.chips = [];
  }

  private slot(index: number): { x: number; y: number } {
    return { x: this.origin.x + index * (POWER_CHIP.width + POWER_CHIP.gap), y: this.origin.y };
  }

  private makeChip(instance: CardInstance, index: number): Chip {
    const definition = this.lookup(instance.cardId);
    const { x, y } = this.slot(index);
    const { width, height } = POWER_CHIP;
    const face = definition === undefined ? COLORS.panel : GROUP_COLORS[definition.group].face;
    // Centre origins so the pulse scales the chip in place.
    const box = this.scene.add
      .rectangle(x + width / 2, y + height / 2, width, height, face)
      .setStrokeStyle(1, COLORS.cardEdge)
      .setDepth(20);
    const label = addText(this.scene, x + width / 2, y + height / 2, definition?.name ?? instance.cardId, {
      fontFamily: FONT_FAMILY,
      fontSize: '12px',
      color: COLORS.cardText,
      fontStyle: 'bold',
    })
      .setOrigin(0.5, 0.5)
      .setDepth(21);
    fitText(label, width - 8, height, 9);

    box.setInteractive();
    box.on('pointerover', () => {
      if (definition !== undefined) this.showTooltip(definition, x, y);
    });
    box.on('pointerout', () => {
      this.hideTooltip();
    });
    return { instanceId: instance.instanceId, box, label };
  }

  private showTooltip(definition: CardDefinition, chipX: number, chipY: number): void {
    this.hideTooltip();
    const width = 240;
    const text = addText(this.scene, 8, 6, `${definition.name}\n${definition.text}`, {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.text,
      wordWrap: { width: width - 16 },
      lineSpacing: 2,
    });
    const height = text.height + 12;
    const y = this.tooltipDirection === 'down' ? chipY + POWER_CHIP.height + 4 : chipY - height - 4;
    const background = this.scene.add.rectangle(0, 0, width, height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(2, COLORS.activeEdge);
    this.tooltip = this.scene.add.container(chipX, y, [background, text]).setDepth(300);
  }

  private hideTooltip(): void {
    this.tooltip?.destroy();
    this.tooltip = null;
  }
}
