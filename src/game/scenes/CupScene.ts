import Phaser from 'phaser';
import { CARDS, getCard } from '../../content/cards';
import { RIVALS } from '../../content/rivals';
import {
  CUP,
  claimCup,
  cupProfile,
  cupReady,
  enterCup,
  openCupPack,
  ownedCount,
  prizeCount,
  prizePool,
  totalCopies,
  countInDeck,
  type Cup,
} from '../../meta';
import { cupState, saveCup, CUP_ERROR } from '../cup/store';
import { COLORS, FONT_FAMILY } from '../layout';
import { Button } from '../ui/Button';
import { CardView } from '../ui/CardView';
import { PackReveal } from '../ui/PackReveal';
import { addText } from '../ui/text';
import { playSfx } from '../audio/sound';
import type { MatchSetup } from '../battle/matchSetup';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';

export class CupScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.cup);
  }
  private label(x: number, y: number, text: string, size = 18, color: string = COLORS.text) {
    return addText(this, x, y, text, {
      fontFamily: FONT_FAMILY,
      fontSize: String(size) + 'px',
      color,
      align: 'center',
      lineSpacing: 6,
    }).setOrigin(0.5);
  }
  private button(x: number, y: number, width: number, text: string, fn: () => void) {
    return new Button(this, { x: x - width / 2, y, width, height: 46 }, text, fn, 17);
  }
  private panel(x: number, y: number, w: number, h: number) {
    this.add.rectangle(x, y, w, h, COLORS.panel).setStrokeStyle(2, COLORS.panelEdge);
  }
  private persist(next: Cup) {
    if (saveCup(next)) return true;
    this.label(640, 699, CUP_ERROR, 16, COLORS.warning);
    return false;
  }
  create() {
    this.cameras.main.setBackgroundColor(COLORS.background);
    this.label(212, 43, "Beginner's Cup", 32, COLORS.gold);
    this.label(640, 42, 'PROTOTYPE   /   Separate Cup binder', 16, COLORS.mutedText);
    const leave = () => {
      this.scene.start(SCENE_KEYS.computer, {});
    };
    this.button(1136, 19, 214, 'Computer (Esc)', leave);
    this.input.keyboard?.on('keydown-ESC', leave);
    let c: Cup;
    try {
      c = cupState();
    } catch {
      this.label(
        640,
        340,
        'Cup save unavailable. Check browser storage. Your career is unaffected.',
        20,
        COLORS.warning,
      );
      return;
    }
    const run = c.run;
    if (!run || run.results.length === CUP.rivals.length) {
      this.pick(c);
      return;
    }
    const round = run.results.length;
    CUP.rivals.forEach((id, i) => {
      const rival = RIVALS.find((r) => r.id === id);
      const x = 246 + 394 * i;
      this.panel(x, 125, 372, 80);
      this.label(x, 109, `${i + 1}   /   ${rival?.name ?? id}`, 20, round === i ? COLORS.gold : COLORS.text);
      this.label(
        x,
        142,
        run.results[i]?.toUpperCase() ?? (round === i ? 'UP NEXT' : 'Waiting'),
        16,
        round === i ? COLORS.heal : COLORS.mutedText,
      );
    });
    if (run.pending) {
      this.packs(c);
      return;
    }
    const rival = RIVALS.find((r) => r.id === CUP.rivals[round]);
    if (!rival) return;
    const ready = cupReady(c);
    this.panel(640, 376, 880, 354);
    this.add.image(640, 274, TEXTURE_KEYS.portrait(rival.id, 'neutral'));
    this.label(640, 358, 'Next duel   /   ' + rival.name, 24, COLORS.gold);
    this.label(640, 399, rival.deck.description, 18);
    this.label(
      640,
      450,
      `Pool   ${totalCopies(cupProfile(c).collection)} cards      /      Deck   ${run.deck.length} of 15      /      Prize so far   ${prizeCount(c)}`,
      20,
    );
    this.label(
      640,
      502,
      ready
        ? 'Deck ready. You can still swap cards before the duel.'
        : 'Build a 15-card deck, save with S, then press Esc to return.',
      18,
      ready ? COLORS.heal : COLORS.warning,
    );
    this.button(490, 586, 260, run.deck.length ? 'Edit Cup deck' : 'Build Cup deck', () => {
      this.scene.start(SCENE_KEYS.deckbuilder, { cup: true });
    });
    this.button(790, 586, 260, 'Duel ' + rival.name, () => {
      const match: MatchSetup = {
        cup: true,
        mode: { kind: 'practice', reason: 'seed' },
        seed: run.seed,
        rival,
        rivalDeck: rival.deck,
        playerDeck: { id: 'cup', name: 'Cup deck', description: 'Tournament only', cards: run.deck },
      };
      this.scene.start(SCENE_KEYS.battle, match);
    }).setEnabled(ready);
    this.label(640, 662, 'No elimination   ·   Esc during a duel leaves the round unfinished.', 16, COLORS.mutedText);
  }

  private packs(c: Cup) {
    let current = c;
    const pending = c.run?.pending ?? 0;
    this.label(640, 212, `${pending} ${pending === 1 ? 'booster' : 'boosters'} to open`, 24, COLORS.gold);
    const backs = Array.from({ length: pending }, (_, i) =>
      this.add.image(640 + (i - (pending - 1) / 2) * 168, 365, TEXTURE_KEYS.cardBack),
    );
    const reveal = new PackReveal(this, {
      centerX: 640,
      top: 260,
      owned: (id) => ownedCount(cupProfile(current).collection, id),
      onFinished: () => { one.setText('Continue'); },
    });
    const open = (quick: boolean) => {
      if (reveal.shown) {
        if (reveal.revealing) reveal.revealAll();
        else this.scene.restart({});
        return;
      }
      let next = openCupPack(current);
      while (quick && next.run?.pending) next = openCupPack(next);
      if (!this.persist(next)) return;
      current = next;
      if (quick) {
        this.scene.restart({});
        return;
      }
      const pack = next.run?.opened.at(-1);
      for (const back of backs) back.destroy();
      if (pack) reveal.show(pack);
      one.setText('Reveal all');
      all.setEnabled(false);
    };
    const one = this.button(490, 578, 260, 'Open booster', () => {
      open(false);
    });
    const all = this.button(790, 578, 260, 'Quick open remaining', () => {
      open(true);
    });
    this.label(640, 659, 'Click cards to flip   ·   NEW means new to your tournament pool', 16, COLORS.mutedText);
  }

  private pick(c: Cup) {
    const prizes = !!c.run;
    const pool = prizes ? prizePool(c) : c.binder;
    const limit = prizes ? prizeCount(c) : CUP.bring;
    const selected: string[] = [];
    const wins = c.run?.results.filter((x) => x === 'win').length ?? 0;
    this.label(
      640,
      101,
      prizes
        ? `${wins} wins in 3 rounds   /   Take home ${limit} prize ${limit === 1 ? 'card' : 'cards'}`
        : `Cup #${c.completed + 1}   /   Bring up to ${limit} different cards`,
      24,
      COLORS.gold,
    );
    this.label(
      640,
      142,
      prizes
        ? 'Only pack pulls qualify. Click again for another copy. Click a full stack to remove it.'
        : 'Free entry   ·   Five packs   ·   Build a 15-card deck   ·   Three duels with bonus packs between rounds',
      16,
    );
    this.panel(1042, 376, 390, 414);
    const choices = CARDS.filter((card) => ownedCount(pool, card.id) > 0);
    let preview: CardView | undefined;
    const desc = this.label(1042, 528, '', 16);
    const show = (id: string) => {
      preview?.destroy();
      preview = new CardView(this, 937, 196, { instanceId: 0, cardId: id }, getCard(id)).setScale(1.5);
      desc.setText(
        `Cup binder   ×${ownedCount(c.binder, id)}${prizes ? '     /     Opened   ×' + String(ownedCount(pool, id)) : ''}`,
      );
    };
    const first = choices[0];
    if (first) show(first.id);
    let confirming = false;
    const buttons: Button[] = [];
    const summary = this.label(444, 613, '', 19, COLORS.gold);
    const hint = this.label(
      444,
      654,
      prizes
        ? 'Unclaimed pack cards leave the pool after confirmation.'
        : 'Your cards stay in the binder. Win 0–1 for one prize, 2 for two, or 3 for three.',
      16,
      COLORS.mutedText,
    );
    const refresh = () => {
      choices.forEach(({ id, name }, i) => {
        const n = countInDeck(selected, id);
        const tag = prizes && !ownedCount(c.binder, id) ? 'NEW  ' : '';
        buttons[i]
          ?.setText(`${tag}${name}  ×${ownedCount(pool, id)}${n ? '     +' + String(n) : ''}`)
          .setSelected(n > 0);
      });
      summary.setText(`${selected.length} / ${limit}    ${selected.map((id) => getCard(id).name).join('  +  ')}`);
      confirm
        .setText(prizes ? (confirming ? 'Confirm prizes' : 'Keep selected') : 'Enter Cup')
        .setEnabled(!prizes || selected.length === limit);
    };
    choices.forEach(({ id }, i) => {
      const x = 46 + 397 * Math.floor(i / 12),
        y = 173 + (i % 12) * 34;
      buttons.push(
        new Button(
          this,
          { x, y, width: 382, height: 31 },
          '',
          () => {
            show(id);
            confirming = false;
            if (prizes) hint.setText('Unclaimed pack cards leave the pool after confirmation.');
            const n = countInDeck(selected, id);
            if (n && (n === (prizes ? ownedCount(pool, id) : 1) || selected.length === limit)) {
              while (selected.includes(id)) selected.splice(selected.indexOf(id), 1);
            } else if (selected.length < limit) selected.push(id);
            refresh();
          },
          16,
        ),
      );
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const column = Math.floor((pointer.x - 46) / 397);
      const i = Math.floor((pointer.y - 173) / 34);
      if (column < 0 || column > 1 || i < 0 || i >= 12) return;
      const card = choices[column * 12 + i];
      if (card && preview?.definition.id !== card.id) show(card.id);
    });
    const confirm = this.button(1042, 607, 278, '', () => {
      if (prizes && !confirming) {
        confirming = true;
        hint.setText('Confirm to add these cards to your Cup binder and finish the Cup.');
        refresh();
        return;
      }
      const next = prizes ? claimCup(c, selected) : enterCup(c, selected);
      if (!this.persist(next)) return;
      playSfx('confirm');
      this.scene.restart({});
    });
    refresh();
  }
}
