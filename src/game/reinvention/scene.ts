import Phaser from 'phaser';
import { getCard } from '../../content/cards';
import { CardView } from '../ui/CardView';
import { addText, fitText } from '../ui/text';
import { PLAYER_PORTRAIT, TEXTURE_KEYS as tex } from '../scenes/keys';
import { playSfx } from '../audio/sound';
import { burst } from '../ui/fx';
import {
  budget,
  drawCount,
  legal,
  remaining,
  reveal,
  standard,
  type Board,
  type Pair,
} from '../lab/simultaneous';
import { Duel, decks } from './duel';
import {
  build,
  canReact,
  reactionBlock,
  reactions,
  reserve,
  valid,
  type Result,
  type Cue,
  type Totals,
} from './whole';

export const KEY = 'stack-practice';
const gold = '#ffcf77',
  cream = '#fff0ce',
  mint = '#8ceac6',
  rose = '#ffa39e',
  muted = '#cfbfda';
const names = [...Object.keys(decks), 'Burst'];
const rivalId: Record<string, string> = {
  Fortress: 'oliver',
  Venom: 'violet',
  Workshop: 'max',
  Storm: 'luna',
};
const speeds = ['Normal', 'Fast', 'Instant'];
const n = String;
const label = (id: string) => getCard(id).name;
const rules = (id: string) =>
  id === 'grow' ? 'Gain 1 extra energy from next round (up to 8).' : getCard(id).text;
const center = (i: number, length: number, span: number, step: number) =>
  Math.round((i - (length - 1) / 2) * Math.min(step, span / Math.max(1, length - 1)));

export class StackScene extends Phaser.Scene {
  private model!: Duel;
  private from = 'title';
  private decks: Pair<string> = ['Workshop', 'Fortress'];
  private seed = 37;
  private speed = 0;
  private plan: string[] = [];
  private order: number[] = [];
  private selected = -1;
  private target = '';
  private guide = false;
  private info!: Phaser.GameObjects.Text;
  private aim?: Phaser.GameObjects.Graphics;
  private last = '';
  private phase = 'menu';
  constructor() {
    super(KEY);
  }
  create(data: { from: string }) {
    this.from = data.from;
    this.menu();
    this.input.keyboard?.on('keydown-ESC', this.escape, this);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ESC', this.escape, this);
    });
  }
  private escape = () => {
    if (this.phase === 'menu') this.scene.start(this.from);
    else if (this.phase === 'turn' && (this.target || this.selected >= 0)) {
      this.resetPick();
      this.paint();
    } else this.menu();
  };
  private clear(phase: string) {
    this.phase = phase;
    this.time.removeAllEvents();
    this.tweens.killAll();
    this.children.removeAll(true);
    delete this.aim;
    this.cameras.main.setBackgroundColor(0x191624);
    for (let y = 0; y < 720; y += 48) this.add.rectangle(640, y + 23, 1280, 46, 0x241e31);
  }
  private text(x: number, y: number, s: string, color = cream, size = 16, w = 0) {
    const t = addText(this, x, y, s, {
      color,
      fontSize: n(size) + 'px',
      align: 'center',
      fontStyle: 'bold',
      lineSpacing: 3,
      ...(w ? { wordWrap: { width: w } } : {}),
    }).setOrigin(0.5);
    return t;
  }
  private box(x: number, y: number, w: number, h: number, color = 0x30283f, edge = 0x645373) {
    this.add.rectangle(x, y + 4, w, h, 0x100f1a);
    return this.add.rectangle(x, y, w, h, color).setStrokeStyle(2, edge);
  }
  private button(x: number, y: number, w: number, title: string, fn: () => void, primary = false) {
    const bg = this.box(x, y, w, 36, primary ? 0xffcb72 : 0x483958, primary ? 0xffeab5 : 0x846995);
    const t = this.text(x, y, title, primary ? '#392438' : cream);
    fitText(t, w - 8, 28, 12);
    bg.setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        bg.setStrokeStyle(3, 0xffdc8b);
      })
      .on('pointerout', () => {
        bg.setStrokeStyle(2, primary ? 0xffeab5 : 0x846995);
      })
      .on('pointerdown', () => {
        playSfx('click');
        fn();
      });
  }
  private card(x: number, y: number, id: string, reaction = false) {
    const c = getCard(id);
    const text = reaction ? (reactions[id] ?? rules(id)) : rules(id);
    return new CardView(this, x - 70, y - 98, { cardId: id, instanceId: 0 }, { ...c, text });
  }
  private menu() {
    this.clear('menu');
    this.box(640, 363, 950, 622, 0x2b2539);
    this.text(640, 100, 'THE COLLECTOR    /    PRACTICE', mint, 18);
    this.text(640, 157, 'Clash of cards', gold, 40);
    this.text(
      640,
      207,
      'Build a combination. Save energy for a response. Both sides strike together.',
      cream,
    );
    const art = ['heavy_swing', 'stonewall', 'counterpoint', 'bitter_brew', 'echo_pulse'];
    art.forEach((id, i) => {
      this.card(640 + (i - 2) * 160, 331, id);
    });
    this.button(
      640,
      469,
      388,
      'Learn to counter   •   Guided duel',
      () => {
        this.decks = ['Workshop', 'Fortress'];
        this.seed = 37;
        this.startDuel(true);
      },
      true,
    );
    this.text(640, 515, 'FREE PLAY     /     Choose decks below', muted);
    for (const a of [0, 1] as const)
      this.button(435 + 410 * a, 558, 265, (a ? 'Rival   ' : 'You   ') + this.decks[a] + '   >', () => {
        this.decks[a] = names[(names.indexOf(this.decks[a]) + 1) % names.length] ?? 'Workshop';
        this.menu();
      });
    this.button(
      640,
      558,
      115,
      'Deal',
      () => {
        this.seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 37;
        this.startDuel(false);
      },
      true,
    );
    this.button(420, 622, 182, 'Back', () => {
      this.scene.start(this.from);
    });
    this.speedButton(640, 622);
    this.button(860, 622, 182, 'Combat Lab', () => {
      location.href = '/src/game/lab/';
    });
  }
  private speedButton(x: number, y: number) {
    this.button(x, y, 188, 'Speed   ' + (speeds[this.speed] ?? ''), () => {
      this.speed = (this.speed + 1) % 3;
      if (this.phase === 'menu') this.menu();
      else this.paint();
    });
  }
  private startDuel(guide: boolean) {
    this.guide = guide;
    this.model = new Duel(this.decks, this.seed);
    this.last = '';
    this.fresh();
  }
  private fresh() {
    this.plan = [];
    this.order = [];
    this.resetPick();
    this.paint(true);
  }
  private resetPick() {
    this.selected = -1;
    this.target = '';
  }
  private stats(x: number, y: number, b: Board, foe: boolean, hurt = false) {
    const id = foe ? (rivalId[this.decks[1]] ?? 'oliver') : PLAYER_PORTRAIT;
    const tone = foe ? rose : mint;
    this.box(x, y, 202, 148, foe ? 0x402837 : 0x203b40, foe ? 0xb26979 : 0x549687);
    this.add.image(x - 55, y - 22, tex.portrait(id, hurt ? 'hurt' : b.hp < 12 ? 'worried' : 'neutral'));
    this.text(x + 40, y - 49, foe ? id.toUpperCase() : 'YOU', tone, 17);
    this.text(x + 40, y - 13, n(b.hp) + ' HP', gold, 18);
    this.add.rectangle(x, y + 23, 176, 8, 0x171621);
    this.add.rectangle(x - 88, y + 23, (176 * b.hp) / 40, 8, foe ? 0xf38787 : 0x6ce6ba).setOrigin(0, 0.5);
    this.text(x, y + 43, 'Shield ' + n(b.shield) + '   Poison ' + n(b.poison));
    this.text(x, y + 61, b.powers.map(label).join(' • '), tone).setScale(b.powers.length > 1 ? 0.8 : 1);
  }
  private hint(s: string) {
    this.info.setText(s);
  }
  private change(next: string[]) {
    const c = this.model.locked;
    if (!(c ? valid(c, next) : legal(this.model.state, next))) {
      playSfx('deny');
      this.hint('That move would break a lock or exceed your plan budget.');
      return;
    }
    this.plan = next;
    this.order = [];
    this.resetPick();
    playSfx('cardPlay');
    this.paint();
  }
  private swap(i: number, j: number) {
    const p = [...this.plan];
    const a = p[i],
      b = p[j];
    if (!a || !b) return;
    p[i] = b;
    p[j] = a;
    this.change(p);
  }
  private use(id: string, to = this.selected) {
    if (drawCount(id)) {
      if (to >= 0 || !this.model.draw(id, this.plan)) {
        this.hint('Draw during planning only. Leave one energy free and finish editing first.');
        return;
      }
      this.resetPick();
      playSfx('cardDraw');
      this.paint(true);
      return;
    }
    const next = [...this.plan];
    if (to < 0) next.push(id);
    else next[to] = id;
    this.change(next);
  }
  private react(id: string, index: number) {
    if (!this.model.react({ id, target: index }, this.plan)) {
      this.hint('Choose a highlighted enemy card.');
      return;
    }
    this.resetPick();
    playSfx('cardFlip');
    this.paint(false, true);
  }
  private pointer(
    node: Phaser.GameObjects.Rectangle,
    click: () => void,
    drop: (x: number, y: number) => void,
    hover: (on: boolean) => void,
  ) {
    node.setInteractive({ useHandCursor: true });
    let down = false,
      drag = false;
    const origin = node.x,
      top = node.y;
    node.on('pointerover', () => {
      if (!down) hover(true);
    });
    node.on('pointerout', () => {
      if (!down) hover(false);
    });
    node.on('pointerdown', () => {
      down = true;
      drag = false;
    });
    this.input.setDraggable(node);
    node.on('drag', (_p: Phaser.Input.Pointer, x: number, y: number) => {
      if (Math.abs(x - origin) + Math.abs(y - top) < 8 && !drag) return;
      drag = true;
      node.setPosition(x, y).setFillStyle(0xffce75, 0.35).setDepth(200);
    });
    node.on('dragend', (p: Phaser.Input.Pointer) => {
      if (!drag) return;
      down = false;
      node.setPosition(origin, top).setFillStyle(0xffffff, 0.001).setDepth(0);
      hover(false);
      drop(p.x, p.y);
    });
    node.on('pointerup', () => {
      if (!down) return;
      down = false;
      if (!drag) click();
    });
    node.on('pointerupoutside', () => {
      down = false;
      hover(false);
    });
  }
  override update() {
    if (this.aim) {
      const p = this.input.activePointer;
      this.aim.clear().lineStyle(3, 0xffcf77, 0.95).lineBetween(1128, 312, p.x, p.y);
    }
  }

  private paint(dealing = false, flip = false) {
    this.clear('turn');
    const m = this.model,
      v = m.state,
      c = m.locked,
      locked = c?.l ?? reveal(v, this.plan, standard, this.order);
    const used = c?.used ?? [],
      free = c ? reserve(v, c.l, used) : v.energy - budget(this.plan, v.draws.length);
    const seen = m.seen,
      shown = m.shown,
      own = [...v.draws, ...this.plan];
    const preview = build(v.self, v.foe, { cards: own, replies: used }, { cards: shown, replies: [] });
    const goal = this.guide && m.round === 1;
    this.button(88, 32, 144, 'Exit practice', () => {
      this.menu();
    });
    this.text(260, 32, 'ROUND ' + n(m.round), gold, 18);
    this.text(580, 32, c ? '02   REACT' : '01   PLAN', c ? gold : mint, 21);
    this.text(859, 32, 'Seed ' + n(this.seed), muted);
    this.speedButton(1128, 32);
    this.stats(119, 148, v.foe, true);
    this.stats(119, 338, v.self, false);
    this.box(607, 148, 750, 148, 0x382535, 0x885669);
    this.box(607, 338, 750, 148, 0x203338, 0x417f78);
    this.text(
      606,
      241,
      c
        ? 'Rival reserved ' +
            n(m.reserved) +
            '    /    ' +
            n(used.length) +
            ' responses paid    /    ' +
            n(locked.limit - budget(this.plan, v.draws.length)) +
            ' plan energy left'
        : 'Cards resolve in your order. All damage lands together.',
      muted,
    );
    this.box(1129, 243, 262, 338);
    this.text(
      1129,
      100,
      this.target ? 'Pick a target' : goal ? 'First duel' : c ? 'Your response' : 'Your plan',
      gold,
      18,
    );
    let tip = c
      ? 'Use a gold button to react. Select an unlocked card to replace it.'
      : 'Click or drag cards to queue. Unspent energy pays for reactions.';
    const hand = remaining(v.hand, [...this.plan, ...used.map((r) => r.id)]) ?? [];
    if (c && free > 0 && !hand.some((id) => !reactionBlock(c, this.plan, shown, id)))
      tip =
        'No valid reaction. Your ' +
        n(free) +
        ' reserved energy can only pay for reactions. Hover over a card to see why.';
    if (goal && ((!this.plan.length && !c) || this.plan.join() === 'heavy_swing'))
      tip = !c
        ? this.plan.length
          ? 'Reveal with 1 energy left to use Stonewall as a reaction.'
          : 'Play Heavy Swing. Save 1 energy to respond to the rival.'
        : used.length
          ? 'Resolve both stacks. Watch the attacks land at the same time.'
          : 'Choose React below Stonewall, then click the revealed Heavy Swing.';
    if (this.selected >= 0) tip = 'Click a hand card to replace, or another queued card to swap.';
    if (this.target) tip = reactions[this.target] ?? 'Choose a target.';
    this.info = this.text(1129, 174, tip, cream, 16, 233);
    this.text(1129, 252, n(free) + (c ? ' reserved' : ' energy free'), gold, 18);
    const cap = v.energy + v.draws.length;
    for (let i = 0; i < cap; i++)
      this.add
        .rectangle(1129 + center(i, cap, 197, 23), 282, 13, 13, i < free ? 0xffc866 : 0x51445d)
        .setAngle(45)
        .setStrokeStyle(2, 0xffdc94);
    this.button(
      1129,
      323,
      230,
      c ? 'Resolve both stacks' : 'Reveal & reserve ' + n(free),
      () => {
        if (c) {
          const outcome = m.resolve(this.plan);
          this.play(outcome, [v.self, v.foe]);
        } else {
          m.reveal(this.plan, this.order);
          this.resetPick();
          playSfx('cardFlip');
          this.paint(false, true);
        }
      },
      true,
    );
    if (this.selected >= 0) {
      this.button(1068, 373, 107, 'Remove', () => {
        this.change(this.plan.filter((_, i) => i !== this.selected));
      });
      this.button(1189, 373, 108, c ? 'Cancel' : 'Show on tie', () => {
        if (!c) this.order = [this.selected, ...this.order.filter((i) => i !== this.selected)];
        this.resetPick();
        this.paint();
      });
    } else
      this.button(
        1129,
        373,
        230,
        this.target
          ? 'Cancel target'
          : c
            ? used.some((r) => r.id !== 'deep_breath' && r.id !== 'arcane_note')
              ? 'Undo response'
              : 'Review locks'
            : 'Clear plan',
        () => {
          if (this.target) {
            this.resetPick();
            this.paint();
          } else if (c) {
            if (m.undoResponse()) this.paint();
            else this.hint('Locked cards stay put. Peeks and reveals cannot be undone.');
          } else this.change([]);
        },
      );
    const width = (length: number) => Math.min(130, Math.floor(710 / Math.max(1, length)) - 5);
    const pos = (i: number, len: number) => 607 + center(i, len, 710 - width(len), width(len) + 6);
    const at = (x: number) =>
      own.findIndex((_, j) => Math.abs(x - pos(j, own.length)) <= width(own.length) / 2) - v.draws.length;
    const tile = (id: string, index: number, len: number, enemy: boolean) => {
      const x = pos(index, len),
        y = enemy ? 148 : 338,
        w = width(len),
        i = index - v.draws.length;
      const exposed = enemy ? !!shown[index] : i < 0 || locked.indices.includes(i);
      const can = !!(
        enemy &&
        c &&
        this.target &&
        canReact(v, c.l, this.plan, used, shown, { id: this.target, target: index })
      );
      const frozen = i < 0 || (!!c && exposed);
      const edge = can || (!enemy && this.selected === i && i >= 0) ? 0xffcf77 : enemy ? 0xb76982 : 0x65bda7;
      const bg = this.box(x, y, w, 124, enemy ? 0x512d46 : 0x25484b, edge);
      if (can) bg.setStrokeStyle(5, edge);
      if (id) {
        const art = this.add.image(x, y - 5, tex.cardArt(getCard(id).artKey));
        art.setDisplaySize(Math.min(108, w - 8), Math.round((Math.min(108, w - 8) * 64) / 120));
        fitText(this.text(x, y - 46, label(id)), w - 6, 19, 10);
        const state = enemy
          ? exposed
            ? 'Locked'
            : 'Peeked'
          : i < 0
            ? 'Draw'
            : exposed
              ? c
                ? 'Locked'
                : 'Will lock'
              : 'Edit';
        this.text(x, y + 43, state, exposed ? gold : mint);
        if (flip && enemy && this.speed < 2)
          this.tweens.add({ targets: art, scaleX: { from: 0, to: art.scaleX }, duration: 250 });
      } else {
        this.add.image(x, y, tex.cardBack).setDisplaySize(Math.min(78, w - 8), 108);
        this.text(x, y, '?', cream, 24);
      }
      const hit = this.add.rectangle(x, y, w, 124, 0xffffff, 0.001);
      const hover = (on: boolean) => {
        if (!this.target) this.hint(on && id ? label(id) + ' · ' + rules(id) : tip);
      };
      if (enemy || frozen) {
        hit
          .setInteractive({ useHandCursor: can })
          .on('pointerover', () => {
            hover(true);
          })
          .on('pointerout', () => {
            hover(false);
          })
          .on('pointerdown', () => {
            if (enemy && this.target) this.react(this.target, index);
          });
      } else
        this.pointer(
          hit,
          () => {
            if (this.selected >= 0 && this.selected !== i) this.swap(this.selected, i);
            else {
              this.selected = this.selected === i ? -1 : i;
              this.target = '';
              this.paint();
            }
          },
          (px, py) => {
            if (py > 450) this.change(this.plan.filter((_, k) => k !== i));
            else if (py > 262 && py < 413) this.swap(i, at(px));
          },
          hover,
        );
    };
    if (!c) this.text(607, 148, 'Rival is planning in secret', rose, 18);
    else if (!seen.length) this.text(607, 148, 'No cards committed', rose);
    seen.forEach((id, i) => {
      tile(id, i, seen.length, true);
    });
    if (!own.length) this.text(607, 338, c ? 'No cards committed' : 'Your combination goes here', mint, 18);
    own.forEach((id, i) => {
      tile(id, i, own.length, false);
    });
    this.text(
      636,
      437,
      'PLAN     ' +
        n(preview.attack) +
        ' damage     /     ' +
        n(preview.shield) +
        ' shield     /     +' +
        n(preview.poison - v.foe.poison) +
        ' poison     /     ' +
        n(preview.heal) +
        ' heal     •     before rival effects',
      mint,
    );
    hand.forEach((id, i) => {
      const x = 640 + center(i, hand.length, 1090, 159),
        y = 557;
      const reason = c ? reactionBlock(c, this.plan, shown, id) : '';
      const canReply = !!c && !reason;
      const description = reactions[id];
      const hint = description ? (c && reason ? reason + '. ' : 'React · ') + description : rules(id);
      const next = [...this.plan];
      if (this.selected >= 0) next[this.selected] = id;
      else next.push(id);
      const normal = drawCount(id) ? !c && free >= 1 && v.available : c ? valid(c, next) : legal(v, next);
      if (
        goal &&
        ((!c && !this.plan.length && id === 'heavy_swing') || (c && canReply && id === 'stonewall'))
      )
        this.box(x, y, 148, 204, 0xffce71, 0xffde90);
      const card = this.card(x, y, id, !!c && !!description && !normal);
      card.setPlayable(!!normal || canReply);
      if (dealing && this.speed < 2)
        this.tweens.add({
          targets: card,
          x: { from: 10, to: x - 70 },
          y: { from: 650, to: y - 98 },
          duration: this.speed ? 100 : 245,
          delay: i * 35,
          ease: 'Cubic.Out',
          onStart: () => {
            playSfx('cardDraw');
          },
        });
      const hit = this.add.rectangle(x, y, 140, 196, 0xffffff, 0.001);
      const pick = () => {
        if (id === 'deep_breath' || id === 'antidote') this.react(id, -1);
        else {
          this.selected = -1;
          this.target = id;
          this.paint();
        }
      };
      this.pointer(
        hit,
        () => {
          if (!normal && canReply) pick();
          else if (c && !normal && description) this.hint(hint);
          else this.use(id);
        },
        (px, py) => {
          if (py > 260 && py < 415) this.use(id, at(px));
          else if (py < 224 && canReply) {
            const target = seen.findIndex(
              (_, j) => Math.abs(px - pos(j, seen.length)) <= width(seen.length) / 2,
            );
            this.react(id, id === 'antidote' || id === 'deep_breath' ? -1 : target);
          }
        },
        (on) => {
          if (!this.target && !(goal && !this.plan.length)) this.hint(on ? hint : tip);
          if (!this.tweens.isTweening(card)) card.setY(y - 98 - (on ? 10 : 0)).setDepth(on ? 8 : 0);
        },
      );
      if (canReply)
        this.button(
          x,
          680,
          Math.min(138, Math.floor(1090 / hand.length)),
          'React  •  ' + n(getCard(id).cost),
          pick,
          true,
        );
      else if (description)
        fitText(
          this.text(x, 678, c ? reason : 'Dual purpose', c ? rose : muted),
          Math.min(139, Math.floor(1090 / hand.length)),
          24,
          12,
        );
    });
    if (!hand.length) this.text(640, 551, 'Your hand is empty', muted);
    this.text(
      640,
      708,
      used.length
        ? 'Paid reactions   ' +
            used
              .map((r) => label(r.id) + (r.target >= 0 ? ' → ' + label(shown[r.target] ?? '') : ''))
              .join('   /   ')
        : this.last || 'Hover over dual-purpose cards to see their reaction ability.',
      muted,
    );
    if (this.target) this.aim = this.add.graphics().setDepth(100);
  }

  private play(r: Result, before: Pair<Board>) {
    this.clear('resolve');
    const speed = this.speed === 1 ? 0.36 : 1;
    const cues = [...r.cues.filter((e) => e.kind === 'react'), ...r.cues.filter((e) => e.kind !== 'react')];
    const queues = [0, 1].map((a) => cues.filter((e) => e.actor === a));
    const totals: Pair<Totals | undefined> = [undefined, undefined];
    const renderTotals = (x: number, a: 0 | 1) => {
      const t = totals[a];
      this.text(x, 419, n(t?.attack ?? 0) + ' ATK   ' + n(t?.shield ?? before[a].shield) + ' DEF', gold, 18);
      this.text(
        x,
        454,
        'Poison dealt  +' + n((t?.poison ?? before[a === 0 ? 1 : 0].poison) - before[a === 0 ? 1 : 0].poison),
        mint,
      );
    };
    const delay = (ms: number, next: () => void) => {
      this.time.delayedCall(Math.round(ms * speed), next);
    };
    const done = () => {
      this.clear('result');
      const [a, b] = r.after;
      const winner =
        !a.hp && !b.hp ? 'Mutual knockout' : !a.hp ? 'Defeat' : !b.hp ? 'Victory' : 'Practice limit';
      this.last = 'Last round    •    You ' + n(a.hp) + ' HP    /    Rival ' + n(b.hp) + ' HP';
      this.text(640, 92, this.model.done ? winner : 'Round ' + n(this.model.round) + ' complete', gold, 32);
      for (const k of [0, 1] as const) {
        const x = k ? 884 : 396;
        this.stats(x, 235, r.after[k], !!k, r.hits[k] > 0);
        this.text(
          x,
          349,
          n(r.sums[k === 0 ? 1 : 0].reduced) +
            ' prevented  /  ' +
            n(r.blocked[k]) +
            ' shielded  /  ' +
            n(r.hits[k]) +
            ' through',
          cream,
          16,
        );
        this.text(x, 392, n(r.tick[k]) + ' poison damage   •   ' + n(r.healed[k]) + ' HP restored', mint);
        if (r.sums[k === 0 ? 1 : 0].breaks) this.text(x, 423, 'Shield shattered', rose);
      }
      const reactionsPlayed = cues
        .filter((e) => e.kind === 'react')
        .map(
          (e) =>
            (e.actor ? 'Rival' : 'You') + ' used ' + label(e.id) + (e.target ? ' on ' + label(e.target) : ''),
        );
      this.text(640, 475, reactionsPlayed.join('   /   ') || 'No reaction cards played', muted, 16, 1060);
      if (this.model.done) {
        playSfx(a.hp && !b.hp ? 'victory' : 'defeat');
        this.button(
          640,
          565,
          280,
          'Rematch same deal',
          () => {
            this.startDuel(false);
          },
          true,
        );
      } else
        this.button(
          640,
          565,
          280,
          'Next round',
          () => {
            this.model.next();
            this.guide = false;
            this.fresh();
          },
          true,
        );
      this.button(640, 625, 280, 'Practice menu', () => {
        this.menu();
      });
    };
    if (this.speed === 2) {
      done();
      return;
    }
    const impact = () => {
      this.clear('resolve');
      this.text(640, 91, 'SHARED IMPACT', gold, 24);
      for (const a of [0, 1] as const) {
        const x = a ? 996 : 284;
        this.stats(x, 326, before[a], !!a);
        renderTotals(x, a);
        if (!r.sums[a].attack) continue;
        const beam = this.add.rectangle(x, 295 + a * 58, 80, 12, a ? 0xff9580 : 0x81ead0);
        this.tweens.add({ targets: beam, x: 1280 - x, duration: 380 * speed, ease: 'Cubic.In' });
      }
      delay(385, () => {
        const big = Math.max(...r.hits) >= 8;
        if (r.hits.some(Boolean)) this.cameras.main.shake(140 * speed, big ? 0.008 : 0.003);
        playSfx(big ? 'bigHit' : r.hits.some(Boolean) ? 'hit' : 'block');
        for (const a of [0, 1] as const) {
          const x = a ? 996 : 284;
          this.stats(x, 326, r.after[a], !!a, !!(r.hits[a] || r.tick[a]));
          const loss = before[a].hp - r.after[a].hp;
          if (loss > 0) {
            const bar = this.add
              .rectangle(x - 88 + (176 * r.after[a].hp) / 40, 349, (176 * loss) / 40, 8, 0xffedbd)
              .setOrigin(0, 0.5);
            this.tweens.add({ targets: bar, scaleX: 0, duration: 625 * speed });
          }
          if (r.hits[a] || r.blocked[a] || r.tick[a])
            burst(this, x, 315, {
              count: big ? 38 : 18,
              distance: 130,
              color: r.blocked[a] ? [0x8dbfff, 0xf8e6ab] : 0xff8980,
              speed,
            });
          const lost = this.text(
            x,
            206,
            (loss > 0 ? '−' : '+') + n(Math.abs(loss)) + ' HP',
            loss > 0 ? rose : mint,
            24,
          );
          this.tweens.add({ targets: lost, y: 170, duration: 580 * speed });
          this.text(x, 512, n(r.blocked[a]) + ' blocked   /   ' + n(r.tick[a]) + ' poison', mint, 18);
        }
        if (r.tick.some(Boolean)) playSfx('poisonTick');
        delay(1200, done);
      });
    };
    let step = 0;
    const next = () => {
      if (queues.every((q) => !q.length)) {
        impact();
        return;
      }
      this.clear('resolve');
      this.text(640, 63, '03   RESOLVE', gold, 21);
      this.text(640, 104, 'Your combinations build independently. Damage lands together.', muted);
      for (const a of [0, 1] as const) {
        const sequence = cues.filter((e) => e.actor === a);
        const first = sequence.length - (queues[a]?.length ?? 0);
        sequence.forEach((e, i) => {
          const x = (a ? 903 : 377) + center(i, sequence.length, 416, 54);
          this.box(x, 657, 46, 32, i === first ? 0xffcf77 : 0x41374d, i < first ? 0x73c5a7 : 0x846995);
          this.add
            .image(x, 657, tex.cardArt(getCard(e.id).artKey))
            .setDisplaySize(40, 22)
            .setAlpha(i > first ? 0.45 : 1);
        });
      }
      this.button(1160, 55, 152, 'Skip effects', done);
      const reacting = queues.some((q) => q[0]?.kind === 'react');
      for (const a of [0, 1] as const) {
        const q = queues[a];
        const cue = q && (!reacting || q[0]?.kind === 'react') ? q.shift() : undefined;
        const x = a ? 903 : 377;
        this.text(x, 155, a ? 'RIVAL' : 'YOU', a ? rose : mint, 18);
        if (cue) {
          totals[a] = cue.totals;
          this.animateCard(cue, x, step, speed);
        } else this.text(x, 295, reacting ? 'Waiting for reactions' : 'Ready', muted);
        renderTotals(x, a);
      }
      step++;
      delay(850, next);
    };
    next();
  }
  private animateCard(cue: Cue, x: number, step: number, speed: number) {
    const { id, kind, target, triggers } = cue,
      c = getCard(id);
    const cancel = kind === 'cancel',
      copy = kind === 'copy',
      react = kind === 'react';
    const color = cancel
      ? 0xf98980
      : copy
        ? 0xc399fa
        : c.group === 'poison'
          ? 0x97e075
          : c.type === 'power'
            ? 0xe4a3ff
            : c.effects.some((e) => e.op === 'shield')
              ? 0x80caff
              : 0xffce70;
    const card = this.card(x, 288, id, react);
    const rim = this.add.rectangle(x, 288, 150, 206, color, 0).setStrokeStyle(3, color);
    this.tweens.add({ targets: rim, scale: 1.23, alpha: 0, duration: 500 * speed });
    if (copy || (id === 'counterpoint' && react)) {
      const ghost = this.add
        .image(1280 - x, 284, tex.cardArt(getCard(target || id).artKey))
        .setTint(0xcaa2fa);
      this.tweens.add({ targets: ghost, x, alpha: 0, duration: 460 * speed });
    }
    if (c.group === 'poison' || id === 'antidote' || c.type === 'power') {
      for (let i = 0; i < 12; i++) {
        const mote = this.add.rectangle(
          x + (i % 2 ? 1 : -1) * (81 + 9 * (i % 5)),
          359,
          6,
          6,
          id === 'antidote' ? 0x90ffb6 : color,
        );
        this.tweens.add({
          targets: mote,
          y: 180 + 11 * i,
          alpha: 0,
          duration: 500 * speed,
          delay: i * 17 * speed,
        });
      }
    }
    if (c.effects.some((e) => e.op === 'shield') || id === 'shatter') {
      for (let i = -4; i <= 4; i++) {
        const shard = this.add.rectangle(x + 18 * i, 390, 14, 7, 0x98ccff);
        const broken = cancel || id === 'shatter';
        this.tweens.add({
          targets: shard,
          x: x + (broken ? 34 : 18) * i,
          y: broken ? 510 - Math.abs(i) * 20 : 353 - Math.abs(i) * 8,
          alpha: 0,
          delay: 150 * speed,
          duration: 440 * speed,
        });
      }
    }
    if (id === 'haymaker' || id === 'heavy_swing')
      this.cameras.main.shake(110 * speed, id === 'haymaker' ? 0.006 : 0.002);

    this.tweens.add({
      targets: card,
      y: { from: 204, to: 190 },
      alpha: { from: 0.3, to: 1 },
      duration: 220 * speed,
      ease: 'Back.Out',
    });
    const msg = cancel
      ? 'Cancelled'
      : react
        ? 'React' + (target ? ' → ' + label(target) : '')
        : copy
          ? 'Copied'
          : rules(id);
    this.text(x, 539, msg, cancel ? rose : gold, 16, 440);
    this.text(x, 586, triggers.map(label).join(' + '), mint);
    playSfx(
      cancel || id === 'shatter'
        ? 'shieldDown'
        : react
          ? 'cardFlip'
          : c.type === 'power'
            ? 'power'
            : c.group === 'poison'
              ? 'poison'
              : id === 'antidote'
                ? 'heal'
                : c.effects.some((e) => e.op === 'shield')
                  ? 'shieldUp'
                  : c.cost >= 3
                    ? 'bigHit'
                    : 'cardPlay',
    );
    this.time.delayedCall(245 * speed, () => {
      burst(this, x, 275, { distance: 116 + step * 5, color, count: 14 + step * 4, size: 4, speed });
      if (triggers.length) playSfx('power');
      if (cancel) this.tweens.add({ targets: card, alpha: 0, angle: 14, duration: 260 * speed });
      else
        this.tweens.add({
          targets: card,
          x: x + (cue.actor ? 170 : -170),
          y: 205,
          alpha: 0,
          duration: 180 * speed,
          delay: 320 * speed,
        });
    });
  }
}
