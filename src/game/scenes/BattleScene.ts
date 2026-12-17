import Phaser from 'phaser';
import {
  assertNever,
  RULES,
  type BattleResult,
  type CardDefinition,
  type CardId,
  type CardInstance,
  type PlayerId,
  type PlayerView,
  type ViewEvent,
} from '../../engine';
import { CARDS } from '../../content/cards';
import { RIVALS } from '../../content/rivals';
import { BattleController, HUMAN, type BattlePresenter } from '../battle/BattleController';
import { describeEvent } from '../battle/describeEvent';
import { matchMode, PRACTICE_REASON_TEXT, randomSeed, type MatchSetup } from '../battle/matchSetup';
import { CUP_ERROR, cupState, saveCup } from '../cup/store';
import { finishRound, pendingPicks } from '../../meta';
import { beginMatch, ECONOMY, settleMatch, type MatchOutcome, type MatchReward } from '../../meta';
import { getProfile, setProfile } from '../profileStore';
import { BATTLE_LAYOUT, CARD_HEIGHT, CARD_WIDTH, COLORS, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../layout';
import { Button } from '../ui/Button';
import { addText } from '../ui/text';
import { CardView } from '../ui/CardView';
import { CombatLog } from '../ui/CombatLog';
import { PlayerPanel, type SideModel } from '../ui/PlayerPanel';
import { PowersRow } from '../ui/PowersRow';
import { confetti, hexColor, sparkleRing } from '../ui/fx';
import { tweenAsync, waitAsync } from '../ui/tween';
import { getSettings, setSettings } from '../settingsStore';
import { playSfx } from '../audio/sound';
import type { MenuSceneData } from './MenuScene';
import type { RoomSceneData } from './RoomScene';
import { PLAYER_PORTRAIT, SCENE_KEYS } from './keys';

const CARD_DEFINITIONS: Readonly<Record<CardId, CardDefinition>> = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const FAST_SPEED = 0.3;
/** Losing this much health at once plays the heavier hit sound. */
const BIG_HIT = 8;

/**
 * The duel screen. It draws whatever the engine's events say, one event at a
 * time, and sends the player's clicks to the BattleController. It never works
 * out game results itself (CLAUDE.md, "Engine contract").
 */
export class BattleScene extends Phaser.Scene implements BattlePresenter {
  private setup!: MatchSetup;
  /** The open real match (Phase 4), or null for practice. Settled once when the duel ends. */
  private matchId: number | null = null;
  private controller!: BattleController;
  private names!: Record<PlayerId, string>;
  private models!: Record<PlayerId, SideModel>;
  private panels!: Record<PlayerId, PlayerPanel>;
  private powerRows!: Record<PlayerId, PowersRow>;
  private log!: CombatLog;
  private endTurnButton!: Button;
  private statusText!: Phaser.GameObjects.Text;
  private hand: CardView[] = [];
  /** The card in the play zone, and where it goes when the zone clears (discard pile, or the Powers row). */
  private shownCard: { view: CardView; to: { x: number; y: number } } | null = null;
  private lastClicked: CardView | null = null;
  private canAct = false;
  private resultShown = false;
  private turn = 0;
  /** Multiplier on every animation and AI delay: fast when the setting is on (F toggles and saves it). */
  private speed = 1;

  constructor() {
    super(SCENE_KEYS.battle);
  }

  // Phaser reuses the scene object on restart, so per-match state is reset here.
  init(data: MatchSetup): void {
    this.setup = data;
    this.speed = getSettings().fastAnimations ? FAST_SPEED : 1;
    this.hand = [];
    this.shownCard = null;
    this.lastClicked = null;
    this.canAct = false;
    this.resultShown = false;
    this.turn = 0;
    this.matchId = null;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    const { setup } = this;
    this.names = { p1: 'You', p2: setup.rival.name };
    if (!setup.cup && setup.mode.kind === 'real') {
      // Leaving before the end (Esc or a reload) abandons the match: it earns nothing and records no loss.
      const begun = beginMatch(getProfile(), setup.rival.id);
      if (begun.ok) {
        setProfile(begun.profile);
        this.matchId = begun.matchId;
      }
    }
    const startModel = (deckSize: number): SideModel => ({
      health: RULES.startingHealth,
      maxHealth: RULES.startingHealth,
      shield: 0,
      energy: 0,
      maxEnergy: RULES.energyPerTurn,
      poison: 0,
      handCount: 0,
      drawCount: deckSize,
      discardCount: 0,
      powersCount: 0,
    });
    const speed = (): number => this.speed;
    this.models = { p1: startModel(setup.playerDeck.cards.length), p2: startModel(setup.rivalDeck.cards.length) };
    this.panels = {
      p2: new PlayerPanel(this, BATTLE_LAYOUT.rivalPanel, setup.rival.name, setup.rival.id, COLORS.rival, speed),
      p1: new PlayerPanel(this, BATTLE_LAYOUT.playerPanel, 'You', PLAYER_PORTRAIT, COLORS.player, speed),
    };
    const lookup = (cardId: string) => CARD_DEFINITIONS[cardId];
    this.powerRows = {
      p2: new PowersRow(this, BATTLE_LAYOUT.rivalPowers, 'down', lookup),
      p1: new PowersRow(this, BATTLE_LAYOUT.playerPowers, 'up', lookup),
    };
    this.renderPanels();

    this.log = new CombatLog(this, BATTLE_LAYOUT.log);
    this.endTurnButton = new Button(this, BATTLE_LAYOUT.endTurn, 'End turn  (Space)', () => {
      void this.controller.endTurn();
    }).setEnabled(false);

    const { info } = BATTLE_LAYOUT;
    this.statusText = addText(this, info.x, info.y, '', { fontFamily: FONT_FAMILY, fontSize: '15px', color: COLORS.gold, fontStyle: 'bold' });
    addText(this, 
      info.x,
      info.y + 24,
      `${this.modeLine()} · Seed ${setup.seed}\nYou: ${setup.playerDeck.name}  vs  ${setup.rival.name}: ${setup.rivalDeck.name}\nC copy replay · F fast · Esc ${setup.cup ? 'Cup' : setup.fromRoom === true ? 'room' : 'menu'}`,
      { fontFamily: FONT_FAMILY, fontSize: '12px', color: COLORS.mutedText, lineSpacing: 3 },
    );
    addText(this, BATTLE_LAYOUT.hand.left, GAME_HEIGHT - 6, 'Click a card (or press 1-9) to play it. Space ends your turn.', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: COLORS.mutedText,
      })
      .setOrigin(0, 1);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKey(event);
    });

    this.controller = new BattleController(setup, this, (ms) => waitAsync(this, ms * this.speed));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.controller.dispose();
    });
    if (import.meta.env.DEV) (window as unknown as { battle: unknown }).battle = { controller: this.controller, scene: this };
    void this.controller.start();
  }

  // ---- BattlePresenter -----------------------------------------------------

  async present(event: ViewEvent): Promise<void> {
    const line = describeEvent(event, this.names, CARD_DEFINITIONS);
    switch (event.type) {
      case 'battle_started': {
        // GDD §4: show the turn order, and the second player's bonus, before the match starts.
        const bonus = this.secondPlayerBonus(event.firstPlayer === HUMAN ? 'p2' : HUMAN);
        this.addLog(line, COLORS.gold);
        if (bonus !== null) this.addLog(bonus, COLORS.mutedText);
        return this.banner(event.firstPlayer === HUMAN ? 'You go first' : `${this.names[event.firstPlayer]} goes first`, bonus, 1400);
      }

      case 'turn_started':
        this.turn = event.turn;
        this.clearPlayZone();
        this.panels.p1.setActive(event.player === 'p1');
        this.panels.p2.setActive(event.player === 'p2');
        this.statusText.setText(`Turn ${event.turn}: ${event.player === HUMAN ? 'your turn' : `${this.names[event.player]}'s turn`}`);
        this.addLog(line, COLORS.gold);
        playSfx(event.player === HUMAN ? 'yourTurn' : 'rivalTurn');
        return this.banner(event.player === HUMAN ? 'Your turn' : `${this.names[event.player]}'s turn`);

      case 'shield_expired':
        this.models[event.player].shield = event.shield;
        this.renderPanels();
        this.panels[event.player].float(`-${event.amount} shield`, COLORS.shield);
        if (event.shield === 0) this.panels[event.player].shieldBroken();
        this.addLog(line, COLORS.mutedText);
        playSfx('shieldDown');
        return this.pause(250);

      case 'energy_refilled':
        this.models[event.player].energy = event.energy;
        this.renderPanels();
        return Promise.resolve();

      case 'energy_gained':
        this.models[event.player].energy = event.energy;
        this.renderPanels();
        this.panels[event.player].float(`+${event.amount} energy`, COLORS.gold);
        this.panels[event.player].energized();
        this.addLog(line, COLORS.gold);
        playSfx('energy');
        return this.pause(300);

      case 'max_energy_gained':
        this.models[event.player].maxEnergy = event.maxEnergy;
        this.renderPanels();
        if (event.amount > 0) {
          this.panels[event.player].float(`+${event.amount} max energy`, COLORS.gold);
          this.panels[event.player].energized();
        }
        this.addLog(line, COLORS.gold);
        playSfx('energy');
        return this.pause(350);

      case 'shield_broken':
        this.models[event.target].shield = 0;
        this.renderPanels();
        if (event.amount > 0) {
          this.panels[event.target].float(`-${event.amount} shield`, COLORS.shield);
          this.panels[event.target].shieldBroken();
        }
        this.addLog(line, COLORS.mutedText);
        playSfx('shieldDown');
        return this.pause(300);

      case 'power_triggered':
        this.powerRows[event.player].pulse(event.card.instanceId, 400 * this.speed);
        this.addLog(line, COLORS.gold);
        playSfx('power');
        return this.pause(400);

      case 'card_drawn': {
        const m = this.models[event.player];
        m.handCount += 1;
        m.drawCount = Math.max(0, m.drawCount - 1);
        this.renderPanels();
        if (event.player === HUMAN) playSfx('cardDraw');
        if (event.card !== null && event.player === HUMAN) return this.drawToHand(event.card);
        return this.pause(60);
      }

      case 'deck_reshuffled': {
        const m = this.models[event.player];
        m.drawCount += event.count;
        m.discardCount = Math.max(0, m.discardCount - event.count);
        this.renderPanels();
        this.addLog(line, COLORS.mutedText);
        playSfx('shuffle');
        return this.pause(300);
      }

      case 'card_played': {
        const m = this.models[event.player];
        const definition = CARD_DEFINITIONS[event.card.cardId];
        m.energy = event.energy;
        m.handCount = Math.max(0, m.handCount - 1);
        const isPower = definition?.type === 'power';
        if (isPower) m.powersCount += 1;
        else m.discardCount += 1;
        this.renderPanels();
        this.addLog(line);
        playSfx('cardPlay');
        if (!isPower) return this.showPlayed(event.player, event.card, this.panels[event.player].pilePoint);
        // A Power stays in play: show it, then give it a chip in its owner's row, where the card flies later.
        const row = this.powerRows[event.player];
        const slot = row.nextSlot;
        return this.showPlayed(event.player, event.card, slot).then(() => {
          row.add(event.card, true);
        });
      }

      case 'damage_dealt': {
        const m = this.models[event.target];
        m.shield = event.shield;
        m.health = event.health;
        this.renderPanels();
        const panel = this.panels[event.target];
        const big = event.healthLost >= BIG_HIT;
        if (event.absorbed > 0) {
          panel.float(`-${event.absorbed} shield`, COLORS.shield);
          panel.blocked();
        }
        playSfx(big ? 'bigHit' : event.healthLost > 0 ? 'hit' : 'block');
        if (event.healthLost > 0) {
          panel.float(`-${event.healthLost}`, COLORS.damage, event.absorbed > 0 ? 1 : 0, big ? 'big' : 'damage');
          panel.hit(big);
          // The attacker is pleased with a heavy hit, and the whole screen jolts.
          if (big) {
            this.panels[event.target === 'p1' ? 'p2' : 'p1'].react('happy', 800);
            this.cameras.main.shake(170 * this.speed, 0.005);
          }
        }
        this.addLog(line, event.target === HUMAN ? COLORS.damage : COLORS.text);
        return this.pause(450);
      }

      case 'shield_gained':
        this.models[event.player].shield = event.shield;
        this.renderPanels();
        this.panels[event.player].float(`+${event.amount} shield`, COLORS.shield);
        this.panels[event.player].shieldUp();
        this.addLog(line, COLORS.shield);
        playSfx('shieldUp');
        return this.pause(300);

      case 'healed':
        this.models[event.player].health = event.health;
        this.renderPanels();
        this.panels[event.player].float(`+${event.amount}`, COLORS.heal, 0, 'damage');
        this.panels[event.player].healed();
        this.addLog(line, COLORS.heal);
        playSfx('heal');
        return this.pause(300);

      case 'poison_applied':
        this.models[event.target].poison = event.poison;
        this.renderPanels();
        this.panels[event.target].float(`+${event.amount} poison`, COLORS.poison);
        this.panels[event.target].poisonedBy();
        this.addLog(line, COLORS.poison);
        playSfx('poison');
        return this.pause(300);

      case 'poison_cleansed':
        this.models[event.player].poison = event.poison;
        this.renderPanels();
        this.panels[event.player].float(event.amount === 0 ? 'no poison' : `-${event.amount} poison`, COLORS.heal);
        this.addLog(line, COLORS.heal);
        if (event.amount > 0) playSfx('heal');
        return this.pause(300);

      case 'poison_ticked': {
        const m = this.models[event.player];
        m.health = event.health;
        m.poison = event.poison;
        this.renderPanels();
        this.panels[event.player].float(`-${event.damage} poison`, COLORS.poison, 0, 'damage');
        this.panels[event.player].poisonTick();
        this.addLog(line, COLORS.poison);
        playSfx('poisonTick');
        return this.pause(500);
      }

      case 'hand_discarded': {
        const m = this.models[event.player];
        m.handCount = 0;
        m.discardCount += event.cards.length;
        this.renderPanels();
        this.addLog(line, COLORS.mutedText);
        return event.player === HUMAN ? this.discardHand() : this.pause(150);
      }

      case 'turn_ended':
        return Promise.resolve();

      case 'battle_ended':
        this.clearPlayZone();
        this.addLog(line, COLORS.gold);
        this.showResult(event.result);
        return Promise.resolve();

      default:
        return assertNever(event, 'event');
    }
  }

  settle(view: PlayerView, playable: ReadonlySet<number>, canAct: boolean): void {
    this.syncModels(view);
    this.powerRows.p1.sync(view.self.powers);
    this.powerRows.p2.sync(view.opponent.powers);
    this.syncHand(view.self.hand);
    this.canAct = canAct;
    for (const card of this.hand) card.setPlayable(!canAct || playable.has(card.instance.instanceId));
    this.endTurnButton.setEnabled(canAct);
    if (view.result === null) {
      this.panels.p1.setActive(view.activePlayer === 'p1');
      this.panels.p2.setActive(view.activePlayer === 'p2');
    }
  }

  lock(): void {
    this.canAct = false;
    this.endTurnButton.setEnabled(false);
  }

  rejected(message: string): void {
    this.addLog(message, COLORS.warning);
    playSfx('deny');
    this.lastClicked?.shake();
  }

  // ---- Input ---------------------------------------------------------------

  private onKey(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (this.resultShown) {
      if (this.setup.cup) {
        if (['m', 'escape', 'enter', ' '].includes(key)) this.leave();
        return;
      }
      if (key === 'r' || key === 'enter' || key === ' ') this.rematch(randomSeed(), true);
      else if (key === 's') this.rematch(this.setup.seed, false);
      else if (key === 'm' || key === 'escape') this.leave();
      return;
    }
    if (key === ' ' || key === 'enter') {
      event.preventDefault();
      void this.controller.endTurn();
    } else if (/^[1-9]$/.test(key)) {
      const card = this.hand[Number(key) - 1];
      if (card !== undefined) this.onCardClicked(card);
    } else if (key === 'c') {
      this.copyReplay();
    } else if (key === 'f') {
      const fast = this.speed === 1;
      setSettings({ ...getSettings(), fastAnimations: fast });
      this.speed = fast ? FAST_SPEED : 1;
      this.addLog(this.speed === 1 ? 'Normal speed.' : 'Fast animations.', COLORS.mutedText);
    } else if (key === 'escape') {
      this.leave();
    }
  }

  private onCardClicked(card: CardView): void {
    if (!this.canAct) return;
    this.lastClicked = card;
    void this.controller.playCard(card.instance.instanceId);
  }

  private copyReplay(): void {
    const json = JSON.stringify(this.controller.replay());
    navigator.clipboard.writeText(json).then(
      () => {
        this.addLog('Replay copied to the clipboard.', COLORS.gold);
      },
      () => {
        console.log(json);
        this.addLog('Could not reach the clipboard; the replay is in the browser console.', COLORS.warning);
      },
    );
  }

  /** A fresh seed can be a real match again; the same seed is always practice. */
  private rematch(seed: number, freshSeed: boolean): void {
    const next: MatchSetup = { ...this.setup, seed, mode: matchMode(this.setup, freshSeed) };
    this.scene.restart(next);
  }

  private modeLine(): string {
    if (this.setup.cup) return "Beginner's Cup";
    const { mode } = this.setup;
    if (mode.kind === 'practice') return 'Practice: no rewards';
    return this.matchId === null ? 'Practice: no rewards' : 'Real match: coins and unlocks';
  }

  /** Pays a finished real match once (GDD §7) and returns what it paid, or null for practice. */
  private payReward(result: BattleResult): MatchReward | null {
    if (this.matchId === null) return null;
    const outcome: MatchOutcome = result.kind === 'draw' ? 'draw' : result.winner === HUMAN ? 'win' : 'loss';
    const settled = settleMatch(getProfile(), this.matchId, outcome);
    this.matchId = null;
    if (!settled.ok) return null;
    setProfile(settled.profile);
    return settled.reward;
  }

  /** The reward lines for the results screen. */
  private rewardLines(reward: MatchReward | null): { text: string; color: string }[] {
    const { mode } = this.setup;
    if (reward === null) {
      const why = mode.kind === 'practice' ? PRACTICE_REASON_TEXT[mode.reason] : 'the match could not be recorded';
      return [{ text: `Practice match: no coins or unlocks (${why}).`, color: COLORS.mutedText }];
    }
    const lines: { text: string; color: string }[] = [];
    const parts = [`${reward.baseCoins} for the ${reward.outcome === 'win' ? 'win' : reward.outcome === 'loss' ? 'loss' : 'draw'}`];
    if (reward.firstWinBonus > 0) parts.push(`${reward.firstWinBonus} first-win bonus`);
    lines.push({ text: `+${reward.coins} coins (${parts.join(', ')}). You have ${getProfile().coins}.`, color: COLORS.gold });
    if (reward.championDefeated) {
      lines.push({ text: `You beat ${this.setup.rival.name}, the champion! Keep collecting and playing.`, color: COLORS.heal });
    }
    if (reward.unlocked !== null) {
      const name = RIVALS.find((r) => r.id === reward.unlocked)?.name ?? reward.unlocked;
      lines.push({ text: `${name} is now unlocked.`, color: COLORS.heal });
    }
    if (getProfile().coins >= ECONOMY.packPrice) lines.push({ text: `Enough coins for a booster (${ECONOMY.packPrice}): buy one in the computer's Shop.`, color: COLORS.mutedText });
    return lines;
  }

  /** Back to the room next to the computer for a duel started there, otherwise to the dev menu with its choices. */
  private leave(): void {
    if (this.setup.cup) {
      this.scene.start(SCENE_KEYS.cup, {});
      return;
    }
    if (this.setup.fromRoom === true) {
      const data: RoomSceneData = { spot: 'computer' };
      this.scene.start(SCENE_KEYS.room, data);
      return;
    }
    const data: MenuSceneData = { playerDeckId: this.setup.playerDeck.id, rivalId: this.setup.rival.id, rivalDeckId: this.setup.rivalDeck.id };
    this.scene.start(SCENE_KEYS.menu, data);
  }

  // ---- Drawing helpers -----------------------------------------------------

  private pause(ms: number): Promise<void> {
    return waitAsync(this, ms * this.speed);
  }

  private addLog(line: string | null, color: string = COLORS.text): void {
    if (line !== null) this.log.add(line, color);
  }

  private renderPanels(): void {
    this.panels.p1.render(this.models.p1);
    this.panels.p2.render(this.models.p2);
  }

  /** The second player's first-turn bonus as a sentence, or null when the rules give none. */
  private secondPlayerBonus(second: PlayerId): string | null {
    const rules = this.controller.view()?.rules;
    if (rules === undefined) return null;
    const parts = [
      rules.secondPlayerExtraCards > 0 ? `+${rules.secondPlayerExtraCards} card${rules.secondPlayerExtraCards === 1 ? '' : 's'}` : null,
      rules.secondPlayerExtraEnergy > 0 ? `+${rules.secondPlayerExtraEnergy} energy` : null,
    ].filter((p) => p !== null);
    if (parts.length === 0) return null;
    return second === HUMAN
      ? `You get ${parts.join(' and ')} on your first turn.`
      : `${this.names[second]} gets ${parts.join(' and ')} on their first turn.`;
  }

  private async banner(text: string, subtitle: string | null = null, holdMs = 350): Promise<void> {
    const { x, y } = BATTLE_LAYOUT.playZone;
    const label = addText(this, x, y, text, { fontFamily: FONT_FAMILY, fontSize: '34px', color: COLORS.gold, fontStyle: 'bold', stroke: '#1b1726', strokeThickness: 6 })
      .setOrigin(0.5, 0.5)
      .setDepth(250);
    const parts: Phaser.GameObjects.Text[] = [label];
    if (subtitle !== null) {
      label.setY(y - 18);
      parts.push(
        addText(this, x, y + 22, subtitle, { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.text, fontStyle: 'bold', stroke: '#1b1726', strokeThickness: 5 })
          .setOrigin(0.5, 0.5)
          .setDepth(250),
      );
    }
    for (const part of parts) part.setAlpha(0);
    await tweenAsync(this, { targets: parts, alpha: 1, duration: 180 * this.speed });
    await this.pause(holdMs);
    await tweenAsync(this, { targets: parts, alpha: 0, duration: 180 * this.speed });
    for (const part of parts) part.destroy();
  }

  private makeCard(instance: CardInstance, x: number, y: number): CardView {
    const definition = CARD_DEFINITIONS[instance.cardId];
    if (definition === undefined) throw new Error(`No definition for ${instance.cardId}`);
    const card = new CardView(this, x, y, instance, definition).setDepth(10);
    return card;
  }

  private addToHand(instance: CardInstance, x: number, y: number): CardView {
    const card = this.makeCard(instance, x, y);
    card.enableInput(() => {
      this.onCardClicked(card);
    }, BATTLE_LAYOUT.hand.hoverLift);
    this.hand.push(card);
    return card;
  }

  private async drawToHand(instance: CardInstance): Promise<void> {
    const from = this.panels.p1.pilePoint;
    const card = this.addToHand(instance, from.x, from.y).setScale(0.3).setAlpha(0);
    this.layoutHand(false, card);
    await tweenAsync(this, { targets: card, x: card.home.x, y: card.home.y, scale: 1, alpha: 1, duration: 170 * this.speed, ease: 'Cubic.easeOut' });
  }

  /** Spreads the hand across the bottom of the screen, overlapping cards if there are many. */
  private layoutHand(animate: boolean, skip?: CardView): void {
    const { left, right, top } = BATTLE_LAYOUT.hand;
    const n = this.hand.length;
    const space = right - left;
    const step = n > 1 ? Math.min(CARD_WIDTH + 12, (space - CARD_WIDTH) / (n - 1)) : 0;
    const total = CARD_WIDTH + step * (n - 1);
    const start = Math.round(left + (space - total) / 2);
    this.hand.forEach((card, i) => {
      card.home = { x: Math.round(start + i * step), y: top };
      if (card === skip) return;
      if (animate) this.tweens.add({ targets: card, x: card.home.x, y: card.home.y, duration: 150 * this.speed });
      else card.setPosition(card.home.x, card.home.y);
    });
  }

  private async showPlayed(owner: PlayerId, instance: CardInstance, to: { x: number; y: number }): Promise<void> {
    this.clearPlayZone();
    let card: CardView;
    const index = this.hand.findIndex((c) => c.instance.instanceId === instance.instanceId);
    const fromHand = owner === HUMAN ? this.hand[index] : undefined;
    if (fromHand !== undefined) {
      this.hand.splice(index, 1);
      fromHand.disableInput();
      card = fromHand;
      this.layoutHand(true);
    } else {
      const from = this.panels[owner].pilePoint;
      card = this.makeCard(instance, from.x, from.y).setScale(0.4);
    }
    card.setDepth(100);
    this.shownCard = { view: card, to };
    const { x, y } = BATTLE_LAYOUT.playZone;
    await tweenAsync(this, { targets: card, x: x - CARD_WIDTH / 2, y: y - CARD_HEIGHT / 2, scale: 1, alpha: 1, duration: 260 * this.speed, ease: 'Cubic.easeOut' });
    await this.pause(250);
  }

  /** Sends the card in the play zone off to its owner's discard pile. */
  private clearPlayZone(): void {
    if (this.shownCard === null) return;
    const { view, to } = this.shownCard;
    this.shownCard = null;
    this.tweens.add({ targets: view, x: to.x, y: to.y, scale: 0.2, alpha: 0, duration: 220 * this.speed, onComplete: () => { view.destroy(); } });
  }

  private async discardHand(): Promise<void> {
    const to = this.panels.p1.pilePoint;
    const leaving = this.hand;
    this.hand = [];
    for (const card of leaving) card.disableInput();
    await Promise.all(
      leaving.map((card, i) =>
        tweenAsync(this, { targets: card, x: to.x, y: to.y, scale: 0.2, alpha: 0, delay: i * 30 * this.speed, duration: 220 * this.speed }).then(() => {
          card.destroy();
        }),
      ),
    );
  }

  /**
   * After events stop, the panels are checked against the engine's view. The
   * two should always agree; if they do not, the view wins and a warning is
   * logged in development so the presentation bug can be fixed.
   */
  private syncModels(view: PlayerView): void {
    const fromView = (side: PlayerView['self'] | PlayerView['opponent']): SideModel => ({
      health: side.health,
      maxHealth: side.maxHealth,
      shield: side.shield,
      energy: side.energy,
      maxEnergy: side.maxEnergy,
      poison: side.poison,
      handCount: side.handCount,
      drawCount: side.drawPileCount,
      discardCount: side.discardPile.length,
      powersCount: side.powers.length,
    });
    const truth = { p1: fromView(view.self), p2: fromView(view.opponent) };
    for (const id of ['p1', 'p2'] as const) {
      if (import.meta.env.DEV && JSON.stringify(truth[id]) !== JSON.stringify(this.models[id])) {
        console.warn(`Battle display drifted from the engine for ${id}`, { shown: this.models[id], engine: truth[id] });
      }
    }
    this.models = truth;
    this.renderPanels();
  }

  private syncHand(cards: readonly CardInstance[]): void {
    const shown = this.hand.map((c) => c.instance.instanceId).join();
    const truth = cards.map((c) => c.instanceId).join();
    if (shown === truth) return;
    if (import.meta.env.DEV) console.warn('Hand display drifted from the engine', { shown, engine: truth });
    for (const card of this.hand) card.destroy();
    this.hand = [];
    for (const instance of cards) this.addToHand(instance, 0, 0);
    this.layoutHand(false);
  }

  /** A won duel pops its title in under confetti (the champion gets sparkles too); a loss sinks in. */
  private animateResult(heading: Phaser.GameObjects.Text, won: boolean, champion: boolean, depth: number): void {
    const { y } = heading;
    if (!won) {
      heading.setAlpha(0).setY(y - 24);
      this.tweens.add({ targets: heading, alpha: 1, y, duration: 600, ease: 'Bounce.easeOut' });
      return;
    }
    heading.setScale(0.3);
    this.tweens.add({ targets: heading, scale: 1, duration: 420, ease: 'Back.easeOut' });
    const colors = [hexColor(COLORS.gold), hexColor(COLORS.heal), hexColor(COLORS.shield), hexColor(COLORS.poison), hexColor(COLORS.damage)];
    confetti(this, GAME_WIDTH, GAME_HEIGHT, { color: colors, count: champion ? 90 : 50, depth: depth + 0.5 });
    const gold = hexColor(COLORS.gold);
    sparkleRing(this, heading.x, heading.y, heading.width + 40, heading.height + 24, { color: gold, count: champion ? 14 : 8, scale: champion ? 4 : 3, delay: 250, depth: depth + 3 });
    if (champion) {
      this.time.delayedCall(900, () => {
        sparkleRing(this, heading.x, heading.y, heading.width + 90, heading.height + 60, { color: 0xffffff, count: 16, scale: 3, depth: depth + 3 });
      });
    }
  }

  private showResult(result: BattleResult): void {
    this.resultShown = true;
    this.lock();
    const reward = this.payReward(result);
    playSfx(reward?.championDefeated === true ? 'champion' : result.kind === 'victory' && result.winner === HUMAN ? 'victory' : 'defeat');
    // Coins land after the jingle.
    if (reward !== null && reward.coins > 0) this.time.delayedCall(900, () => { playSfx('coin'); });
    const title = reward?.championDefeated === true ? 'Champion!' : result.kind === 'draw' ? 'Draw' : result.winner === HUMAN ? 'Victory!' : 'Defeat';
    const won = result.kind === 'victory' && result.winner === HUMAN;
    // The portraits keep the result on their faces: the winner beams, the loser winces.
    if (result.kind === 'draw') {
      this.panels.p1.lockMood('worried');
      this.panels.p2.lockMood('worried');
    } else {
      this.panels[result.winner].lockMood('happy');
      this.panels[result.winner === 'p1' ? 'p2' : 'p1'].lockMood('hurt');
    }
    const detail =
      result.kind === 'draw'
        ? 'Nobody won this one.'
        : result.winner === HUMAN
          ? `You beat ${this.setup.rival.name}.`
          : `${this.setup.rival.name} wins this round.`;
    const depth = 300;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.overlay, 0.75).setOrigin(0, 0).setDepth(depth).setInteractive();
    // A solid panel keeps the result and reward lines readable over the board.
    this.add.rectangle(GAME_WIDTH / 2, 345, 840, 400, COLORS.background, 0.97).setStrokeStyle(2, COLORS.panel).setDepth(depth);
    const heading = addText(this, GAME_WIDTH / 2, 200, title, { fontFamily: FONT_FAMILY, fontSize: '56px', color: COLORS.gold, fontStyle: 'bold' })
      .setOrigin(0.5, 0.5)
      .setDepth(depth + 1);
    this.animateResult(heading, won, reward?.championDefeated === true, depth);
    addText(this, GAME_WIDTH / 2, 262, `${detail}\nTurn ${this.turn} · Seed ${this.setup.seed}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: COLORS.text,
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5, 0)
      .setDepth(depth + 1);
    if (this.setup.cup) {
      const outcome = result.kind === 'draw' ? 'draw' : won ? 'win' : 'loss';
      const next = finishRound(cupState(), this.setup.seed, outcome);
      const saved = saveCup(next);
      const message = pendingPicks(next) ? 'Pick one card from each of two packs.' : 'Cup complete! Choose your prizes.';
      addText(this, GAME_WIDTH / 2, 344, saved ? message : CUP_ERROR, {
        fontFamily: FONT_FAMILY, fontSize: '18px', color: saved ? COLORS.gold : COLORS.warning,
      }).setOrigin(0.5, 0).setDepth(depth + 1);
      new Button(this, { x: 490, y: 450, width: 300, height: 56 }, 'Back to Cup (Enter)', () => {
        this.leave();
      }).setDepth(depth + 2);
      return;
    }
    this.rewardLines(reward).forEach((line, i) => {
      addText(this, GAME_WIDTH / 2, 328 + i * 26, line.text, { fontFamily: FONT_FAMILY, fontSize: '17px', color: line.color, align: 'center' })
        .setOrigin(0.5, 0)
        .setDepth(depth + 1);
    });
    const y = 450;
    new Button(this, { x: GAME_WIDTH / 2 - 395, y, width: 250, height: 56 }, 'Rematch (R)', () => {
      this.rematch(randomSeed(), true);
    }).setDepth(depth + 2);
    new Button(this, { x: GAME_WIDTH / 2 - 125, y, width: 250, height: 56 }, 'Same seed (S)', () => {
      this.rematch(this.setup.seed, false);
    }).setDepth(depth + 2);
    addText(this, GAME_WIDTH / 2, y + 64, 'A same-seed rematch is practice: no rewards.', { fontFamily: FONT_FAMILY, fontSize: '12px', color: COLORS.mutedText })
      .setOrigin(0.5, 0)
      .setDepth(depth + 1);
    new Button(this, { x: GAME_WIDTH / 2 + 145, y, width: 250, height: 56 }, this.setup.fromRoom === true ? 'Back to room (M)' : 'Decks (M)', () => {
      this.leave();
    }).setDepth(depth + 2);
  }
}
