import Phaser from 'phaser';
import { CARDS, getCard } from '../../content/cards';
import { RARITY_COLOR, RARITY_LABEL } from '../ui/labels';
import {
  CUP,
  claimCup,
  cupDeck,
  cupReady,
  enterCup,
  cupPack,
  pendingPicks,
  pickCupCard,
  ownedCount,
  prizeCount,
  prizePool,
  collectionOf,
  countInDeck,
  type Cup,
} from '../../meta';
import { cupState, saveCup, CUP_ERROR } from '../cup/store';
import { COLORS, FONT_FAMILY } from '../layout';
import { Button } from '../ui/Button';
import { CardView } from '../ui/CardView';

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
    CUP.rivals.forEach((rival, i) => {
      const x = 164 + 238 * i;
      this.panel(x, 119, 222, 74);
      this.label(x, 104, `${i + 1}   /   ${rival.name}`, 20, round === i ? COLORS.gold : COLORS.text);
      this.label(x, 136, run.results[i]?.toUpperCase() ?? (round === i ? 'UP NEXT' : rival.deck.name === rival.name ? 'Waiting' : rival.deck.name),
        16, round === i ? COLORS.heal : COLORS.mutedText);
    });
    const rival = CUP.rivals[round];
    if (!rival) return;
    const deck = cupDeck(c);
    const counts = Object.entries(collectionOf(deck));
    this.panel(640, 608, 1176, 148);
    this.label(640, 558, `Your deck   /   ${deck.length} cards`, 18, COLORS.gold);
    counts.forEach(([id, n], i) => {
      this.label(155 + (i % 6) * 194, 592 + Math.floor(i / 6) * 32, getCard(id).name + '  ×' + String(n), 16);
    });
    if (pendingPicks(c)) {
      this.packs(c, rival.name);
      return;
    }
    this.add.image(640, 229, TEXTURE_KEYS.portrait(rival.id, 'neutral'));
    this.label(640, 305, 'Round ' + String(round + 1) + '   /   ' + rival.name + (rival.deck.name === rival.name ? '' : ' · ' + rival.deck.name), 24, COLORS.gold);
    this.label(640, 350, rival.deck.description, 18);
    this.label(640, 392, `Prizes earned   ${prizeCount(c)}     ·     No elimination     ·     Esc leaves the duel unfinished`, 16, COLORS.mutedText);
    this.button(640, 438, 290, 'Duel ' + rival.name, () => {
      const match: MatchSetup = {
        cup: true,
        mode: { kind: 'practice', reason: 'seed' },
        seed: run.seed,
        rival,
        rivalDeck: rival.deck,
        playerDeck: { id: 'cup', name: 'Cup deck', description: 'Tournament only', cards: deck },
      };
      this.scene.start(SCENE_KEYS.battle, match);
    }).setEnabled(cupReady(c));
  }

  private packs(c: Cup, rival: string) {
    const total = c.run?.results.length ? CUP.between : CUP.opening;
    const number = total - pendingPicks(c) + 1;
    this.label(640, 190, `Pack ${number} of ${total}   /   Pick one for your deck before facing ${rival}`, 21, COLORS.gold);
    let locked = true;
    this.time.delayedCall(300, () => { locked = false; });
    cupPack(c).cards.forEach((id, i) => {
      const x = 164 + 238 * i;
      const card = getCard(id);
      const choose = () => {
        if (locked || !this.persist(pickCupCard(c, id))) return;
        locked = true;
        playSfx('confirm');
        this.scene.restart({});
      };
      const face = new CardView(this, x - 70, 222, { instanceId: i, cardId: id }, card);
      face.home = { x: x - 70, y: 222 };
      face.enableInput(choose, 8);
      face.setAlpha(0);
      this.tweens.add({ targets: face, alpha: 1, duration: 150, delay: i * 35 });
      const tag = ownedCount(c.binder, id) ? '' : '   ·   New to binder';
      this.label(x, 441, RARITY_LABEL[card.rarity] + tag, 16, RARITY_COLOR[card.rarity]);
      this.button(x, 464, 164, 'Add to deck', choose);
    });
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
        ? `${wins} wins in 5 rounds   /   Take home ${limit} prize ${limit === 1 ? 'card' : 'cards'}`
        : `Cup #${c.completed + 1}   /   Bring ${limit} different cards`,
      24,
      COLORS.gold,
    );
    this.label(
      640,
      142,
      prizes
        ? 'Only drafted cards qualify. Click again for another copy. Click a full stack to remove it.'
        : 'Start with 2 Quick Jabs and 2 Guard Ups   ·   Pick 1 per pack   ·   5 packs now, 2 between duels',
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
        `Cup binder   ×${ownedCount(c.binder, id)}${prizes ? '     /     Drafted   ×' + String(ownedCount(pool, id)) : ''}`,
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
        ? 'Only selected cards will join your Cup binder.'
        : 'Your cards stay in the binder. Win 0–1 for one prize, 2 for two, or 3+ for three.',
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
        .setEnabled(selected.length === limit);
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
            if (prizes) hint.setText('Only selected cards will join your Cup binder.');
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
