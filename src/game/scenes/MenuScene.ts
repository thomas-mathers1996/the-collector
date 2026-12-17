import Phaser from 'phaser';
import { CARD_BY_ID, CARDS } from '../../content/cards';
import { DECKS, type DeckDefinition } from '../../content/decks';
import { MAX, RIVALS, type RivalDefinition } from '../../content/rivals';
import {
  activeDeckProblems,
  describePlayerDeckProblem,
  ECONOMY,
  grantCoins,
  grantPacks,
  isChampionDefeated,
  isRivalUnlocked,
  PRESET_RANDOM_CARDS,
  profileStats,
  rivalLadder,
  unlockAllRivals,
  type CollectionPreset,
  type Profile,
} from '../../meta';
import { findDeck, findPlayerDeck, MY_DECK_ID, myDeck, newMatch, randomSeed, type MatchSetup } from '../battle/matchSetup';
import { COLORS, FONT_FAMILY, GAME_WIDTH, PORTRAIT_SIZE } from '../layout';
import { applyPreset, getProfile, lastLoad, setProfile } from '../profileStore';
import { Button } from '../ui/Button';
import { DIFFICULTY_LABEL } from '../ui/labels';
import { addText, fitText, setTextSize } from '../ui/text';
import type { BinderSceneData } from './BinderScene';
import type { DeckbuilderSceneData } from './DeckbuilderScene';
import type { ComputerSceneData } from './ComputerScene';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';

export interface MenuSceneData {
  playerDeckId?: string;
  rivalId?: string;
  rivalDeckId?: string;
  /** A message to show when the menu opens (after a preset, for example). */
  notice?: { text: string; color: string };
}

const LEFT = 60;
const COLUMN_WIDTH = 290;
const COLUMN_GAP = 30;
const PANEL = { x: 700, y: 128, width: 540, height: 462 };
const DECK_TOP = 252;
const DECK_STEP = 33;
const DECK_BUTTON_HEIGHT = 30;

const DEV_COINS = 500;
const DEV_PACKS = 5;
const DEV_BUTTON = { width: 104, height: 28, step: 112 } as const;

const PRESETS: readonly { preset: CollectionPreset; label: string }[] = [
  { preset: 'starter', label: 'Starter' },
  { preset: 'all', label: 'All ×3' },
  { preset: 'random', label: `Random +${PRESET_RANDOM_CARDS}` },
];

/**
 * The dev menu (backtick in the room; it was the main menu until Phase 5): pick a rival, your deck and the
 * rival's deck, then start a duel. "My deck" is the saved deck from the
 * deckbuilder, and is refused if it is not ready. A stats bar shows coins,
 * boosters, the collection and the record; rivals unlock in ladder order
 * (GDD §6) and a locked rival cannot be picked, even for practice. Beating
 * the champion shows a banner, and play continues. Dev buttons along the top
 * set the collection, add coins and boosters, and unlock every rival.
 */
export class MenuScene extends Phaser.Scene {
  private playerDecks: DeckDefinition[] = [];
  private playerDeck: DeckDefinition = myDeck();
  private rival: RivalDefinition = MAX;
  private rivalDeck: DeckDefinition = MAX.deck;
  private pendingPreset: CollectionPreset | null = null;
  private openingNotice: MenuSceneData['notice'] = undefined;
  private rivalButtons: Button[] = [];
  private playerDeckButtons: Button[] = [];
  private rivalDeckButtons: Button[] = [];
  private presetButtons: Button[] = [];
  private rivalDeckHeading!: Phaser.GameObjects.Text;
  private statsText!: Phaser.GameObjects.Text;
  private championBanner!: Phaser.GameObjects.Text;
  private portrait!: Phaser.GameObjects.Image;
  private intro!: Phaser.GameObjects.Text;
  private details!: Phaser.GameObjects.Text;
  private notice!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENE_KEYS.menu);
  }

  init(data: MenuSceneData): void {
    this.playerDecks = [myDeck(), ...DECKS];
    this.playerDeck = this.findOwnDeck(data.playerDeckId ?? MY_DECK_ID);
    const asked = RIVALS.find((r) => r.id === data.rivalId);
    // A locked rival cannot be picked, even when handed back by another scene.
    this.rival = asked !== undefined && isRivalUnlocked(getProfile(), asked.id) ? asked : MAX;
    this.rivalDeck = findDeck(data.rivalDeckId ?? null, this.rival.deck);
    this.pendingPreset = null;
    this.openingNotice = data.notice;
    this.rivalButtons = [];
    this.playerDeckButtons = [];
    this.rivalDeckButtons = [];
    this.presetButtons = [];
  }

  create(): void {
    // The dev menu (with its coin and unlock cheats) is for development builds only: in a release build
    // the backtick key in the room lands straight back in the room (tech health review F5).
    if (!import.meta.env.DEV) {
      this.scene.start(SCENE_KEYS.room, {});
      return;
    }
    this.cameras.main.setBackgroundColor(COLORS.background);
    addText(this, GAME_WIDTH / 2, 30, 'The Collector', { fontFamily: FONT_FAMILY, fontSize: '40px', color: COLORS.gold, fontStyle: 'bold' })
      .setOrigin(0.5, 0);
    this.statsText = addText(this, GAME_WIDTH / 2, 80, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text }).setOrigin(0.5, 0);
    this.championBanner = addText(this, GAME_WIDTH / 2, 104, '', { fontFamily: FONT_FAMILY, fontSize: '15px', color: COLORS.gold, fontStyle: 'bold' }).setOrigin(0.5, 0);

    addText(this, LEFT, 16, 'Dev collection (replaces your cards)', { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.mutedText });
    PRESETS.forEach(({ preset, label }, i) => {
      this.presetButtons.push(
        new Button(this, { x: LEFT + i * DEV_BUTTON.step, y: 38, width: DEV_BUTTON.width, height: DEV_BUTTON.height }, label, () => {
          this.pickPreset(preset);
        }, 13),
      );
    });
    this.addDevProgressButtons();
    new Button(this, { x: 1060, y: 670, width: 160, height: 36 }, 'Combat Lab', () => {
      window.location.assign('./src/game/lab/');
    }, 16);

    this.heading(LEFT, 128, 'Rival');
    const rivalWidth = (2 * COLUMN_WIDTH + COLUMN_GAP - (RIVALS.length - 1) * 10) / RIVALS.length;
    RIVALS.forEach((rival, i) => {
      this.rivalButtons.push(
        new Button(this, { x: LEFT + i * (rivalWidth + 10), y: 156, width: rivalWidth, height: 52 }, rival.name, () => {
          this.pickRival(rival);
        }, 14),
      );
    });

    const rightColumn = LEFT + COLUMN_WIDTH + COLUMN_GAP;
    this.heading(LEFT, 222, 'Your deck');
    this.rivalDeckHeading = this.heading(rightColumn, 222, '');
    this.playerDecks.forEach((deck, i) => {
      this.playerDeckButtons.push(
        new Button(this, { x: LEFT, y: DECK_TOP + i * DECK_STEP, width: COLUMN_WIDTH, height: DECK_BUTTON_HEIGHT }, deck.name, () => {
          this.playerDeck = deck;
          this.refresh();
        }, 16),
      );
    });
    DECKS.forEach((deck, i) => {
      this.rivalDeckButtons.push(
        new Button(this, { x: rightColumn, y: DECK_TOP + i * DECK_STEP, width: COLUMN_WIDTH, height: DECK_BUTTON_HEIGHT }, deck.name, () => {
          this.rivalDeck = deck;
          this.refresh();
        }, 16),
      );
    });

    this.add.rectangle(PANEL.x, PANEL.y, PANEL.width, PANEL.height, COLORS.panel).setOrigin(0, 0).setStrokeStyle(2, COLORS.panelEdge);
    this.portrait = this.add.image(PANEL.x + 20 + PORTRAIT_SIZE / 2, PANEL.y + 16 + PORTRAIT_SIZE / 2, TEXTURE_KEYS.portrait(this.rival.id));
    this.intro = addText(this, PANEL.x + 120, PANEL.y + 16, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '15px',
      color: COLORS.text,
      lineSpacing: 4,
      wordWrap: { width: PANEL.width - 140 },
    });
    this.details = addText(this, PANEL.x + 20, PANEL.y + 112, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '14px',
      color: COLORS.text,
      lineSpacing: 4,
      wordWrap: { width: PANEL.width - 40 },
    });
    this.notice = addText(this, LEFT, 593, '', { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.warning });

    new Button(this, { x: LEFT, y: 612, width: 255, height: 60 }, 'Start duel  (Enter)', () => {
      this.startDuel();
    }, 22);
    new Button(this, { x: LEFT + 265, y: 612, width: 110, height: 60 }, 'Deck (D)', () => {
      this.openDeckbuilder();
    }, 18);
    new Button(this, { x: LEFT + 385, y: 612, width: 110, height: 60 }, 'Binder (B)', () => {
      this.openBinder();
    }, 18);
    new Button(this, { x: LEFT + 505, y: 612, width: 110, height: 60 }, 'Shop (S)', () => {
      this.openShop();
    }, 18);
    addText(this, PANEL.x, 606, '1-4: rival   Up/Down: your deck   Left/Right: rival\'s deck\nD: deckbuilder   B: binder   S: shop   Esc: back to the room\n?seed=123 in the URL replays a seed.', {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.mutedText,
      lineSpacing: 6,
    });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKey(event.key);
    });

    const load = lastLoad();
    if (load.status === 'upgraded') {
      // Only a Phase 3 (version 1) save gets the new player's free booster.
      this.setNotice(`Your save was updated for this version.${load.upgradedFrom === 1 ? ' You have a free booster to open.' : ''}`, COLORS.gold);
    }
    if (load.status === 'repaired') this.setNotice('Your save had cards this version does not know; they were removed.', COLORS.warning);
    if (load.status === 'unreadable') this.setNotice('Your save could not be read, so you start fresh. A copy of it was kept.', COLORS.damage);
    if (this.openingNotice !== undefined) this.setNotice(this.openingNotice.text, this.openingNotice.color);
    else if (load.status === 'loaded' || load.status === 'new') this.remindBoosters();
    this.refresh();
  }

  /** Dev aids (Phase 4 plan): coins, boosters and every rival, for testing the economy. */
  private addDevProgressButtons(): void {
    const left = GAME_WIDTH - LEFT - 2 * DEV_BUTTON.step - DEV_BUTTON.width;
    addText(this, left, 16, 'Dev progress', { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.mutedText });
    const actions: readonly { label: string; apply: (profile: Profile) => Profile; notice: string }[] = [
      { label: `+${DEV_COINS} coins`, apply: (p) => grantCoins(p, DEV_COINS), notice: `Added ${DEV_COINS} coins (dev).` },
      { label: `+${DEV_PACKS} boosters`, apply: (p) => grantPacks(p, DEV_PACKS), notice: `Added ${DEV_PACKS} boosters (dev). Press S to open them.` },
      { label: 'Unlock all', apply: (p) => unlockAllRivals(p), notice: 'Every rival is unlocked (dev).' },
    ];
    actions.forEach(({ label, apply, notice }, i) => {
      new Button(this, { x: left + i * DEV_BUTTON.step, y: 38, width: DEV_BUTTON.width, height: DEV_BUTTON.height }, label, () => {
        setProfile(apply(getProfile()));
        this.pendingPreset = null;
        this.setNotice(notice, COLORS.heal);
        this.refresh();
      }, 13);
    });
  }

  private onKey(key: string): void {
    const picked = RIVALS[Number.parseInt(key, 10) - 1];
    if (picked !== undefined) {
      this.pickRival(picked);
      return;
    }
    switch (key) {
      case 'Enter':
      case ' ':
        this.startDuel();
        return;
      case 'b':
      case 'B':
        this.openBinder();
        return;
      case 'd':
      case 'D':
        this.openDeckbuilder();
        return;
      case 's':
      case 'S':
        this.openShop();
        return;
      case 'Escape':
        this.scene.start(SCENE_KEYS.room, {});
        return;
      case 'ArrowUp':
        this.playerDeck = cycle(this.playerDecks, this.playerDeck, -1);
        break;
      case 'ArrowDown':
        this.playerDeck = cycle(this.playerDecks, this.playerDeck, 1);
        break;
      case 'ArrowLeft':
        this.rivalDeck = cycle(DECKS, this.rivalDeck, -1);
        break;
      case 'ArrowRight':
        this.rivalDeck = cycle(DECKS, this.rivalDeck, 1);
        break;
      default:
        return;
    }
    this.refresh();
  }

  private heading(x: number, y: number, text: string): Phaser.GameObjects.Text {
    return addText(this, x, y, text, { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.gold, fontStyle: 'bold' });
  }

  private findOwnDeck(id: string): DeckDefinition {
    return this.playerDecks.find((d) => d.id === id) ?? findPlayerDeck(id, myDeck());
  }

  /** Picking a rival also gives them their own deck; the deck column can still override it. A locked rival is refused. */
  private pickRival(rival: RivalDefinition): void {
    const step = rivalLadder(getProfile()).find((s) => s.rival.id === rival.id);
    if (step !== undefined && !step.unlocked) {
      this.setNotice(`${rival.name} is locked. Beat ${step.unlockedBy?.name ?? 'the rival before them'} in a real match (My deck against their own deck) to unlock them.`, COLORS.warning);
      return;
    }
    this.rival = rival;
    this.rivalDeck = rival.deck;
    this.refresh();
  }

  /** A preset replaces the whole collection, so it takes a second click to confirm. */
  private pickPreset(preset: CollectionPreset): void {
    const label = PRESETS.find((p) => p.preset === preset)?.label ?? preset;
    if (this.pendingPreset !== preset) {
      this.pendingPreset = preset;
      this.setNotice(`Click "${label}" again to replace your collection and deck with it.`, COLORS.warning);
      return;
    }
    const seed = randomSeed();
    applyPreset(preset, seed);
    this.pendingPreset = null;
    // My deck now holds the new starter deck, so rebuild the scene around it.
    const notice = { text: `Collection set to "${label}"${preset === 'random' ? ` (seed ${seed})` : ''}. My deck is the starter deck again.`, color: COLORS.heal };
    const data: MenuSceneData = { ...this.choices(), playerDeckId: MY_DECK_ID, notice };
    this.scene.restart(data);
  }

  private remindBoosters(): void {
    const packs = getProfile().unopenedPacks;
    if (packs > 0) this.setNotice(`You have ${packs === 1 ? 'a booster' : `${packs} boosters`} to open at the desk in the room.`, COLORS.gold);
  }

  private setNotice(text: string, color: string): void {
    this.notice.setText(text).setColor(color);
  }

  private myDeckProblems(): string[] {
    return activeDeckProblems(getProfile()).map((p) => describePlayerDeckProblem(p, CARDS));
  }

  private refresh(): void {
    const profile = getProfile();
    const stats = profileStats(profile);
    this.statsText.setText(
      `Coins ${stats.coins}   ·   Boosters ${stats.unopenedPacks}   ·   Cards ${stats.distinctCards} of ${stats.catalogSize} (${stats.totalCopies} copies)   ·   Record ${stats.wins}W ${stats.losses}L`,
    );
    this.championBanner.setText(isChampionDefeated(profile) ? `Champion defeated! You beat ${RIVALS[RIVALS.length - 1]?.name ?? 'the champion'}. Keep collecting and duelling.` : '');
    PRESETS.forEach(({ preset }, i) => this.presetButtons[i]?.setSelected(preset === this.pendingPreset));
    rivalLadder(profile).forEach(({ rival, unlocked, record, unlockedBy }, i) => {
      const button = this.rivalButtons[i];
      const played = record.wins + record.losses > 0 ? `  ${record.wins}W ${record.losses}L` : '';
      const second = unlocked ? `${DIFFICULTY_LABEL[rival.difficulty]}${played}` : `Locked: beat ${unlockedBy?.name ?? '?'}`;
      button?.setText(`${rival.name}\n${second}`);
      button?.setEnabled(unlocked).setSelected(rival === this.rival);
    });
    const myProblems = this.myDeckProblems();
    this.playerDecks.forEach((deck, i) => {
      const button = this.playerDeckButtons[i];
      button?.setSelected(deck.id === this.playerDeck.id);
      if (deck.id === MY_DECK_ID) button?.setText(myProblems.length === 0 ? 'My deck' : 'My deck (not ready)');
    });
    DECKS.forEach((deck, i) => this.rivalDeckButtons[i]?.setSelected(deck === this.rivalDeck));
    this.rivalDeckHeading.setText(`${this.rival.name}'s deck`);
    this.portrait.setTexture(TEXTURE_KEYS.portrait(this.rival.id));
    const record = rivalLadder(profile).find((s) => s.rival.id === this.rival.id)?.record ?? { wins: 0, losses: 0 };
    const bonus = record.wins === 0 ? `  First win: +${ECONOMY.firstWinBonus} bonus.` : '';
    this.intro.setText(`${this.rival.name}  (${DIFFICULTY_LABEL[this.rival.difficulty]})   Record ${record.wins}W ${record.losses}L.${bonus}\n${this.rival.intro}`);

    const yours = describeDeck('You', this.playerDeck);
    if (this.playerDeck.id === MY_DECK_ID && myProblems.length > 0) yours.splice(1, 0, ...myProblems.map((p) => `  Not ready: ${p}`));
    setTextSize(this.details, 14);
    this.details.setText([...yours, '', ...describeDeck(this.rival.name, this.rivalDeck)].join('\n'));
    // Two long card lists can run past the panel, so the text shrinks to stay inside it.
    fitText(this.details, PANEL.width - 40, PANEL.y + PANEL.height - 12 - this.details.y, 10);
  }

  /** The menu's choices, so the binder and deckbuilder can hand them back. */
  private choices(): MenuSceneData {
    return { playerDeckId: this.playerDeck.id, rivalId: this.rival.id, rivalDeckId: this.rivalDeck.id };
  }

  private openBinder(): void {
    const data: BinderSceneData = { menu: this.choices() };
    this.scene.start(SCENE_KEYS.binder, data);
  }

  private openDeckbuilder(): void {
    const data: DeckbuilderSceneData = { menu: this.choices() };
    this.scene.start(SCENE_KEYS.deckbuilder, data);
  }

  /** The computer's Shop app (the dev menu's own shop screen was retired; tech health review F4). Esc there returns to the room. */
  private openShop(): void {
    const data: ComputerSceneData = { app: 'shop' };
    this.scene.start(SCENE_KEYS.computer, data);
  }

  /** GDD §5: an incomplete or illegal deck is refused before the duel starts. */
  private startDuel(): void {
    if (this.playerDeck.id === MY_DECK_ID) {
      const problems = this.myDeckProblems();
      if (problems.length > 0) {
        this.setNotice(`My deck is not ready: ${problems.join(' ')} Press D to fix it.`, COLORS.damage);
        return;
      }
    }
    const setup: MatchSetup = newMatch({ playerDeck: this.playerDeck, rival: this.rival, rivalDeck: this.rivalDeck });
    this.scene.start(SCENE_KEYS.battle, setup);
  }
}

function cycle(decks: readonly DeckDefinition[], current: DeckDefinition, step: number): DeckDefinition {
  const index = decks.findIndex((d) => d.id === current.id);
  return decks[(index + step + decks.length) % decks.length] ?? current;
}

function describeDeck(owner: string, deck: DeckDefinition): string[] {
  const counts = new Map<string, number>();
  for (const id of deck.cards) counts.set(id, (counts.get(id) ?? 0) + 1);
  const lines = [`${owner}: ${deck.name}. ${deck.description}`];
  for (const [id, count] of counts) {
    const card = CARD_BY_ID.get(id);
    lines.push(`  ${count}x ${card?.name ?? id} (${card?.cost ?? '?'}): ${card?.text ?? ''}`);
  }
  return lines;
}
