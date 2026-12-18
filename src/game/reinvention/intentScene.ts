// Brief 005: the Enemy Intent practice screen. The enemy has already committed; the player sees
// its intent above their own plan, plans once and clashes. Resolution plays in place, pair by
// pair (Sequence) or as one shared impact (Whole). Every number comes from intent.ts/sequence.ts.
import Phaser from 'phaser';
import {
  budget,
  CONDITIONAL,
  condition,
  drawCount,
  flickerRefund,
  getCard,
  legal,
  whyIllegal,
} from './planning';
import { CardView } from '../ui/CardView';
import { addText, fitText } from '../ui/text';
import { PLAYER_PORTRAIT, TEXTURE_KEYS as tex } from '../scenes/keys';
import { playSfx } from '../audio/sound';
import { burst } from '../ui/fx';
import { remaining, type Board, type Pair } from '../lab/simultaneous';
import { build, type Cue } from './whole';
import { evaluate, type PairFrame, type Stack } from './sequence';
import {
  IntentDuel,
  INFOS,
  INTENT,
  knownDraws,
  type Clash,
  type Fixture,
  type Info,
  type IntentSetup,
  type Resolution,
} from './intent';
import { StackPanel } from '../practice/StackPanel';
import { project, type Projection } from '../practice/stackFeedback';
import { decks } from './duel';

export const INTENT_KEY = 'intent-practice';
const gold = '#ffcf77',
  cream = '#fff0ce',
  mint = '#8ceac6',
  rose = '#ffa39e',
  blue = '#9fc8ff',
  violet = '#c9a6ff',
  muted = '#cfbfda';
const n = String;
const label = (id: string) => getCard(id).name;
const rules = (id: string) =>
  id === 'grow' ? 'Gain 1 extra energy from next round (up to 8).' : getCard(id).text;
const center = (i: number, length: number, span: number, step: number) =>
  Math.round((i - (length - 1) / 2) * Math.min(step, span / Math.max(1, length - 1)));
const names = [...Object.keys(decks), 'Tactics', 'Burst', 'Finisher'];
const infoName: Record<Info, string> = { hidden: 'Hidden', partial: 'Partial', full: 'Full' };
const resName: Record<Resolution, string> = { whole: 'Whole', sequence: 'Sequence' };
const rivalId: Record<string, string> = {
  Fortress: 'oliver',
  Venom: 'violet',
  Workshop: 'max',
  Tactics: 'max',
  Storm: 'luna',
};
const speeds = ['Step', 'Auto', 'Instant'];

/** Real seeded openings: the same hand, two different visible threats (Partial shows one card). */
export const THREATS = { seed: 7, deck: 'Tactics', attack: 'Fortress', other: 'Venom' } as const;
/** Teaching fixtures (labelled on screen, never in the study). */
export const TIMING: Fixture = {
  names: ['Tactics', 'Fortress'],
  seed: 7,
  round: 1,
  hp: [80, 80],
  hand: ['guard_up', 'quick_jab', 'stonewall', 'heavy_swing', 'ramplate'],
  energy: 2,
  enemy: ['heavy_swing', 'guard_up'],
};
export const LATE: Fixture = {
  names: ['Tactics', 'Fortress'],
  seed: 7,
  round: 7,
  hp: [12, 4],
  hand: ['guard_up', 'quick_jab', 'haymaker', 'stonewall', 'heavy_swing'],
  energy: 6,
  enemy: ['guard_up', 'haymaker'],
};

/** Printed numbers on a card, short enough for a tile. */
function printed(id: string) {
  const c = getCard(id);
  const parts: string[] = [];
  for (const e of c.effects) {
    const amount = 'amount' in e ? (typeof e.amount === 'number' ? n(e.amount) : 'X') : '';
    if (e.op === 'damage') parts.push(amount + ' damage');
    else if (e.op === 'shield') parts.push(amount + ' shield');
    else if (e.op === 'poison') parts.push(amount + ' poison');
    else if (e.op === 'heal') parts.push('heal ' + amount);
    else if (e.op === 'cleanse') parts.push('cleanse ' + amount);
    else if (e.op === 'break_shield') parts.push('break shield');
    else if (e.op === 'draw') parts.push('draw ' + amount);
    else if (e.op === 'ramp') parts.push('+1 energy later');
  }
  if (c.type === 'power') parts.push('Power');
  return parts.join(' · ');
}

type Phase = 'menu' | 'plan' | 'resolve' | 'result';

export class IntentScene extends Phaser.Scene {
  private model!: IntentDuel;
  private from = 'stack-practice';
  private setup: IntentSetup = { ...INTENT };
  private decks: Pair<string> = ['Tactics', 'Fortress'];
  private seed = 7;
  private keepOne = true;
  private fixture: { f: Fixture; title: string } | undefined;
  private speed = 0;
  private plan: string[] = [];
  private selected = -1;
  private phase: Phase = 'menu';
  private info!: Phaser.GameObjects.Text;
  private kept = '';
  /** The last clash and its playback position. */
  private shown:
    { clash: Clash; before: Pair<Board>; stacks: Pair<Stack>; intent: string[]; hand: string[] } | undefined;
  private step = 0;
  private auto = false;
  constructor() {
    super(INTENT_KEY);
  }
  create(data: { from?: string }) {
    if (data.from) this.from = data.from;
    this.menu();
    this.input.keyboard?.on('keydown-ESC', this.escape, this);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ESC', this.escape, this);
    });
  }
  private escape = () => {
    if (this.phase === 'menu') this.scene.start(this.from, { from: 'title' });
    else if (this.phase === 'plan' && this.selected >= 0) {
      this.selected = -1;
      this.paint();
    } else this.menu();
  };

  // ---- Drawing helpers ------------------------------------------------------------------------
  private clear(phase: Phase) {
    this.phase = phase;
    this.time.removeAllEvents();
    this.tweens.killAll();
    for (const child of [...this.children.list]) child.destroy();
    this.cameras.main.setBackgroundColor(0x191624);
    for (let y = 0; y < 720; y += 48) this.add.rectangle(640, y + 23, 1280, 46, 0x241e31);
  }
  private text(x: number, y: number, s: string, color = cream, size = 16, w = 0) {
    return addText(this, x, y, s, {
      color,
      fontSize: n(size) + 'px',
      align: 'center',
      fontStyle: 'bold',
      lineSpacing: 3,
      ...(w ? { wordWrap: { width: w } } : {}),
    }).setOrigin(0.5);
  }
  private box(x: number, y: number, w: number, h: number, color = 0x30283f, edge = 0x645373) {
    this.add.rectangle(x, y + 4, w, h, 0x100f1a);
    return this.add.rectangle(x, y, w, h, color).setStrokeStyle(2, edge);
  }
  private button(
    x: number,
    y: number,
    w: number,
    title: string,
    fn: () => void,
    kind: 'plain' | 'primary' | 'on' = 'plain',
  ) {
    const primary = kind === 'primary',
      on = kind === 'on';
    const fill = primary ? 0xffcb72 : on ? 0x2f6f62 : 0x483958;
    const edge = primary ? 0xffeab5 : on ? 0x8ceac6 : 0x846995;
    const bg = this.box(x, y, w, 36, fill, edge);
    fitText(this.text(x, y, title, primary ? '#392438' : cream), w - 8, 28, 10);
    bg.setInteractive({ useHandCursor: true })
      .on('pointerover', () => bg.setStrokeStyle(3, 0xffdc8b))
      .on('pointerout', () => bg.setStrokeStyle(2, edge))
      .on('pointerdown', () => {
        playSfx('click');
        fn();
      });
    return bg;
  }
  private panel(x: number, y: number, b: Board, foe: boolean, hurt = false) {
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
      maxHp: this.setup.maxHp,
    });
  }
  private hint(s: string) {
    this.info.setText(s);
  }

  // ---- Menu ----------------------------------------------------------------------------------
  private menu() {
    this.clear('menu');
    this.box(640, 360, 1000, 640, 0x2b2539);
    this.text(640, 76, 'THE COLLECTOR    /    PRACTICE', mint, 18);
    this.text(640, 124, 'Enemy Intent', gold, 40);
    this.text(640, 168, 'The enemy commits first and shows its intent. You plan once. Clash.', cream);
    this.text(640, 214, 'WHAT YOU SEE', muted);
    INFOS.forEach((info, i) => {
      this.button(
        470 + i * 170,
        248,
        160,
        infoName[info],
        () => {
          this.setup = { ...this.setup, info };
          this.menu();
        },
        this.setup.info === info ? 'on' : 'plain',
      );
    });
    this.text(640, 290, 'HOW CARDS RESOLVE', muted);
    (['whole', 'sequence'] as const).forEach((r, i) => {
      this.button(
        555 + i * 170,
        324,
        160,
        resName[r],
        () => {
          this.setup = { ...this.setup, resolution: r };
          this.menu();
        },
        this.setup.resolution === r ? 'on' : 'plain',
      );
    });
    this.text(
      640,
      362,
      (this.setup.info === 'hidden'
        ? 'Hidden: you see how many cards it committed, not which.'
        : this.setup.info === 'partial'
          ? 'Partial: you see its most expensive card, in its real slot.'
          : 'Full: you see every card, in order.') +
        '   ' +
        (this.setup.resolution === 'whole'
          ? 'Whole: every card resolves, then all damage lands together.'
          : 'Sequence: card 1 meets card 1, then 2 meets 2. A knockout stops the rest.'),
      muted,
      12,
      900,
    );
    for (const a of [0, 1] as const)
      this.button(420 + a * 440, 410, 250, (a ? 'Enemy   ' : 'You   ') + this.decks[a] + '   >', () => {
        this.decks[a] = names[(names.indexOf(this.decks[a]) + 1) % names.length] ?? 'Workshop';
        this.menu();
      });
    this.button(
      640,
      410,
      150,
      'New deal',
      () => {
        this.seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 7;
        this.start();
      },
      'primary',
    );
    this.button(420, 456, 250, this.keepOne ? 'Hand rule · Keep one' : 'Hand rule · Fresh five', () => {
      this.keepOne = !this.keepOne;
      this.menu();
    });
    this.button(640, 456, 150, n(this.setup.maxHp) + ' HP both', () => undefined);
    this.button(860, 456, 250, 'Replay seed ' + n(this.seed), () => {
      this.start();
    });
    this.text(640, 506, 'EXAMPLES', muted);
    const examples: [string, () => void][] = [
      [
        'A · Heavy Swing shown',
        () => {
          this.example(THREATS.attack);
        },
      ],
      [
        'B · Bitter Brew shown',
        () => {
          this.example(THREATS.other);
        },
      ],
      [
        'Timing · teaching',
        () => {
          this.teach(TIMING, 'Timing (teaching fixture)');
        },
      ],
      [
        'Late fight · teaching',
        () => {
          this.teach(LATE, 'Late fight (teaching fixture)');
        },
      ],
    ];
    examples.forEach(([title, fn], i) => this.button(310 + i * 220, 540, 205, title, fn));
    this.text(
      640,
      590,
      'A and B: seed 7, the same hand. Oliver shows Heavy Swing, an 8 damage attack. Violet shows Bitter Brew, poison that shields do not stop.\n' +
        'Timing: the enemy commits Heavy Swing then Guard Up. Try Guard Up first, then Quick Jab first, in Sequence and in Whole.\n' +
        'Late fight: you have 12 health, the enemy 4. It commits Guard Up then Haymaker. Where does your lethal card go?',
      muted,
      12,
      960,
    );
    this.button(380, 650, 220, 'Stack practice', () => this.scene.start(this.from, { from: 'title' }));
    this.speedButton(640, 650);
    this.button(900, 650, 220, 'Back to title', () => this.scene.start('title'));
  }
  private speedButton(x: number, y: number) {
    this.button(x, y, 188, 'Speed   ' + (speeds[this.speed] ?? ''), () => {
      this.speed = (this.speed + 1) % 3;
      if (this.phase === 'menu') this.menu();
      else if (this.phase === 'plan') this.paint();
      else if (this.phase === 'resolve') {
        this.auto = this.speed === 1;
        if (this.speed === 2) this.result();
        else this.playback();
      }
    });
  }
  private example(enemy: string) {
    this.decks = [THREATS.deck, enemy];
    this.seed = THREATS.seed;
    this.fixture = undefined;
    this.start();
  }
  private teach(f: Fixture, title: string) {
    this.decks = [...f.names];
    this.seed = f.seed;
    this.fixture = { f, title };
    this.start();
  }
  /** Start (or restart) the current deal: same seed, decks, hand rule and fixture. */
  private start() {
    this.model = this.fixture
      ? IntentDuel.fixture(this.fixture.f, this.keepOne, this.setup)
      : new IntentDuel(this.decks, this.seed, this.keepOne, this.setup);
    this.kept = '';
    this.fresh();
  }
  private fresh() {
    this.plan = [];
    this.selected = -1;
    this.shown = undefined;
    this.paint(true);
  }

  // ---- Planning ------------------------------------------------------------------------------
  private change(next: string[]) {
    const v = this.model.state;
    if (!legal(v, next)) {
      playSfx('deny');
      this.hint(whyIllegal(v, next) || 'Not a legal plan.');
      return;
    }
    this.plan = next;
    this.selected = -1;
    playSfx('cardPlay');
    this.paint();
  }
  private use(id: string, at = -1) {
    if (drawCount(id)) {
      if (!this.model.draw(id, this.plan)) {
        playSfx('deny');
        this.hint('Not enough energy left to draw (or nothing left to draw).');
        return;
      }
      this.selected = -1;
      playSfx('cardDraw');
      this.paint(true);
      return;
    }
    const next = [...this.plan];
    if (at < 0 || at >= next.length) next.push(id);
    else next.splice(at, 0, id);
    this.change(next);
  }
  private move(from: number, to: number) {
    const next = [...this.plan];
    const [id] = next.splice(from, 1);
    if (!id) return;
    next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
    this.change(next);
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
    const ox = node.x,
      oy = node.y;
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
      if (Math.abs(x - ox) + Math.abs(y - oy) < 8 && !drag) return;
      drag = true;
      node.setPosition(x, y).setFillStyle(0xffce75, 0.35).setDepth(200);
    });
    node.on('dragend', (p: Phaser.Input.Pointer) => {
      if (!drag) return;
      down = false;
      node.setPosition(ox, oy).setFillStyle(0xffffff, 0.001).setDepth(0);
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
  /** Column layout shared by both rows, so position 1 sits over position 1. */
  private columns(count: number) {
    const width = Math.min(118, Math.floor(712 / Math.max(1, count)) - 8);
    return { width, x: (i: number) => 607 + center(i, count, 712 - width, width + 8) };
  }
  private header(title: string) {
    this.button(78, 32, 126, 'Menu', () => {
      this.menu();
    });
    this.text(206, 32, title, gold, 18);
    // One click replays this opening under another setting (same seed, decks, hand rule).
    INFOS.forEach((info, i) => {
      this.button(
        352 + i * 86,
        32,
        80,
        infoName[info],
        () => {
          this.setup = { ...this.setup, info };
          this.start();
        },
        this.setup.info === info ? 'on' : 'plain',
      );
    });
    (['whole', 'sequence'] as const).forEach((r, i) => {
      this.button(
        634 + i * 104,
        32,
        98,
        resName[r],
        () => {
          this.setup = { ...this.setup, resolution: r };
          this.start();
        },
        this.setup.resolution === r ? 'on' : 'plain',
      );
    });
    fitText(
      this.text(
        908,
        32,
        this.fixture
          ? this.fixture.title
          : 'Seed ' + n(this.seed) + (this.keepOne ? ' · Keep one' : ' · Fresh five'),
        muted,
        12,
      ),
      200,
      30,
      8,
    );
    this.speedButton(1128, 32);
  }
  private ownTotals(own: string[], shown: string[]) {
    const v = this.model.state;
    const draws = knownDraws(shown);
    if (this.setup.resolution === 'whole') {
      const t = build(
        v.self,
        v.foe,
        { cards: own, replies: [], seen: shown, foeDraws: draws.known },
        { cards: [], replies: [] },
      );
      return {
        damage: t.attack,
        shield: t.shield - v.self.shield,
        poison: t.poison - v.foe.poison,
        heal: t.heal,
        unsure: [] as string[],
      };
    }
    // Sequence: each card read on its own; amounts that depend on the clash are marked unsure.
    const unsure: string[] = [];
    let damage = 0,
      shield = 0,
      poison = 0,
      heal = 0;
    const self = { ...v.self, powers: [...v.self.powers] };
    own.forEach((id, i) => {
      const e = evaluate(id, self, v.foe, i + 1, { cards: own, seen: shown, foeDraws: draws.known });
      damage += e.damage;
      shield += e.shield;
      poison += e.poison;
      heal += e.heal;
      self.shield += e.shield;
      if (getCard(id).type === 'power') self.powers.push(id);
      if (
        getCard(id).effects.some(
          (x) => 'amount' in x && typeof x.amount !== 'number' && x.amount.stat !== 'cardsPlayedThisTurn',
        )
      )
        unsure.push(label(id));
    });
    return { damage, shield, poison, heal, unsure };
  }
  private paint(dealing = false) {
    this.clear('plan');
    const m = this.model,
      v = m.state,
      intent = m.intent,
      own = [...v.draws, ...this.plan],
      sequence = this.setup.resolution === 'sequence';
    const free = v.energy - budget(this.plan, v.draws.length);
    this.header('ROUND ' + n(m.round));
    this.panel(119, 148, v.foe, true);
    this.panel(119, 338, v.self, false);
    this.box(607, 148, 750, 148, 0x382535, 0x885669);
    this.box(607, 338, 750, 148, 0x203338, 0x417f78);
    const cols = this.columns(Math.max(intent.length, own.length, 1));
    const draws = knownDraws(intent);
    this.text(
      607,
      241,
      sequence
        ? 'Card 1 meets card 1, then 2 meets 2. Shields carry on. A knockout stops the rest.'
        : 'Every card resolves, then all damage lands together.',
      muted,
    );
    // Right panel.
    this.box(1129, 243, 262, 338);
    this.text(1129, 100, this.selected >= 0 ? 'Move or remove' : 'Your plan', gold, 18);
    const tip =
      this.selected >= 0
        ? 'Click another card in your plan to swap, drag it to a new position, or remove it.'
        : 'Click or drag cards from your hand. Drag cards in your plan to reorder. Clash when ready.';
    this.info = this.text(1129, 170, tip, cream, 16, 233);
    this.text(1129, 252, n(free) + ' energy left', gold, 18);
    const cap = v.energy + v.draws.reduce((s, id) => s + getCard(id).cost, 0);
    for (let i = 0; i < cap; i++)
      this.add
        .rectangle(1129 + center(i, cap, 197, 23), 282, 13, 13, i < free ? 0xffc866 : 0x51445d)
        .setAngle(45)
        .setStrokeStyle(2, 0xffdc94);
    this.button(
      1129,
      323,
      230,
      'Clash',
      () => {
        this.clash();
      },
      'primary',
    );
    if (this.selected >= 0) {
      this.button(1068, 373, 107, 'Remove', () => {
        this.change(this.plan.filter((_, i) => i !== this.selected));
      });
      this.button(1189, 373, 108, 'Cancel', () => {
        this.selected = -1;
        this.paint();
      });
    } else
      this.button(1129, 373, 230, 'Clear plan', () => {
        this.change([]);
      });

    // Enemy intent row.
    if (!intent.length) this.text(607, 148, 'The enemy passes this round', rose, 18);
    intent.forEach((id, i) => {
      const x = cols.x(i),
        w = cols.width;
      const bg = this.box(x, 148, w, 124, id ? 0x5a2c42 : 0x40283a, id ? 0xffa39e : 0x885669);
      if (id) {
        bg.setStrokeStyle(4, 0xffa39e);
        this.tweens.add({ targets: bg, alpha: { from: 1, to: 0.82 }, duration: 700, yoyo: true, repeat: -1 });
        const art = this.add.image(x, 143, tex.cardArt(getCard(id).artKey));
        art.setDisplaySize(Math.min(100, w - 10), Math.round((Math.min(100, w - 10) * 64) / 120));
        fitText(this.text(x, 102, label(id), cream), w - 8, 19, 10);
        fitText(this.text(x, 194, printed(id), rose, 12), w - 8, 14, 8);
      } else {
        this.add.image(x, 148, tex.cardBack).setDisplaySize(Math.min(70, w - 10), 96);
        this.text(x, 148, '?', cream, 24);
      }
      this.badge(x, 84, i + 1, id ? 0xffa39e : 0x9c7a92);
      const hit = this.add.rectangle(x, 148, w, 124, 0xffffff, 0.001).setInteractive();
      hit.on('pointerover', () => {
        this.hint(id ? label(id) + ' · ' + rules(id) : 'A concealed card. It is revealed at Clash.');
      });
      hit.on('pointerout', () => {
        this.hint(tip);
      });
    });

    // Player plan row: drop targets, placeholders where the enemy has a card and you have none.
    const at = (px: number) => {
      const len = Math.max(intent.length, own.length + 1, 1);
      const c = this.columns(len);
      let best = 0;
      for (let j = 0; j < len; j++) if (Math.abs(px - c.x(j)) < Math.abs(px - c.x(best))) best = j;
      return Math.max(0, best - v.draws.length);
    };
    if (!own.length && !intent.length) this.text(607, 338, 'Your plan goes here', mint, 18);
    const slots = Math.max(intent.length, own.length);
    for (let i = 0; i < slots; i++) {
      const id = own[i] ?? '',
        x = cols.x(i),
        w = cols.width,
        p = i - v.draws.length;
      const facing = intent[i];
      if (!id) {
        if (!sequence) continue;
        this.add.rectangle(x, 338, w, 124, 0x203338, 0.4).setStrokeStyle(2, 0x417f78, 0.6);
        fitText(this.text(x, 330, 'No card', muted, 12), w - 8, 14, 8);
        fitText(
          this.text(
            x,
            384,
            facing ? 'vs ' + label(facing) : facing === '' ? 'vs ?' : '',
            facing ? rose : muted,
            10,
          ),
          w - 6,
          12,
          8,
        );
        this.badge(x, 274, i + 1, 0x417f78);
        continue;
      }
      const selected = p >= 0 && p === this.selected;
      const bg = this.box(x, 338, w, 124, 0x25484b, selected ? 0xffcf77 : 0x65bda7);
      if (selected) bg.setStrokeStyle(4, 0xffcf77);
      if (sequence && facing) bg.setStrokeStyle(selected ? 4 : 3, selected ? 0xffcf77 : 0xffa39e);
      const art = this.add.image(x, 333, tex.cardArt(getCard(id).artKey));
      art.setDisplaySize(Math.min(100, w - 10), Math.round((Math.min(100, w - 10) * 64) / 120));
      fitText(this.text(x, 292, label(id), cream), w - 8, 19, 10);
      // One certain note per tile: condition, refund, draw, then what it meets.
      const note = this.note(id, i, intent);
      if (note) fitText(this.text(x, 368, note.text, note.color, 10), w - 6, 12, 8);
      if (p < 0) this.text(x, 386, 'Draw · paid', gold, 10);
      else if (sequence)
        fitText(
          this.text(
            x,
            386,
            facing ? 'vs ' + label(facing) : intent[i] === '' ? 'vs ?' : 'vs nothing',
            facing ? rose : muted,
            10,
          ),
          w - 6,
          12,
          8,
        );
      this.badge(x, 274, i + 1, 0x65bda7);
      const hit = this.add.rectangle(x, 338, w, 124, 0xffffff, 0.001);
      const hover = (on: boolean) => {
        this.hint(on ? label(id) + ' · ' + rules(id) : tip);
      };
      if (p < 0)
        hit
          .setInteractive()
          .on('pointerover', () => {
            hover(true);
          })
          .on('pointerout', () => {
            hover(false);
          });
      else
        this.pointer(
          hit,
          () => {
            if (this.selected >= 0 && this.selected !== p) {
              const next = [...this.plan];
              const a = next[this.selected],
                b = next[p];
              if (a && b) {
                next[this.selected] = b;
                next[p] = a;
                this.change(next);
              }
            } else {
              this.selected = this.selected === p ? -1 : p;
              this.paint();
            }
          },
          (px, py) => {
            if (py > 450) this.change(this.plan.filter((_, k) => k !== p));
            else if (py > 262 && py < 413) this.move(p, at(px));
          },
          hover,
        );
    }
    // What the plan adds up to: certain values only.
    const t = this.ownTotals(own, intent);
    const ambushUnsure = own.includes('ambush') && draws.unsure;
    this.text(
      612,
      437,
      'YOUR CARDS     ' +
        n(t.damage) +
        (ambushUnsure ? '+?' : '') +
        ' damage     /     ' +
        n(t.shield) +
        ' shield     /     ' +
        n(t.poison) +
        ' poison     /     ' +
        n(t.heal) +
        ' heal' +
        (t.unsure.length
          ? '     •     ' + t.unsure.join(', ') + ' depends on the clash'
          : '     •     before enemy cards'),
      mint,
      12,
    );
    // Hand.
    const hand = remaining(v.hand, this.plan) ?? [];
    hand.forEach((id, i) => {
      const x = 640 + center(i, hand.length, 1090, 159),
        y = 557;
      const playable = drawCount(id)
        ? free >= getCard(id).cost && v.available > 0
        : legal(v, [...this.plan, id]);
      const card = new CardView(
        this,
        x - 70,
        y - 98,
        { cardId: id, instanceId: 0 },
        { ...getCard(id), text: rules(id) },
      );
      card.setPlayable(playable);
      if (id === this.kept && hand.indexOf(id) === i) this.tag(card, 'Kept');
      if (dealing && this.speed < 2)
        this.tweens.add({
          targets: card,
          x: { from: 10, to: x - 70 },
          y: { from: 650, to: y - 98 },
          duration: this.speed ? 100 : 245,
          delay: i * 35,
          ease: 'Cubic.Out',
        });
      const hit = this.add.rectangle(x, y, 140, 196, 0xffffff, 0.001);
      const cond = this.conditionNote(id, intent);
      if (cond) fitText(this.text(x, 678, cond.text, cond.color, 12), 139, 24, 10);
      else if (drawCount(id))
        fitText(this.text(x, 678, 'Draw now · costs ' + n(getCard(id).cost), muted, 12), 139, 24, 10);
      this.pointer(
        hit,
        () => {
          this.use(id);
        },
        (px, py) => {
          if (py > 262 && py < 413) this.use(id, at(px));
        },
        (on) => {
          this.hint(on ? label(id) + ' · ' + rules(id) : tip);
          if (!this.tweens.isTweening(card)) card.setY(y - 98 - (on ? 10 : 0)).setDepth(on ? 8 : 0);
        },
      );
    });
    if (!hand.length) this.text(640, 551, 'Your hand is empty', muted);
    if (v.hand.some((id) => CONDITIONAL.has(id)))
      fitText(
        this.text(
          640,
          708,
          'Riposte and Brace read the enemy cards you can see now. Ambush counts the draw cards the enemy really used.',
          muted,
          12,
        ),
        1200,
        16,
        8,
      );
  }
  private badge(x: number, y: number, k: number, color: number) {
    this.add.circle(x, y, 10, 0x191624).setStrokeStyle(2, color);
    this.text(x, y, n(k), cream, 10);
  }
  private tag(card: CardView, s: string) {
    const t = addText(this, 70, -2, s, {
      color: '#392438',
      backgroundColor: '#ffcf77',
      fontSize: '10px',
      fontStyle: 'bold',
      padding: { x: 4, y: 1 },
    }).setOrigin(0.5);
    card.add(t);
  }
  /** A conditional card's bonus as far as the shown intent makes it certain. */
  private conditionNote(id: string, intent: string[]) {
    if (!CONDITIONAL.has(id)) return undefined;
    const d = knownDraws(intent);
    if (id === 'ambush') {
      const known = 3 * d.known;
      return d.unsure
        ? { text: (known ? '+' + n(known) : '+0') + ' · more if hidden draws', color: muted }
        : known
          ? { text: 'Active · +' + n(known) + ' damage', color: mint }
          : { text: 'No enemy draws', color: muted };
    }
    const c = condition(id, intent, d.known);
    const bonus = c.damage ? '+' + n(c.damage) + ' damage' : c.shield ? '+' + n(c.shield) + ' shield' : '';
    return bonus
      ? { text: 'Active · ' + bonus, color: mint }
      : { text: 'Not active (none shown)', color: muted };
  }
  private note(id: string, index: number, intent: string[]) {
    const cond = this.conditionNote(id, intent);
    if (cond) return cond;
    if (flickerRefund(id, index)) return { text: 'Refund +1', color: gold };
    return undefined;
  }

  // ---- Clash and playback --------------------------------------------------------------------
  private clash() {
    const v = this.model.state;
    if (!legal(v, this.plan)) {
      playSfx('deny');
      return;
    }
    const intent = this.model.intent;
    const hand = remaining(v.hand, this.plan) ?? [];
    const { result, before, stacks } = this.model.clash(this.plan);
    this.shown = {
      clash: result,
      before,
      stacks,
      intent,
      hand,
    };
    playSfx('cardFlip');
    this.step = 0;
    this.auto = this.speed === 1;
    if (this.speed === 2) this.result();
    else this.playback(true);
  }
  /** Number of playback steps: Sequence pairs (+ the poison tick), or Whole positions + impact. */
  private steps() {
    const s = this.shown;
    if (!s) return 0;
    if (s.clash.kind === 'sequence') return s.clash.result.frames.length + (s.clash.result.tick ? 1 : 0);
    return Math.max(s.stacks[0].cards.length, s.stacks[1].cards.length) + 1;
  }
  private playback(flip = false) {
    const s = this.shown;
    if (!s) return;
    this.clear('resolve');
    const total = this.steps();
    const k = Math.min(this.step, total - 1);
    const seq = s.clash.kind === 'sequence' ? s.clash.result : undefined;
    const whole = s.clash.kind === 'whole' ? s.clash.result : undefined;
    const length = Math.max(s.stacks[0].cards.length, s.stacks[1].cards.length, 1);
    const cols = this.columns(length);
    this.header('ROUND ' + n(this.model.round));
    // Which column is active, and which are done or skipped.
    const frame: PairFrame | undefined = seq?.frames[k];
    const tickStep = !!seq && !frame;
    const impactStep = !!whole && k === total - 1;
    const active = seq ? (frame ? frame.index : -1) : impactStep ? -1 : k;
    const doneUpTo = seq ? (frame ? frame.index - 1 : length) : impactStep ? length : k - 1;
    const skippedFrom = seq && seq.ended === 'ko' ? seq.frames.length : Infinity;
    // Panels: the board before this step, then the step's change animated in place.
    const poisonDelay = 520;
    if (seq && frame) {
      for (const a of [0, 1] as const) {
        const side = frame.sides[a];
        const b = frame.before[a];
        const panel = this.panel(
          a ? 119 : 119,
          a ? 148 : 338,
          { ...b, shield: b.shield + side.effect.shield },
          !!a,
        );
        const p: Projection = {
          hp: frame.after[a].hp,
          shield: b.shield + side.effect.shield,
          shieldLeft: frame.after[a].shield,
          blocked: side.blocked,
          hit: side.hit,
          tick: 0,
          healed: side.healed,
          breaks: side.shattered > 0,
        };
        panel.impact(p, b, frame.after[a], poisonDelay);
        this.gains(
          a ? 119 : 119,
          a ? 148 : 338,
          side.effect.shield,
          frame.sides[a ? 0 : 1].effect.poison,
          side.cleansed,
        );
      }
      this.sfx(frame.sides[0].hit + frame.sides[1].hit, frame.sides[0].blocked + frame.sides[1].blocked);
    } else if (seq && seq.tick) {
      const t = seq.tick;
      for (const a of [0, 1] as const) {
        const panel = this.panel(119, a ? 148 : 338, t.before[a], !!a);
        panel.impact(
          {
            hp: t.after[a].hp,
            shield: t.before[a].shield,
            shieldLeft: t.before[a].shield,
            blocked: 0,
            hit: 0,
            tick: t.damage[a],
            healed: 0,
            breaks: false,
          },
          t.before[a],
          t.after[a],
          120,
        );
      }
      playSfx('poisonTick');
    } else if (whole) {
      if (impactStep) {
        const final = project(s.before, [whole.sums[0], whole.sums[1]], this.setup.maxHp);
        for (const a of [0, 1] as const) {
          const panel = this.panel(119, a ? 148 : 338, { ...s.before[a], shield: whole.sums[a].shield }, !!a);
          panel.impact(final[a], s.before[a], whole.after[a], poisonDelay);
        }
        this.sfx(whole.hits[0] + whole.hits[1], whole.blocked[0] + whole.blocked[1]);
      } else {
        for (const a of [0, 1] as const) this.panel(119, a ? 148 : 338, s.before[a], !!a);
      }
    }
    this.box(607, 148, 750, 148, 0x382535, 0x885669);
    this.box(607, 338, 750, 148, 0x203338, 0x417f78);
    // Both final stacks, aligned by position.
    for (const a of [1, 0] as const) {
      const y = a ? 148 : 338;
      const cards = s.stacks[a].cards;
      if (!cards.length) this.text(607, y, a ? 'The enemy passes' : 'You pass', a ? rose : mint, 18);
      cards.forEach((id, i) => {
        const x = cols.x(i),
          w = cols.width;
        const skipped = i >= skippedFrom;
        const on = i === active,
          done = i <= doneUpTo && !skipped;
        const bg = this.box(
          x,
          y,
          w,
          124,
          on ? (a ? 0x7a3550 : 0x2f6a5f) : a ? 0x512d46 : 0x25484b,
          on ? 0xffcf77 : a ? 0xb76982 : 0x65bda7,
        );
        if (on) bg.setStrokeStyle(5, 0xffcf77);
        const art = this.add.image(x, y - 5, tex.cardArt(getCard(id).artKey));
        art.setDisplaySize(Math.min(100, w - 10), Math.round((Math.min(100, w - 10) * 64) / 120));
        fitText(this.text(x, y - 46, label(id)), w - 8, 19, 10);
        this.badge(x, y - 64, i + 1, a ? 0xffa39e : 0x65bda7);
        // Concealed enemy cards turn over at the start of the playback.
        if (flip && a && !s.intent[i] && this.speed < 2)
          this.tweens.add({
            targets: art,
            scaleX: { from: 0, to: art.scaleX },
            duration: 260,
            delay: 60 * i,
          });
        if (skipped) {
          bg.setAlpha(0.4);
          art.setAlpha(0.3);
          fitText(this.text(x, y + 40, 'Skipped · knocked out', muted, 10), w - 6, 12, 8);
        } else if (on) {
          const line = this.cardLine(a, i, k);
          if (line) fitText(this.text(x, y + 40, line.text, line.color, 10), w - 6, 12, 8);
          this.tweens.add({ targets: [bg, art], y: '-=6', duration: 140, yoyo: true });
        } else if (!done) art.setAlpha(0.55);
        else this.text(x, y + 43, '✓', mint, 12);
      });
    }
    // Arrows from the active cards to whoever they affect.
    if (active >= 0) for (const a of [0, 1] as const) this.arrows(a, active, cols.x(active), k);
    // What happened, in words, between the rows.
    fitText(this.text(607, 241, this.caption(k), cream, 12), 740, 16, 8);
    this.detail(k);
    // Right panel: progress, breakdown, controls.
    this.box(1129, 243, 262, 338);
    this.text(
      1129,
      100,
      seq
        ? tickStep
          ? 'Poison'
          : 'Pair ' + n(active + 1) + ' of ' + n(length)
        : impactStep
          ? 'Shared impact'
          : 'Position ' + n(k + 1),
      gold,
      18,
    );
    this.breakdown(k);
    const last = this.step >= total - 1;
    this.button(
      1129,
      323,
      230,
      last ? 'See result' : this.auto ? 'Pause' : 'Next',
      () => {
        if (this.auto && !last) {
          this.auto = false;
          this.playback();
        } else this.advance();
      },
      'primary',
    );
    this.button(1129, 373, 230, 'Skip to result', () => {
      this.result();
    });
    if (this.auto && !last)
      this.time.delayedCall(1150, () => {
        this.advance();
      });
    else if (this.auto && last)
      this.time.delayedCall(1300, () => {
        this.result();
      });
  }
  private advance() {
    if (this.step >= this.steps() - 1) this.result();
    else {
      this.step++;
      this.playback();
    }
  }
  private sfx(hits: number, blocked: number) {
    if (hits >= 8) playSfx('bigHit');
    else if (hits) playSfx('hit');
    else if (blocked) playSfx('block');
  }
  /** Small floats for what impact() does not show: shield gained, poison applied, poison cleansed. */
  private gains(x: number, y: number, shield: number, poison: number, cleansed: number) {
    const lines: [string, string][] = [];
    if (shield) lines.push(['+' + n(shield) + ' shield', blue]);
    if (poison) lines.push(['+' + n(poison) + ' poison', violet]);
    if (cleansed) lines.push(['-' + n(cleansed) + ' poison', mint]);
    lines.forEach(([s, color], i) => {
      const t = this.text(x + 40, y + 4 + i * 16, s, color, 12).setDepth(150);
      this.tweens.add({ targets: t, y: t.y - 22, alpha: 0, delay: 700, duration: 700 });
    });
  }
  /** One line under an active card: what it did (Sequence) or added to the shared impact (Whole). */
  private cardLine(a: 0 | 1, i: number, k: number) {
    const s = this.shown;
    if (!s) return undefined;
    if (s.clash.kind === 'sequence') {
      const f = s.clash.result.frames[k];
      const e = f?.sides[a].effect;
      if (!e) return undefined;
      return { text: this.effectText(e) || 'no effect', color: a ? rose : mint };
    }
    const cue = this.cues(a)[i];
    if (!cue) return undefined;
    const prev = this.cues(a)[i - 1]?.totals;
    const d = cue.totals.attack - (prev?.attack ?? 0),
      sh = cue.totals.shield - (prev?.shield ?? s.before[a].shield);
    const parts = [d ? '+' + n(d) + ' damage' : '', sh ? '+' + n(sh) + ' shield' : ''].filter(Boolean);
    return { text: parts.join(' · ') || 'added', color: a ? rose : mint };
  }
  private cues(a: 0 | 1): Cue[] {
    const s = this.shown;
    return s?.clash.kind === 'whole' ? s.clash.result.cues.filter((c) => c.actor === a) : [];
  }
  private effectText(e: ReturnType<typeof evaluate>) {
    return [
      e.damage ? n(e.damage) + ' damage' : '',
      e.shield ? '+' + n(e.shield) + ' shield' : '',
      e.poison ? '+' + n(e.poison) + ' poison' : '',
      e.heal ? 'heal ' + n(e.heal) : '',
      e.cleanse ? 'cleanse ' + n(e.cleanse) : '',
      e.breaks ? 'shatter' : '',
      e.growth ? '+1 energy later' : '',
      e.bonus ? e.bonus.text + ' bonus' : '',
      e.triggers.length ? e.triggers.map(label).join(', ') : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  private arrows(a: 0 | 1, i: number, x: number, k: number) {
    const s = this.shown;
    if (!s) return;
    const id = s.stacks[a].cards[i];
    if (!id) return;
    let damage: number, shield: number, poison: number;
    if (s.clash.kind === 'sequence') {
      const e = s.clash.result.frames[k]?.sides[a].effect;
      damage = e?.damage ?? 0;
      shield = e?.shield ?? 0;
      poison = e?.poison ?? 0;
    } else {
      const c = getCard(id);
      damage = c.type === 'attack' ? 1 : 0;
      shield = c.effects.some((e) => e.op === 'shield') ? 1 : 0;
      poison = c.effects.some((e) => e.op === 'poison') ? 1 : 0;
    }
    const fromY = a ? 148 + 62 : 338 - 62;
    const own = { x: 64, y: a ? 126 : 316 },
      foe = { x: 64, y: a ? 316 : 126 };
    const g = this.add.graphics().setDepth(120);
    const line = (to: { x: number; y: number }, color: number) => {
      g.lineStyle(4, color, 0.9).lineBetween(x, fromY, to.x + 46, to.y);
      g.fillStyle(color, 1).fillCircle(to.x + 46, to.y, 6);
    };
    if (damage) line(foe, 0xff6b6b);
    if (poison) line(foe, 0xb68cff);
    if (shield) line(own, 0x7fb2ff);
    this.tweens.add({ targets: g, alpha: { from: 1, to: 0.25 }, delay: 650, duration: 500 });
    if (damage && s.clash.kind === 'sequence')
      burst(this, x, a ? 148 : 338, { color: [0xffcf77, 0xffffff], count: 8, distance: 30, depth: 130 });
  }
  private caption(k: number) {
    const s = this.shown;
    if (!s) return '';
    if (s.clash.kind === 'sequence') {
      const r = s.clash.result;
      const f = r.frames[k];
      if (!f) {
        const t = r.tick;
        return t
          ? 'End of round: poison deals ' +
              n(t.damage[0]) +
              ' to you and ' +
              n(t.damage[1]) +
              ' to the enemy, then wears off by 1.'
          : '';
      }
      const [me, foe] = f.sides;
      const said = (side: typeof me, who: string, them: string) => {
        const bits: string[] = [];
        if (side.shattered) bits.push(who + ' shield is shattered (' + n(side.shattered) + ')');
        if (side.blocked) bits.push(who + ' shield blocks ' + n(side.blocked));
        if (side.hit) bits.push(them + ' ' + n(side.hit));
        if (side.healed) bits.push(who + ' heal ' + n(side.healed));
        return bits;
      };
      const head =
        n(f.index + 1) +
        ' · ' +
        (me.id ? label(me.id) : 'No card') +
        ' meets ' +
        (foe.id ? label(foe.id) : 'no card') +
        ':  ';
      const parts = [...said(me, 'your', 'you lose'), ...said(foe, 'enemy', 'enemy loses')];
      const ko = f.after[0].hp <= 0 || f.after[1].hp <= 0;
      return (
        head +
        (parts.join(', ') || 'no damage gets through') +
        (ko
          ? f.after[0].hp <= 0 && f.after[1].hp <= 0
            ? '. Both are knocked out.'
            : '. Knockout: the rest is skipped.'
          : '.')
      );
    }
    const w = s.clash.result;
    if (k >= this.steps() - 1)
      return (
        'Shared impact: you take ' +
        n(w.hits[0]) +
        (w.blocked[0] ? ' (' + n(w.blocked[0]) + ' blocked)' : '') +
        ' and the enemy takes ' +
        n(w.hits[1]) +
        (w.blocked[1] ? ' (' + n(w.blocked[1]) + ' blocked)' : '') +
        (w.tick[0] || w.tick[1] ? '. Poison ' + n(w.tick[0]) + ' / ' + n(w.tick[1]) : '') +
        '.'
      );
    const mine = this.cues(0)[k]?.totals,
      theirs = this.cues(1)[k]?.totals;
    const sum = (t: typeof mine) => (t ? n(t.attack) + ' damage, ' + n(t.shield) + ' shield' : '');
    return (
      'Position ' +
      n(k + 1) +
      ' adds to the shared impact. So far: you ' +
      (sum(mine) || sum(this.cues(0).at(-1)?.totals) || 'nothing') +
      '   /   enemy ' +
      (sum(theirs) || sum(this.cues(1).at(-1)?.totals) || 'nothing') +
      '.'
    );
  }
  /** The active step for each side, in a large line under the board. */
  private detail(k: number) {
    const s = this.shown;
    if (!s) return;
    const who = (a: 0 | 1) => (a ? (rivalId[this.decks[1]] ?? 'oliver').toUpperCase() : 'YOU');
    const rows: [0 | 1, string][] = [];
    if (s.clash.kind === 'sequence') {
      const r = s.clash.result;
      const f = r.frames[k];
      for (const a of [0, 1] as const) {
        if (f) {
          const side = f.sides[a];
          const parts = [
            side.id ? label(side.id) : 'No card',
            this.effectText(side.effect),
            side.shattered ? 'shield shattered' : '',
            side.blocked ? 'blocks ' + n(side.blocked) : '',
            side.healed ? 'heals ' + n(side.healed) : '',
            side.cleansed ? 'cleanses ' + n(side.cleansed) : '',
          ].filter(Boolean);
          rows.push([a, parts.join('   ·   ') + '      ' + n(f.before[a].hp) + ' → ' + n(f.after[a].hp)]);
        } else if (r.tick)
          rows.push([
            a,
            'Poison ' +
              n(r.tick.damage[a]) +
              '      ' +
              n(r.tick.before[a].hp) +
              ' → ' +
              n(r.tick.after[a].hp),
          ]);
      }
    } else {
      const w = s.clash.result;
      const last = k >= this.steps() - 1;
      for (const a of [0, 1] as const) {
        const t = last ? w.sums[a] : (this.cues(a)[k]?.totals ?? this.cues(a).at(-1)?.totals);
        const shield = (t?.shield ?? s.before[a].shield) - s.before[a].shield;
        rows.push([
          a,
          last
            ? 'Takes ' +
              n(w.hits[a]) +
              (w.blocked[a] ? ' (blocked ' + n(w.blocked[a]) + ')' : '') +
              (w.tick[a] ? ' + ' + n(w.tick[a]) + ' poison' : '') +
              (w.healed[a] ? ', heals ' + n(w.healed[a]) : '') +
              '      ' +
              n(s.before[a].hp) +
              ' → ' +
              n(w.after[a].hp)
            : (s.stacks[a].cards[k] ? label(s.stacks[a].cards[k] ?? '') : 'No card') +
              '      stack so far: ' +
              n(t?.attack ?? 0) +
              ' damage, ' +
              n(shield) +
              ' shield' +
              (t && t.poison > s.before[a ? 0 : 1].poison
                ? ', ' + n(t.poison - s.before[a ? 0 : 1].poison) + ' poison'
                : ''),
        ]);
      }
    }
    rows.forEach(([a, line], i) => {
      this.text(150, 500 + i * 56, who(a), a ? rose : mint, 18).setOrigin(0, 0.5);
      fitText(this.text(290, 500 + i * 56, line, cream, 16).setOrigin(0, 0.5), 960, 24, 10);
    });
  }
  private breakdown(k: number) {
    const s = this.shown;
    if (!s) return;
    const lines: string[] = [];
    if (s.clash.kind === 'sequence') {
      const r = s.clash.result;
      r.frames.slice(0, k + 1).forEach((f) => {
        lines.push(
          n(f.index + 1) +
            '   You ' +
            n(f.after[0].hp) +
            (f.sides[0].hit ? ' (−' + n(f.sides[0].hit) + ')' : '') +
            '   Enemy ' +
            n(f.after[1].hp) +
            (f.sides[1].hit ? ' (−' + n(f.sides[1].hit) + ')' : ''),
        );
      });
      if (k >= r.frames.length && r.tick)
        lines.push('Poison   You ' + n(r.tick.after[0].hp) + '   Enemy ' + n(r.tick.after[1].hp));
    } else if (k >= this.steps() - 1) {
      const w = s.clash.result;
      lines.push('You ' + n(w.after[0].hp) + '   (−' + n(w.hits[0] + w.tick[0] - w.healed[0]) + ')');
      lines.push('Enemy ' + n(w.after[1].hp) + '   (−' + n(w.hits[1] + w.tick[1] - w.healed[1]) + ')');
    } else lines.push('Damage lands together', 'after the last position.');
    fitText(this.text(1129, 200, lines.slice(-6).join('\n'), cream, 12, 240), 240, 160, 8);
  }

  // ---- Result --------------------------------------------------------------------------------
  private result() {
    const s = this.shown;
    if (!s) return;
    this.clear('result');
    const m = this.model,
      v = m.state;
    this.header('ROUND ' + n(m.round));
    this.panel(119, 148, v.foe, true);
    this.panel(119, 338, v.self, false);
    this.box(607, 148, 750, 148, 0x382535, 0x885669);
    this.box(607, 338, 750, 148, 0x203338, 0x417f78);
    const length = Math.max(s.stacks[0].cards.length, s.stacks[1].cards.length, 1);
    const cols = this.columns(length);
    for (const a of [1, 0] as const) {
      const y = a ? 148 : 338;
      const cards = s.stacks[a].cards;
      const skipped = s.clash.skipped[a].length;
      if (!cards.length) this.text(607, y, a ? 'The enemy passed' : 'You passed', a ? rose : mint, 18);
      cards.forEach((id, i) => {
        const x = cols.x(i),
          w = cols.width;
        const off = i >= cards.length - skipped;
        const bg = this.box(x, y, w, 124, a ? 0x512d46 : 0x25484b, a ? 0xb76982 : 0x65bda7);
        const art = this.add.image(x, y - 5, tex.cardArt(getCard(id).artKey));
        art.setDisplaySize(Math.min(100, w - 10), Math.round((Math.min(100, w - 10) * 64) / 120));
        fitText(this.text(x, y - 46, label(id)), w - 8, 19, 10);
        this.badge(x, y - 64, i + 1, a ? 0xffa39e : 0x65bda7);
        if (off) {
          bg.setAlpha(0.4);
          art.setAlpha(0.3);
          fitText(this.text(x, y + 40, 'Skipped · knocked out', muted, 10), w - 6, 12, 8);
        }
      });
    }
    const you = v.self.hp,
      foe = v.foe.hp;
    const outcome = m.done
      ? you <= 0 && foe <= 0
        ? 'Mutual knockout'
        : you <= 0
          ? 'Defeat'
          : foe <= 0
            ? 'Victory'
            : 'Practice limit'
      : 'Round ' + n(m.round) + ' complete';
    this.box(1129, 243, 262, 338);
    this.text(1129, 100, outcome, gold, 18);
    const before = s.before;
    this.text(
      1129,
      170,
      'You ' + n(before[0].hp) + ' → ' + n(you) + '\nEnemy ' + n(before[1].hp) + ' → ' + n(foe),
      cream,
      16,
      240,
    );
    fitText(this.text(607, 241, this.summaryLine(), cream, 12), 740, 16, 8);
    if (m.done) {
      if (you !== foe) playSfx(you > 0 ? 'victory' : 'defeat');
      this.button(
        1129,
        236,
        230,
        'Rematch same deal',
        () => {
          this.start();
        },
        'primary',
      );
      const otherInfo = INFOS.filter((x) => x !== this.setup.info);
      otherInfo.forEach((info, i) =>
        this.button(1068 + i * 121, 282, 115, 'Same · ' + infoName[info], () => {
          this.setup = { ...this.setup, info };
          this.start();
        }),
      );
      const res = this.setup.resolution === 'whole' ? 'sequence' : 'whole';
      this.button(1129, 328, 230, 'Same deal · ' + resName[res], () => {
        this.setup = { ...this.setup, resolution: res };
        this.start();
      });
      this.button(1129, 374, 230, 'Practice menu', () => {
        this.menu();
      });
      return;
    }
    const choices = m.carryOptions;
    this.button(
      1129,
      323,
      230,
      choices.length ? 'Discard all, next round' : 'Next round',
      () => {
        this.nextRound();
      },
      choices.length ? 'plain' : 'primary',
    );
    this.button(1129, 373, 230, 'Practice menu', () => {
      this.menu();
    });
    if (choices.length) {
      this.text(640, 440, 'Keep one unplayed card for next round', mint, 16);
      choices.forEach((id, i) => {
        const x = 640 + center(i, choices.length, 1000, 159);
        const card = new CardView(
          this,
          x - 70,
          557 - 98,
          { cardId: id, instanceId: 0 },
          { ...getCard(id), text: rules(id) },
        );
        card.setPlayable(true);
        this.button(
          x,
          678,
          138,
          'Keep ' + label(id),
          () => {
            m.carry(id);
            this.nextRound(id);
          },
          'primary',
        );
      });
    }
  }
  private summaryLine() {
    const s = this.shown;
    if (!s) return '';
    if (s.clash.kind === 'sequence') {
      const r = s.clash.result;
      const skipped = r.skipped[0].length + r.skipped[1].length;
      return r.ended === 'ko'
        ? 'Knockout at pair ' +
            n(r.frames.length) +
            (skipped ? '. ' + n(skipped) + ' card' + (skipped > 1 ? 's' : '') + ' never resolved.' : '.')
        : r.tick
          ? 'Every pair resolved, then poison ticked once on both.'
          : 'Every pair resolved.';
    }
    return 'All cards resolved, then damage landed together.';
  }
  private nextRound(keep?: string) {
    this.kept = keep ?? '';
    this.model.next();
    this.fresh();
  }
}
