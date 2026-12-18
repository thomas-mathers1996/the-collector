import Phaser from 'phaser';
import {
  budget,
  CONDITIONAL,
  condition,
  conditionText,
  drawCount,
  flickerRefund,
  getCard,
  legal,
  reveal,
  whyIllegal,
} from './planning';
import { CardView } from '../ui/CardView';
import { addText, fitText } from '../ui/text';
import { PLAYER_PORTRAIT, TEXTURE_KEYS as tex } from '../scenes/keys';
import { playSfx } from '../audio/sound';
import { burst } from '../ui/fx';
import { remaining, type Board, type Pair } from '../lab/simultaneous';
import { ADAPT, ADAPT_LONG, Duel, ORIGINAL, decks, type Setup } from './duel';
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
import { StackPanel } from '../practice/StackPanel';
import { describeReactions, project, refundOn, refundUse } from '../practice/stackFeedback';
import { IntentScene, INTENT_KEY } from './intentScene';
import { ComboScene, COMBO_KEY } from '../combo/ComboScene';
import { EngineScene, ENGINE_KEY } from '../combo/EngineScene';

export const KEY = 'stack-practice';
const gold = '#ffcf77',
  cream = '#fff0ce',
  mint = '#8ceac6',
  rose = '#ffa39e',
  muted = '#cfbfda';
const names = [...Object.keys(decks), 'Tactics', 'Burst', 'Finisher'];
/** Brief 004: the three rule sets Tom compares. */
type Mode = 'original' | 'adapt' | 'long';
const modes: Mode[] = ['original', 'adapt', 'long'];
const modeName: Record<Mode, string> = { original: 'Original', adapt: 'Adapt', long: 'Adapt Long' };
const modeSetup: Record<Mode, Setup> = { original: ORIGINAL, adapt: ADAPT, long: ADAPT_LONG };
/**
 * Two real seeded openings for the Tactics deck (Workshop with Riposte, Ambush and Brace for
 * Impact). Same seed and player deck, so the same opening hand; only the rival differs.
 */
export const ADAPT_DEALS = { seed: 36, attack: 'Fortress', other: 'Storm' };
const rivalId: Record<string, string> = {
  Fortress: 'oliver',
  Venom: 'violet',
  Workshop: 'max',
  Tactics: 'max',
  Storm: 'luna',
};
const speeds = ['Step', 'Auto', 'Instant'];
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
  private keepOne = false;
  /** Set once Tom picks a hand rule himself; until then it follows the mode's default. */
  private handChosen = false;
  private mode: Mode = 'original';
  private plan: string[] = [];
  private order: number[] = [];
  private selected = -1;
  private target = '';
  private guide = false;
  private info!: Phaser.GameObjects.Text;
  private aim?: Phaser.GameObjects.Graphics;
  private last = '';
  private phase = 'menu';
  /** The card carried over from the last round (Keep one), tagged until the next deal. */
  private kept = '';
  constructor() {
    super(KEY);
  }
  create(data: { from: string }) {
    this.from = data.from;
    // Brief 005: the Enemy Intent screen lives beside this one (added once, never replaces it).
    if (!this.game.scene.keys[INTENT_KEY]) this.scene.add(INTENT_KEY, IntentScene, false);
    if (!this.game.scene.keys[COMBO_KEY]) this.scene.add(COMBO_KEY, ComboScene, false);
    if (!this.game.scene.keys[ENGINE_KEY]) this.scene.add(ENGINE_KEY, EngineScene, false);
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
    // Destroy, don't detach: List.removeAll(true) only skips callbacks, so detached
    // objects kept their input handlers and old screens stayed clickable (brief 001 D1).
    for (const child of [...this.children.list]) child.destroy();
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
      this.mode === 'original'
        ? 'Build a combination. Save energy for a response. Both sides strike together.'
        : 'Build a combination. See their plan. Change yours. Both sides strike together.',
      cream,
    );
    this.button(
      985,
      157,
      220,
      'Try Enemy Intent  >',
      () => {
        this.scene.start(INTENT_KEY, { from: KEY });
      },
      true,
    );
    this.button(
      295,
      157,
      220,
      '<  Combo Playground',
      () => {
        this.scene.start(COMBO_KEY, { from: KEY });
      },
      true,
    );
    const art = ['heavy_swing', 'stonewall', 'counterpoint', 'bitter_brew', 'echo_pulse'];
    art.forEach((id, i) => {
      this.card(640 + (i - 2) * 160, 331, id);
    });
    const setup = modeSetup[this.mode];
    this.button(435, 462, 265, 'Mode · ' + modeName[this.mode] + ' · ' + n(setup.maxHp) + ' HP   >', () => {
      this.mode = modes[(modes.indexOf(this.mode) + 1) % modes.length] ?? 'original';
      if (!this.handChosen) this.keepOne = this.mode !== 'original';
      this.menu();
    });
    this.button(845, 462, 265, this.keepOne ? 'Hand rule · Keep one' : 'Hand rule · Fresh five', () => {
      this.keepOne = !this.keepOne;
      this.handChosen = true;
      this.menu();
    });
    for (const a of [0, 1] as const)
      this.button(435 + 410 * a, 508, 265, (a ? 'Rival   ' : 'You   ') + this.decks[a] + '   >', () => {
        this.decks[a] = names[(names.indexOf(this.decks[a]) + 1) % names.length] ?? 'Workshop';
        this.menu();
      });
    this.button(
      640,
      508,
      115,
      'Deal',
      () => {
        this.seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 37;
        this.startDuel(false);
      },
      true,
    );
    this.button(640, 554, 300, 'Replay seed ' + n(this.seed) + ' · ' + modeName[this.mode], () => {
      this.startDuel(false);
    });
    this.button(343, 600, 290, 'Guided duel · Original', () => {
      this.decks = ['Workshop', 'Fortress'];
      this.seed = 37;
      this.startDuel(true);
    });
    for (const [x, title, rival] of [
      [640, 'Adapt deal A · big attack', ADAPT_DEALS.attack],
      [937, 'Adapt deal B · draw engine', ADAPT_DEALS.other],
    ] as const)
      this.button(x, 600, 290, title, () => {
        this.decks = ['Tactics', rival];
        this.seed = ADAPT_DEALS.seed;
        this.startDuel(false);
      });
    this.button(420, 650, 182, 'Back', () => {
      this.scene.start(this.from);
    });
    this.speedButton(640, 650);
    this.button(860, 650, 182, 'Combat Lab', () => {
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
    // The guided duel is always the original lesson: Original rules, Fresh five.
    this.model = new Duel(
      this.decks,
      this.seed,
      !guide && this.keepOne,
      guide ? ORIGINAL : modeSetup[this.mode],
    );
    this.last = '';
    this.kept = '';
    this.fresh();
  }
  private fresh(keep?: string) {
    this.plan = [];
    this.order = [];
    this.resetPick();
    this.paint(true, false, keep);
  }
  private resetPick() {
    this.selected = -1;
    this.target = '';
  }
  private stats(x: number, y: number, b: Board, foe: boolean, hurt = false) {
    const id = foe ? (rivalId[this.decks[1]] ?? 'oliver') : PLAYER_PORTRAIT;
    return new StackPanel(this, {
      x,
      y,
      foe,
      name: foe ? id.toUpperCase() : 'YOU',
      portrait: id,
      board: b,
      powers: b.powers.map(label),
      hurt,
      maxHp: this.model.setup.maxHp,
    });
  }
  private hint(s: string) {
    this.info.setText(s);
  }
  private change(next: string[]) {
    const c = this.model.locked;
    if (!(c ? valid(c, next) : legal(this.model.state, next))) {
      playSfx('deny');
      this.hint(
        whyIllegal(this.model.state, next, c?.l) ||
          'That move would break a lock or exceed your plan budget.',
      );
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

  private paint(dealing = false, flip = false, keep?: string) {
    this.clear('turn');
    const m = this.model,
      v = m.state,
      c = m.locked,
      locked = c?.l ?? reveal(v, this.plan, this.order);
    const used = c?.used ?? [],
      adapt = m.setup.mode === 'adapt',
      // Adapt has no reserve: after reveal, show what is left of the revealed plan's budget.
      free = c
        ? adapt
          ? c.l.limit - budget(this.plan, v.draws.length)
          : reserve(v, c.l, used)
        : v.energy - budget(this.plan, v.draws.length);
    const seen = m.seen,
      shown = m.shown,
      own = [...v.draws, ...this.plan];
    const preview = build(
      v.self,
      v.foe,
      { cards: own, replies: used, ...(c?.seen ? { seen: c.seen } : {}) },
      { cards: shown, replies: [] },
    );
    // Conditional cards (Tactics deck) in hand or plan, and the revealed rival slots that trigger them.
    const sources = new Map<number, string[]>();
    if (c?.seen)
      for (const id of new Set([...v.hand].filter((x) => CONDITIONAL.has(x))))
        for (const i of condition(id, c.seen).sources) sources.set(i, [...(sources.get(i) ?? []), label(id)]);
    const goal = this.guide && m.round === 1;
    this.button(88, 32, 144, 'Exit practice', () => {
      this.menu();
    });
    this.text(260, 32, 'ROUND ' + n(m.round), gold, 18);
    this.text(580, 32, c ? (adapt ? '02   ADAPT' : '02   REACT') : '01   PLAN', c ? gold : mint, 21);
    this.text(859, 32, (this.guide ? 'Guided' : modeName[this.mode]) + '  •  Seed ' + n(this.seed), muted);
    this.speedButton(1128, 32);
    this.stats(119, 148, v.foe, true);
    this.stats(119, 338, v.self, false);
    this.box(607, 148, 750, 148, 0x382535, 0x885669);
    this.box(607, 338, 750, 148, 0x203338, 0x417f78);
    this.text(
      606,
      241,
      c && adapt
        ? 'Both plans revealed. Changes stay secret until you both clash.'
        : c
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
      this.target
        ? 'Pick a target'
        : goal
          ? 'First duel'
          : c
            ? adapt
              ? 'Adapt your plan'
              : 'Your response'
            : 'Your plan',
      gold,
      18,
    );
    const editable = !!c && !c.l.full && c.l.indices.length < this.plan.length;
    const canAdapt = adapt && !!c && m.canAdapt;
    let tip = adapt
      ? c
        ? canAdapt
          ? 'Swap or reorder unlocked cards, then Clash. You can only spend what your revealed plan committed.'
          : 'No other legal plan. Clashing with your revealed plan.'
        : 'Click or drag cards to queue. Your priciest card locks at reveal. Unspent energy is lost.'
      : c
        ? editable
          ? 'Use a gold button to react. Select an unlocked card to replace it.'
          : 'Use a gold button to react. Your plan is fully locked.'
        : 'Click or drag cards to queue. Unspent energy pays for reactions.';
    const hand = remaining(v.hand, [...this.plan, ...used.map((r) => r.id)]) ?? [];
    if (!adapt && c && free > 0 && !hand.some((id) => !reactionBlock(c, this.plan, shown, id)))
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
    this.text(
      1129,
      252,
      n(free) + (adapt ? (c ? ' budget left' : ' energy unused') : c ? ' reserved' : ' energy free'),
      gold,
      18,
    );
    const refund = refundUse(this.plan, v.draws.length, v.energy);
    const paid = refund.enables === undefined ? '' : (this.plan[refund.enables] ?? '');
    if (refund.refund)
      fitText(
        this.text(
          1129,
          218,
          paid
            ? 'Flicker +' + n(refund.refund) + ' energy pays for ' + label(paid)
            : refund.saved
              ? 'Flicker +' + n(refund.saved) + ' energy kept for reactions'
              : 'Flicker +' + n(refund.refund) + ' energy, not needed',
          mint,
        ),
        236,
        19,
        10,
      );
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
      c ? (adapt ? 'Clash' : 'Resolve both stacks') : adapt ? 'Reveal plan' : 'Reveal & reserve ' + n(free),
      () => {
        if (c) {
          const outcome = m.resolve(this.plan);
          this.play(outcome, [v.self, v.foe], hand, paid);
        } else {
          m.reveal(this.plan, this.order);
          this.resetPick();
          playSfx('cardFlip');
          this.paint(false, true);
          // Adapt: with no distinct legal alternative, show the reveal briefly and clash.
          if (adapt && !m.canAdapt)
            this.time.delayedCall(this.speed === 2 ? 600 : 1500, () => {
              const h = remaining(m.state.hand, this.plan) ?? [];
              this.play(m.resolve(this.plan), [v.self, v.foe], h, paid);
            });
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
            ? adapt
              ? 'Undo changes'
              : used.some((r) => r.id !== 'deep_breath' && r.id !== 'arcane_note')
                ? 'Undo response'
                : 'Review locks'
            : 'Clear plan',
        () => {
          if (c && adapt) {
            if (this.plan.join() === c.l.original.join()) this.hint('Your plan is unchanged.');
            else this.change([...c.l.original]);
          } else if (this.target) {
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
        canReact(v, c.l, this.plan, used, shown, {
          id: this.target,
          target: index,
        })
      );
      const frozen = i < 0 || (!!c && exposed);
      const edge = can || (!enemy && this.selected === i && i >= 0) ? 0xffcf77 : enemy ? 0xb76982 : 0x65bda7;
      const bg = this.box(x, y, w, 124, enemy ? 0x512d46 : 0x25484b, edge);
      if (can) bg.setStrokeStyle(5, edge);
      const triggers = enemy ? sources.get(index) : undefined;
      if (triggers) bg.setStrokeStyle(4, 0x8ceac6);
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
        if (triggers) fitText(this.text(x, y + 30, '→ ' + triggers.join(', '), mint, 10), w - 6, 10, 8);
        else if (!enemy && c?.seen && CONDITIONAL.has(id)) {
          const bonus = conditionText(id, c.seen);
          fitText(this.text(x, y + 30, bonus || 'Not active', bonus ? mint : muted, 10), w - 6, 10, 8);
        } else if (!enemy && flickerRefund(id, index)) {
          const badge = this.text(x, y + 25, 'Refund +1', gold);
          fitText(badge, w - 6, 19, 10);
        } else if (!enemy && i >= 0 && i === refund.enables) {
          const badge = this.text(x, y + 25, 'Paid by refund', mint);
          fitText(badge, w - 6, 19, 10);
        }
        if (flip && enemy && this.speed < 2)
          this.tweens.add({
            targets: art,
            scaleX: { from: 0, to: art.scaleX },
            duration: 250,
          });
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
      const description = adapt ? undefined : reactions[id];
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
      if (id === this.kept && hand.indexOf(id) === i) this.keptTag(card);
      if (dealing && this.speed < 2 && !(i === 0 && id === keep))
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
      else if (c?.seen && CONDITIONAL.has(id)) {
        const bonus = conditionText(id, c.seen);
        fitText(
          this.text(x, 678, bonus ? 'Active · ' + bonus : 'Not active', bonus ? mint : muted),
          Math.min(139, Math.floor(1090 / hand.length)),
          24,
          12,
        );
      }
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
        : this.last ||
            (adapt
              ? 'Your most expensive card locks at reveal. Draws lock at the front.'
              : 'Hover over dual-purpose cards to see their reaction ability.'),
      muted,
    );
    if (this.target) this.aim = this.add.graphics().setDepth(100);
  }

  private play(r: Result, before: Pair<Board>, unplayed: string[], paid = '') {
    const cues = [...r.cues.filter((c) => c.kind === 'react'), ...r.cues.filter((c) => c.kind !== 'react')];
    const stacks = [cues.filter((c) => !c.actor), cues.filter((c) => c.actor)];
    const cursor: Pair<number> = [0, 0];
    const active: Pair<Cue | undefined> = [undefined, undefined];
    const effects: Pair<string> = ['', ''];
    let auto = this.speed === 1;
    let step = 0;
    const done = () => {
      this.clear('result');
      const [you, rival] = r.after;
      const winner =
        !you.hp && !rival.hp
          ? 'Mutual knockout'
          : !you.hp
            ? 'Defeat'
            : !rival.hp
              ? 'Victory'
              : 'Practice limit';
      this.last = 'Last round    •    You ' + n(you.hp) + ' HP    /    Rival ' + n(rival.hp) + ' HP';
      this.text(640, 92, this.model.done ? winner : 'Round ' + n(this.model.round) + ' complete', gold, 32);
      for (const side of [0, 1] as const) {
        const x = side ? 884 : 396;
        const incoming = r.sums[side ? 0 : 1];
        this.stats(x, 225, r.after[side], !!side, r.hits[side] > 0);
        this.text(
          x,
          326,
          n(incoming.attack + incoming.reduced) +
            ' incoming   −   ' +
            n(incoming.reduced) +
            ' prevented   −   ' +
            n(r.blocked[side]) +
            ' shield',
          cream,
        );
        this.text(
          x,
          359,
          n(r.hits[side]) +
            ' attack damage   •   ' +
            n(r.tick[side]) +
            ' poison damage   •   ' +
            n(r.healed[side]) +
            ' healed',
          side ? rose : mint,
        );
        if (incoming.breaks) this.text(x, 386, 'Shield shattered before impact', rose);
      }
      const responses = cues
        .filter((c) => c.kind === 'react')
        .map(
          (c) =>
            (c.actor ? 'Rival' : 'You') + ' used ' + label(c.id) + (c.target ? ' on ' + label(c.target) : ''),
        );
      const adapt = this.model.setup.mode === 'adapt';
      const [mineChanged, rivalChanged] = this.model.adapted;
      this.text(
        640,
        420,
        adapt
          ? (mineChanged ? 'You adapted your plan' : 'You kept your plan') +
              '   /   ' +
              (rivalChanged ? 'Rival adapted its plan' : 'Rival kept its plan')
          : responses.join('   /   ') || 'No reaction cards played',
        muted,
        16,
        1040,
      );
      if (this.model.done) {
        if (you.hp !== rival.hp) playSfx(you.hp ? 'victory' : 'defeat');
        this.button(
          640,
          552,
          272,
          'Rematch same deal',
          () => {
            this.startDuel(false);
          },
          true,
        );
        // One click to the same seed, decks and hand rule under the other rule sets.
        const others = this.guide ? [] : modes.filter((x) => x !== this.mode);
        others.forEach((other, i) => {
          this.button(640 + (i ? 150 : -150), 600, 280, 'Same seed · ' + modeName[other], () => {
            this.mode = other;
            this.keepOne = this.model.keepOne;
            this.startDuel(false);
          });
        });
      } else {
        const choices = this.model.carryOptions;
        if (choices.length) {
          this.text(640, 462, 'Choose one unplayed card to keep', mint, 18);
          choices.forEach((id, i) => {
            const width = Math.min(140, Math.floor(1120 / choices.length) - 8);
            this.button(
              640 + center(i, choices.length, 1120 - width, width + 8),
              510,
              width,
              label(id),
              () => {
                this.model.carry(id);
                this.depart(unplayed, id);
              },
              true,
            );
          });
        }
        this.button(
          640,
          576,
          272,
          choices.length ? 'Discard all and continue' : 'Next round',
          () => {
            this.depart(unplayed);
          },
          !choices.length,
        );
      }
      this.button(440, 650, 210, 'Practice menu', () => {
        this.menu();
      });
      this.button(
        840,
        650,
        275,
        this.model.keepOne ? 'Same seed · Fresh five' : 'Same seed · Keep one',
        () => {
          this.keepOne = !this.model.keepOne;
          this.startDuel(false);
        },
      );
    };
    if (this.speed === 2) {
      done();
      return;
    }
    const { notes, changed } = describeReactions(r.cues);
    const targeted = new Set<Cue>();
    const latest = (side: 0 | 1): Totals | undefined => stacks[side]?.[cursor[side] - 1]?.totals;
    // Shown values from the previous step, so a panel only pops what just changed.
    const max = this.model.setup.maxHp;
    let shownBefore = project(before, [undefined, undefined], max);
    const panels = () => {
      const now = project(before, [latest(0), latest(1)], max);
      for (const side of [0, 1] as const) {
        const was = shownBefore[side];
        const panel = this.stats(
          side ? 1170 : 110,
          288,
          { ...before[side], shield: was.shield, poison: was.tick },
          !!side,
        );
        panel.preview(now[side], now[side].tick);
      }
      shownBefore = now;
    };
    const drawStack = (side: 0 | 1) => {
      const x = side ? 941 : 339,
        stack = stacks[side] ?? [];
      this.text(x, 119, side ? 'RIVAL STACK' : 'YOUR STACK', side ? rose : mint, 18);
      const gap = Math.min(52, Math.floor(516 / Math.max(1, stack.length)));
      stack.forEach((cue, i) => {
        const slot = x + center(i, stack.length, 516 - gap, gap);
        const current = cue === active[side],
          resolved = i < cursor[side],
          react = cue.kind === 'react';
        const edge = targeted.has(cue) ? 0xf29cff : resolved ? 0x73c5a7 : 0x846995;
        const box = this.box(
          slot,
          164,
          gap - 3,
          43,
          current ? (react ? 0x7b4a8f : 0xffcf77) : react ? 0x4b2f5e : 0x41374d,
          react ? 0xf29cff : edge,
        );
        if (react || targeted.has(cue)) box.setStrokeStyle(3, 0xf29cff);
        // The rival's cards stay face down until they resolve.
        if (side && !resolved && !current)
          this.add.image(slot, 164, tex.cardBack).setDisplaySize(Math.min(24, gap - 10), 34);
        else
          this.add
            .image(slot, 164, tex.cardArt(getCard(cue.id).artKey))
            .setDisplaySize(gap - 8, 25)
            .setAlpha(resolved ? 1 : 0.52);
        if (react) fitText(this.text(slot, 181, 'REACT', '#f6c2ff', 10), gap - 6, 10, 8);
      });
    };
    const impact = () => {
      this.clear('resolve');
      active[0] = active[1] = undefined;
      targeted.clear();
      cursor[0] = stacks[0]?.length ?? 0;
      cursor[1] = stacks[1]?.length ?? 0;
      this.text(640, 66, 'SHARED IMPACT', gold, 24);
      const final = project(before, [r.sums[0], r.sums[1]], max);
      const poisonDelay = 520;
      for (const side of [0, 1] as const) {
        drawStack(side);
        const x = side ? 941 : 339;
        const incoming = r.sums[side ? 0 : 1];
        const actualLoss = Math.max(0, before[side].hp + r.healed[side] - r.after[side].hp);
        const panel = this.stats(
          x,
          303,
          {
            ...before[side],
            shield: r.sums[side].shield,
            poison: before[side].poison,
          },
          !!side,
        );
        panel.impact(final[side], before[side], r.after[side], poisonDelay);
        this.text(
          x,
          420,
          n(incoming.attack + incoming.reduced) +
            ' incoming   −   ' +
            n(incoming.reduced) +
            ' prevented   −   ' +
            n(r.blocked[side]) +
            ' shield',
          cream,
        );
        this.text(
          x,
          458,
          n(r.hits[side]) + ' attack damage   +   ' + n(r.tick[side]) + ' poison damage',
          cream,
          18,
        );
        this.text(
          x,
          507,
          n(actualLoss) + ' HP lost   •   ' + n(r.healed[side]) + ' HP healed',
          side ? rose : mint,
          18,
        );
        if (incoming.breaks) this.text(x, 542, 'Shield shattered before impact', rose);
      }
      const biggest = Math.max(...r.hits);
      if (biggest) {
        playSfx(biggest >= 8 ? 'bigHit' : 'hit');
        this.cameras.main.shake(90 + biggest * 8, Math.min(0.012, 0.002 + biggest * 0.0006));
      }
      if (r.tick.some(Boolean))
        this.time.delayedCall(poisonDelay, () => {
          playSfx('poisonTick');
        });
      this.button(640, 632, 230, 'Round summary', done, true);
    };
    const show = (animate: boolean) => {
      this.clear('resolve');
      this.text(640, 66, 'RESOLVING STACKS', gold, 24);
      targeted.clear();
      for (const side of [0, 1] as const) {
        const cue = active[side];
        const aim = cue && notes.get(cue)?.target;
        if (aim) targeted.add(aim);
      }
      panels();
      for (const side of [0, 1] as const) {
        drawStack(side);
        const x = side ? 941 : 339,
          cue = active[side],
          latestCue = stacks[side]?.[cursor[side] - 1];
        if (cue) {
          if (animate) this.animateCard(cue, x, step, 1);
          else this.card(x, 288, cue.id, cue.kind === 'react');
        }
        if (!cue) this.text(x, 315, latestCue ? 'Waiting for impact' : 'Waiting to play', muted);
        const totals = latestCue?.totals;
        this.text(
          x,
          432,
          n(totals?.attack ?? 0) +
            ' attack   •   ' +
            n(totals?.shield ?? before[side].shield) +
            ' shield   •   +' +
            n((totals?.poison ?? before[side ? 0 : 1].poison) - before[side ? 0 : 1].poison) +
            ' poison',
          mint,
          18,
        );
        this.text(x, 477, effects[side], cue?.kind === 'react' ? '#f6c2ff' : cream, 16, 485);
      }
      const more = stacks.some((stack, side) => stack.length > (cursor[side] ?? 0));
      this.button(640, 639, 202, more ? 'Next step' : 'Show shared impact', advance, true);
      this.button(393, 639, 170, auto ? 'Pause' : 'Auto', () => {
        auto = !auto;
        show(false);
      });
      this.text(640, 684, auto ? 'Playing automatically' : 'Step at your own pace', muted);
      this.button(887, 639, 170, 'Skip to impact', impact);
      if (auto && more) this.time.delayedCall(1900, advance);
    };

    const advance = () => {
      const waiting = stacks.some((stack, side) => stack.length > (cursor[side] ?? 0));
      if (!waiting) {
        impact();
        return;
      }
      const reacting = stacks.some((stack, side) => stack[cursor[side] ?? 0]?.kind === 'react');
      for (const side of [0, 1] as const) {
        const stack = stacks[side] ?? [],
          index = cursor[side],
          cue = stack[index];
        active[side] = cue && (!reacting || cue.kind === 'react') ? cue : undefined;
        if (!active[side] || !cue) continue;
        const old = stack[index - 1]?.totals;
        const delta = (
          key: 'attack' | 'shield' | 'poison' | 'heal' | 'cleanse' | 'growth',
          initial: number,
        ) => cue.totals[key] - (old?.[key] ?? initial);
        const changes: string[] = [];
        for (const [key, initial, name] of [
          ['attack', 0, 'attack'],
          ['shield', before[side].shield, 'shield'],
          ['poison', before[side ? 0 : 1].poison, 'poison'],
          ['heal', 0, 'healing'],
          ['cleanse', 0, 'cleanse'],
          ['growth', 0, 'next-round energy'],
        ] as const) {
          const change = delta(key, initial);
          if (change) changes.push('+' + n(change) + ' ' + name);
        }
        if (cue.totals.breaks && !old?.breaks) changes.push('breaks shield at impact');
        if (cue.bonus) {
          const opp = this.model.lastSeen[side];
          const by = cue.bonus.sources.map((i) => opp[i]).filter((x): x is string => !!x);
          changes.push(
            'condition met' + (by.length ? ' (' + [...new Set(by.map(label))].join(', ') + ')' : ''),
          );
        }
        if (cue.totals.powers.length > (old?.powers.length ?? before[side].powers.length))
          changes.push('Power enters play');
        const note = changed.get(cue);
        if (note && cue.kind === 'play') {
          // The note already says what the attack became.
          const attack = changes.findIndex((c) => c.endsWith(' attack'));
          if (attack >= 0) changes.splice(attack, 1);
          changes.unshift(note);
        } else if (cue.totals.reduced > (old?.reduced ?? 0))
          changes.push(n(cue.totals.reduced - (old?.reduced ?? 0)) + ' damage prevented');
        const refund = refundOn(stack, index);
        if (refund)
          changes.push(
            '+' + n(refund) + ' energy refund' + (!side && paid ? ' paid for ' + label(paid) : ''),
          );
        const summary =
          cue.kind === 'cancel'
            ? (note ?? 'Cancelled')
            : cue.kind === 'react'
              ? (notes.get(cue)?.text ?? reactions[cue.id])
              : changes.join('   •   ') || 'No change to totals';
        effects[side] =
          cue.kind === 'react' ? (summary ?? 'Reaction') : label(cue.id) + ' · ' + (summary ?? '');
        cursor[side]++;
      }
      step++;
      show(true);
    };
    advance();
  }

  private depart(hand: string[], keep?: string) {
    this.clear('between');
    const discard = keep ? (remaining(hand, [keep]) ?? hand) : hand;
    this.text(640, 240, keep ? 'Keeping ' + label(keep) : 'Discarding unplayed cards', mint, 24);
    this.text(
      640,
      299,
      n(discard.length) + ' to discard   •   Round ' + n(this.model.round + 1) + ' next',
      cream,
      18,
    );
    const next = () => {
      this.model.next();
      this.guide = false;
      this.kept = keep ?? '';
      this.fresh(keep);
    };
    if (this.speed === 2) {
      next();
      return;
    }
    if (keep) this.card(185, 480, keep);
    discard.forEach((id, i) => {
      const card = this.card(660 + center(i, discard.length, 760, 112), 468, id);
      this.tweens.add({
        targets: card,
        x: 1130,
        y: 560,
        alpha: 0,
        duration: 420,
        delay: i * 65,
        ease: 'Cubic.In',
      });
    });
    this.time.delayedCall(690 + discard.length * 65, next);
  }
  /** A small gold tab on the card carried over from last round. */
  private keptTag(card: CardView) {
    const tag = addText(this, 70, -2, 'Kept', {
      color: '#392438',
      backgroundColor: '#ffcf77',
      fontSize: '10px',
      fontStyle: 'bold',
      padding: { x: 4, y: 1 },
    }).setOrigin(0.5);
    card.add(tag);
  }
  private animateCard(cue: Cue, x: number, step: number, speed: number) {
    const { id, kind, target, triggers } = cue,
      c = getCard(id);
    const cancel = kind === 'cancel',
      copy = kind === 'copy',
      react = kind === 'react';
    const color = cancel
      ? 0xf98980
      : react
        ? 0xf29cff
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
    // Reactions keep a pink frame so they never read as an ordinary play.
    if (react) this.add.rectangle(x, 288, 146, 202).setStrokeStyle(3, color).setDepth(-1);
    const rim = this.add.rectangle(x, 288, 150, 206, color, 0).setStrokeStyle(3, color);
    this.tweens.add({
      targets: rim,
      scale: 1.23,
      alpha: 0,
      duration: 500 * speed,
    });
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
        ? 'Reaction' + (target ? ' → ' + label(target) : '')
        : copy
          ? 'Copied'
          : rules(id);
    this.text(x, 539, msg, cancel ? rose : react ? '#f6c2ff' : gold, 16, 440);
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
      burst(this, x, 275, {
        distance: 116 + step * 5,
        color,
        count: 14 + step * 4,
        size: 4,
        speed,
      });
      if (triggers.length) playSfx('power');
      if (cancel)
        this.tweens.add({
          targets: card,
          alpha: 0,
          angle: 14,
          duration: 260 * speed,
        });
    });
  }
}
