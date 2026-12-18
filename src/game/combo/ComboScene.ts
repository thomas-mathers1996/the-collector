// Brief 006: the Combo Playground screen (development practice, /?stacks). Every number shown comes
// from rules.ts: an action returns the new game and its events, and playback walks those events,
// setting the panels from each event's snapshot. Input is locked while a chain plays.
import Phaser from 'phaser';
import type { CardDefinition } from '../../engine';
import { CardView } from '../ui/CardView';
import { addText, fitText, setTextSize } from '../ui/text';
import { PLAYER_PORTRAIT, TEXTURE_KEYS as tex } from '../scenes/keys';
import { playSfx, type Sfx } from '../audio/sound';
import { burst, rise } from '../ui/fx';
import { card, COLLECTION, rivalDef, RIVALS, STARTERS, THEMES, type ComboCard, type Theme } from './cards';
import {
  allocation,
  DEMOS,
  demoGame,
  endPlayerTurn,
  newGame,
  play,
  planText,
  targetsFor,
  whyNot,
  type Card,
  type EnergyMode,
  type Game,
  type GameEvent,
  type Snapshot,
} from './rules';

export const COMBO_KEY = 'combo-playground';
export const ENGINE_KEY = 'engine-battles';
export const gold = '#ffcf77',
  cream = '#fff0ce',
  mint = '#8ceac6',
  rose = '#ffa39e',
  blue = '#9fc8ff',
  violet = '#c9a6ff',
  green = '#9be59b',
  muted = '#cfbfda';
export const n = String;
export const SPEEDS = ['Normal', 'Fast', 'Instant'] as const;
const SPEED_SCALE = [1, 0.35, 0];
export const CUSTOM = 'Custom';

export interface Memory {
  decks: Record<string, string[]>;
  slot: string;
  rival: string;
  mode: EnergyMode;
  seed: number;
  speed: number;
  breakdown: boolean;
}
/** Kept in memory for the session, so edits survive between duels and screens. */
const memory: Memory = {
  decks: Object.fromEntries([
    ...Object.entries(STARTERS).map(([k, v]) => [k, [...v]]),
    [CUSTOM, []],
  ]) as Record<string, string[]>,
  slot: 'Bulwark',
  rival: 'Fortress',
  mode: 'ramp',
  seed: 1,
  speed: 0,
  breakdown: true,
};

export function definition(id: string, temp = false): CardDefinition {
  const c = card(id);
  return {
    id: c.id,
    name: c.name,
    cost: c.cost,
    type: c.kind,
    group: c.group,
    rarity: c.theme === 'basic' ? 'common' : 'uncommon',
    artKey: c.art,
    text: temp ? c.text + ' (Copy)' : c.text,
    effects: [],
  };
}

type Screen = 'home' | 'edit' | 'duel';

/** One side's numbers on screen: portrait, health bar, shield, poison. */
export class Gauge {
  protected readonly bar: Phaser.GameObjects.Rectangle;
  protected readonly hpText: Phaser.GameObjects.Text;
  protected readonly shield: Phaser.GameObjects.Text;
  protected readonly poison: Phaser.GameObjects.Text;
  protected readonly shieldIcon: Phaser.GameObjects.Image;
  protected readonly poisonIcon: Phaser.GameObjects.Image;
  readonly frame: Phaser.GameObjects.Rectangle;
  readonly portrait: Phaser.GameObjects.Image;
  constructor(
    private readonly scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    name: string,
    who: string,
    private readonly maxHp: number,
    foe: boolean,
  ) {
    const edge = foe ? 0xd9757a : 0x63c7a3;
    scene.add.rectangle(x + 120, y + 4 + 64, 240, 128, 0x100f1a);
    this.frame = scene.add
      .rectangle(x + 120, y + 64, 240, 128, foe ? 0x3a2533 : 0x213a35)
      .setStrokeStyle(2, edge);
    this.portrait = scene.add.image(x + 50, y + 50, tex.portrait(who));
    this.portrait.setScale(Math.min(1, 76 / Math.max(1, this.portrait.height)));
    addText(scene, x + 168, y + 20, name, {
      color: foe ? rose : mint,
      fontSize: '22px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    scene.add.rectangle(x + 168, y + 54, 124, 22, 0x140f1c).setStrokeStyle(2, 0x0b0910);
    this.bar = scene.add.rectangle(x + 107, y + 54, 120, 18, foe ? 0xd9575a : 0x5fcf9f).setOrigin(0, 0.5);
    this.hpText = addText(scene, x + 168, y + 54, '', {
      color: cream,
      fontSize: '16px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.shieldIcon = scene.add.image(x + 30, y + 104, tex.statusIcon('shield')).setScale(2);
    this.shield = addText(scene, x + 46, y + 104, '0', {
      color: blue,
      fontSize: '16px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    this.poisonIcon = scene.add.image(x + 104, y + 104, tex.statusIcon('poison')).setScale(2);
    this.poison = addText(scene, x + 120, y + 104, '0', {
      color: violet,
      fontSize: '16px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
  }
  set(hp: number, shield: number, poison: number) {
    const shown = Math.max(0, hp);
    this.bar.width = Math.max(0, Math.round((120 * Math.min(shown, this.maxHp)) / this.maxHp));
    this.hpText.setText(`${n(shown)} / ${n(this.maxHp)}`);
    this.shield.setText(n(shield));
    this.poison.setText(n(poison));
    this.shieldIcon.setAlpha(shield ? 1 : 0.4);
    this.shield.setAlpha(shield ? 1 : 0.4);
    this.poisonIcon.setAlpha(poison ? 1 : 0.4);
    this.poison.setAlpha(poison ? 1 : 0.4);
    this.frame.setStrokeStyle(shield ? 3 : 2, shield ? 0x9fc8ff : 0x645373);
  }
  /** Where floating numbers start. */
  get centre() {
    return { x: this.x + 120, y: this.y + 64 };
  }
  shake() {
    this.scene.tweens.add({
      targets: this.portrait,
      x: this.portrait.x + 5,
      duration: 35,
      yoyo: true,
      repeat: 2,
    });
  }
}

interface Tally {
  name: string;
  hits: number;
  damage: number;
  blocked: number;
  shield: number;
  poison: number;
  heal: number;
  energy: number;
  draws: number;
  lost: number;
}

export class ComboScene extends Phaser.Scene {
  protected mem: Memory = memory;
  protected homeLabel = 'Back to the playground';
  protected from = 'stack-practice';
  /** Jam or Sabotage waiting for an enemy Power to be chosen (brief 007). */
  protected aiming: number | undefined;
  protected screen: Screen = 'home';
  protected game_: Game | undefined;
  /** What started the current duel, for rematches. */
  protected start_: { demo?: number } = {};
  protected gauges: [Gauge, Gauge] | undefined;
  protected busy = false;
  protected choosing: number | undefined;
  protected message!: Phaser.GameObjects.Text;
  protected energyText!: Phaser.GameObjects.Text;
  protected calloutBox!: Phaser.GameObjects.Container;
  protected playing:
    | { events: GameEvent[]; i: number; timer: Phaser.Time.TimerEvent | undefined; done: () => void }
    | undefined;
  protected tallies = new Map<number, Tally>();
  protected shownCard: Phaser.GameObjects.Container | undefined;
  protected planTiles: Phaser.GameObjects.Rectangle[] = [];
  protected powerChips: [
    Map<number, Phaser.GameObjects.Rectangle>,
    Map<number, Phaser.GameObjects.Rectangle>,
  ] = [new Map<number, Phaser.GameObjects.Rectangle>(), new Map<number, Phaser.GameObjects.Rectangle>()];
  protected filter: Theme | 'all' = 'all';
  protected preview: string = 'living_armour';
  protected confirmReset = false;
  protected page = 0;
  /** The last play's summary, for the optional breakdown. */
  protected lastSummary: string[] = [];

  constructor(key = COMBO_KEY) {
    super(key);
  }
  protected starters(): Readonly<Record<string, readonly string[]>> {
    return STARTERS;
  }
  /** Leave this screen for the one that opened it. */
  protected leave() {
    this.scene.start(this.from, { from: 'title' });
  }
  create(data: { from?: string }) {
    if (data.from) this.from = data.from;
    this.home();
    this.input.keyboard?.on('keydown-ESC', this.escape, this);
    this.input.keyboard?.on('keydown-E', this.endKey, this);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ESC', this.escape, this);
      this.input.keyboard?.off('keydown-E', this.endKey, this);
    });
  }
  /** Development and browser checks read the live game here. */
  get state() {
    return this.game_;
  }
  get isBusy() {
    return this.busy;
  }
  protected escape = () => {
    if (this.screen === 'duel' && (this.choosing !== undefined || this.aiming !== undefined)) {
      this.cancelChoice();
      return;
    }
    if (this.screen === 'duel' && this.playing) {
      this.finish();
      return;
    }
    if (this.screen === 'home') this.leave();
    else this.home();
  };
  protected endKey = () => {
    if (this.screen === 'duel') this.endTurn();
  };

  // ---- Drawing helpers ------------------------------------------------------------------------
  protected clear(screen: Screen) {
    this.screen = screen;
    this.busy = false;
    if (screen !== 'duel') {
      this.choosing = undefined;
      this.aiming = undefined;
    }
    this.playing = undefined;
    this.time.removeAllEvents();
    this.tweens.killAll();
    for (const child of [...this.children.list]) child.destroy();
    this.cameras.main.setBackgroundColor(0x191624);
    for (let y = 0; y < 720; y += 48) this.add.rectangle(640, y + 23, 1280, 46, 0x241e31);
  }
  protected text(x: number, y: number, s: string, color = cream, size = 16, w = 0) {
    return addText(this, x, y, s, {
      color,
      fontSize: n(size) + 'px',
      align: 'center',
      fontStyle: 'bold',
      lineSpacing: 3,
      ...(w ? { wordWrap: { width: w } } : {}),
    }).setOrigin(0.5);
  }
  protected box(x: number, y: number, w: number, h: number, color = 0x30283f, edge = 0x645373) {
    this.add.rectangle(x, y + 4, w, h, 0x100f1a);
    return this.add.rectangle(x, y, w, h, color).setStrokeStyle(2, edge);
  }
  protected button(
    x: number,
    y: number,
    w: number,
    title: string,
    fn: () => void,
    kind: 'plain' | 'primary' | 'on' | 'warn' = 'plain',
    h = 36,
  ) {
    const fill =
      kind === 'primary' ? 0xffcb72 : kind === 'on' ? 0x2f6f62 : kind === 'warn' ? 0x7a3442 : 0x483958;
    const edge =
      kind === 'primary' ? 0xffeab5 : kind === 'on' ? 0x8ceac6 : kind === 'warn' ? 0xffa39e : 0x846995;
    const bg = this.box(x, y, w, h, fill, edge);
    fitText(this.text(x, y, title, kind === 'primary' ? '#392438' : cream), w - 8, h - 8, 10);
    bg.setInteractive({ useHandCursor: true })
      .on('pointerover', () => bg.setStrokeStyle(3, 0xffdc8b))
      .on('pointerout', () => bg.setStrokeStyle(2, edge))
      .on('pointerdown', () => {
        playSfx('click');
        fn();
      });
    return bg;
  }

  // ---- Home ------------------------------------------------------------------------------------
  protected home() {
    this.clear('home');
    this.text(640, 40, 'THE COLLECTOR    /    PRACTICE', mint, 18);
    this.text(640, 84, 'Combo Playground', gold, 40);
    this.text(
      640,
      124,
      'Find a combination, then change your deck and play again. Cards resolve the moment you click them.',
      cream,
    );
    this.text(640, 168, 'TRY A COMBO  ·  teaching hands with preloaded Powers', muted);
    DEMOS.forEach((d, i) => {
      const x = 240 + i * 400;
      this.box(x, 266, 370, 158, 0x2b2539, 0x846995);
      fitText(this.text(x, 206, n(i + 1) + '.  ' + d.title, gold, 16), 350, 30, 12);
      const powers = d.powers.map((p) => card(p).name).join(', ');
      this.text(x, 238, 'Active: ' + powers, violet, 12, 350);
      fitText(this.text(x, 274, d.goal, cream, 12, 350), 350, 50, 8);
      this.button(
        x,
        322,
        200,
        'Try it',
        () => {
          this.startDemo(i);
        },
        'primary',
        32,
      );
    });
    this.text(640, 372, 'PLAY A DUEL  ·  normally shuffled, no preloaded Powers, 80 health each', muted);
    this.text(150, 414, 'Your deck', muted);
    const slots = Object.keys(this.mem.decks);
    slots.forEach((s, i) => {
      const count = this.mem.decks[s]?.length ?? 0;
      this.button(
        330 + i * 200,
        414,
        190,
        `${s} (${n(count)})`,
        () => {
          this.mem.slot = s;
          this.home();
        },
        this.mem.slot === s ? 'on' : 'plain',
      );
    });
    this.text(150, 466, 'Rival', muted);
    Object.keys(RIVALS).forEach((r, i) => {
      this.button(
        330 + i * 200,
        466,
        190,
        r,
        () => {
          this.mem.rival = r;
          this.home();
        },
        this.mem.rival === r ? 'on' : 'plain',
      );
    });
    this.text(150, 518, 'Energy', muted);
    (['fixed', 'ramp'] as const).forEach((m, i) => {
      this.button(
        330 + i * 200,
        518,
        190,
        m === 'fixed' ? 'Fixed 3' : 'Ramp 3 → 8',
        () => {
          this.mem.mode = m;
          this.home();
        },
        this.mem.mode === m ? 'on' : 'plain',
      );
    });
    this.text(860, 518, `Seed ${n(this.mem.seed)}`, muted);
    const deck = this.mem.decks[this.mem.slot] ?? [];
    this.button(
      450,
      590,
      260,
      'Start duel  >',
      () => {
        this.startDuel();
      },
      deck.length ? 'primary' : 'plain',
      44,
    );
    this.button(
      740,
      590,
      260,
      'Edit deck',
      () => {
        this.editor();
      },
      'plain',
      44,
    );
    if (!deck.length) this.text(640, 630, 'This deck is empty. Add cards in Edit deck first.', rose, 12);
    this.button(640, 680, 260, 'Back to Stack practice', () => {
      this.leave();
    });
    // Brief 007: Engine Battles, a prominent entry of its own.
    this.button(
      1100,
      44,
      300,
      'NEW · Engine Battles  >',
      () => {
        this.scene.start(ENGINE_KEY, { from: COMBO_KEY });
      },
      'primary',
      44,
    );
  }

  // ---- Deck editor ---------------------------------------------------------------------------
  protected editor() {
    this.clear('edit');
    const slot = this.mem.slot;
    const deck = this.mem.decks[slot] ?? [];
    this.text(140, 28, 'EDIT DECK', gold, 24);
    Object.keys(this.mem.decks).forEach((s, i) => {
      this.button(
        340 + i * 136,
        28,
        128,
        s,
        () => {
          this.mem.slot = s;
          this.confirmReset = false;
          this.editor();
        },
        s === slot ? 'on' : 'plain',
        32,
      );
    });
    THEMES.forEach((t, i) => {
      this.button(
        62 + i * 94,
        76,
        88,
        t.label,
        () => {
          this.filter = t.theme;
          this.page = 0;
          this.editor();
        },
        this.filter === t.theme ? 'on' : 'plain',
        30,
      );
    });
    const all = COLLECTION.filter((id) => this.filter === 'all' || card(id).theme === this.filter);
    const perPage = 32;
    const pages = Math.max(1, Math.ceil(all.length / perPage));
    this.page = Math.min(this.page, pages - 1);
    const ids = all.slice(this.page * perPage, (this.page + 1) * perPage);
    if (pages > 1) {
      this.button(
        300,
        700,
        120,
        '<  Prev',
        () => {
          this.page = (this.page + pages - 1) % pages;
          this.editor();
        },
        'plain',
        26,
      );
      this.text(430, 700, `Page ${n(this.page + 1)} of ${n(pages)}`, muted, 12);
      this.button(
        560,
        700,
        120,
        'Next  >',
        () => {
          this.page = (this.page + 1) % pages;
          this.editor();
        },
        'plain',
        26,
      );
    }
    const cols = 4;
    const tileW = 200,
      tileH = 66;
    ids.forEach((id, k) => {
      const x = 118 + (k % cols) * 207;
      const y = 136 + Math.floor(k / cols) * 71;
      this.tile(x, y, tileW, tileH, id, deck);
    });
    // Right: preview and the deck.
    this.box(1070, 360, 400, 690, 0x2b2539);
    const def = definition(this.preview);
    const view = new CardView(this, 900, 30, { cardId: this.preview, instanceId: 0 }, def);
    view.setScale(1);
    const c = card(this.preview);
    this.text(1150, 50, c.name, gold, 16, 230);
    this.text(1150, 90, `${n(c.cost)} energy · ${c.kind}`, muted, 12);
    fitText(this.text(1150, 150, c.text, cream, 12, 220), 220, 100, 8);
    this.text(1070, 248, `${slot}  ·  ${n(deck.length)} cards`, gold, 18);
    const curve = [0, 1, 2, 3, 4].map(
      (cost) => deck.filter((id) => Math.min(4, card(id).cost) === cost).length,
    );
    this.text(
      1070,
      276,
      'Cost 0: ' + curve.map((v, i) => (i ? `${n(i)}${i === 4 ? '+' : ''}: ` : '') + n(v)).join('   '),
      muted,
      12,
    );
    const counts = new Map<string, number>();
    for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
    const entries = [...counts].sort(
      (a, b) => card(a[0]).cost - card(b[0]).cost || card(a[0]).name.localeCompare(card(b[0]).name),
    );
    entries.forEach(([id, k], i) => {
      const x = 900 + (i % 2) * 175;
      const y = 306 + Math.floor(i / 2) * 22;
      const t = addText(this, x, y, `${n(k)}×  ${card(id).name}`, {
        color: cream,
        fontSize: '12px',
      }).setOrigin(0, 0.5);
      t.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        this.change(id, -1);
      });
      fitText(t, 168, 20, 8);
    });
    if (!entries.length) this.text(1070, 330, 'Empty. Click + on any card to add it.', rose, 12);
    this.button(
      980,
      640,
      170,
      'Play this deck',
      () => {
        this.startDuel();
      },
      deck.length ? 'primary' : 'plain',
    );
    const starter = this.starters()[slot];
    const resetLabel = this.confirmReset
      ? 'Click again to reset'
      : starter
        ? 'Reset to starter'
        : 'Clear deck';
    this.button(
      1160,
      640,
      170,
      resetLabel,
      () => {
        if (!this.confirmReset) {
          this.confirmReset = true;
          this.editor();
          return;
        }
        this.mem.decks[slot] = starter ? [...starter] : [];
        this.confirmReset = false;
        this.editor();
      },
      this.confirmReset ? 'warn' : 'plain',
    );
    this.button(1070, 686, 360, this.homeLabel, () => {
      this.home();
    });
    this.message = this.text(
      1070,
      600,
      this.confirmReset ? 'Your edits to this deck will be replaced.' : 'Changes are kept for this session.',
      muted,
      12,
    );
  }
  protected tile(x: number, y: number, w: number, h: number, id: string, deck: string[]) {
    const c = card(id);
    const count = deck.filter((d) => d === id).length;
    const bg = this.box(x, y, w, h, count ? 0x2f3f45 : 0x30283f, count ? 0x8ceac6 : 0x645373);
    bg.setInteractive({ useHandCursor: true }).on('pointerover', () => {
      if (this.preview !== id) {
        this.preview = id;
        this.time.delayedCall(0, () => {
          this.editor();
        });
      }
    });
    this.add.circle(x - w / 2 + 16, y - 16, 11, 0x1b1726).setStrokeStyle(2, 0xffcf77);
    this.text(x - w / 2 + 16, y - 16, n(c.cost), gold, 12);
    const name = addText(this, x - w / 2 + 32, y - 17, c.name, {
      color: cream,
      fontSize: '13px',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    // A long name drops its bold, then steps down to the small face.
    if (name.width > w - 92) name.setFontStyle('');
    if (name.width > w - 92) setTextSize(name, 10);
    const kindName = c.kind === 'power' ? 'Power' : c.kind === 'attack' ? 'Attack' : 'Skill';
    fitText(
      addText(this, x - w / 2 + 8, y + 12, kindName + ' · ' + c.text, {
        color: c.kind === 'power' ? violet : c.kind === 'attack' ? rose : blue,
        fontSize: '10px',
        wordWrap: { width: w - 16 },
        lineSpacing: 1,
      }).setOrigin(0, 0.5),
      w - 14,
      38,
      8,
    );
    if (count) {
      this.add.circle(x + w / 2 - 4, y + h / 2 - 4, 11, 0x2f6f62).setStrokeStyle(2, 0x8ceac6);
      this.text(x + w / 2 - 4, y + h / 2 - 4, '×' + n(count), cream, 10);
    }
    this.smallButton(
      x + w / 2 - 42,
      y - 17,
      '−',
      () => {
        this.change(id, -1);
      },
      count > 0,
    );
    this.smallButton(
      x + w / 2 - 14,
      y - 17,
      '+',
      () => {
        this.change(id, 1);
      },
      true,
    );
  }
  protected smallButton(x: number, y: number, s: string, fn: () => void, enabled: boolean) {
    const b = this.box(x, y, 24, 22, enabled ? 0x483958 : 0x2a2433, enabled ? 0xffcf77 : 0x463c52);
    this.text(x, y - 1, s, enabled ? gold : muted, 16);
    if (enabled)
      b.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        playSfx('click');
        fn();
      });
  }
  protected change(id: string, by: number) {
    const deck = this.mem.decks[this.mem.slot] ?? [];
    if (by > 0) deck.push(id);
    else {
      const i = deck.lastIndexOf(id);
      if (i >= 0) deck.splice(i, 1);
    }
    this.mem.decks[this.mem.slot] = deck;
    this.preview = id;
    this.confirmReset = false;
    this.editor();
  }

  // ---- Starting play ---------------------------------------------------------------------------
  protected startDemo(i: number) {
    this.choosing = undefined;
    this.start_ = { demo: i };
    this.game_ = demoGame(i, this.mem.seed, 'Fortress').game;
    this.duel();
  }
  protected startDuel(sameSeed = true) {
    const deck = this.mem.decks[this.mem.slot] ?? [];
    if (!deck.length) {
      playSfx('deny');
      this.editor();
      return;
    }
    if (!sameSeed) this.mem.seed++;
    this.choosing = undefined;
    this.start_ = {};
    this.game_ = newGame({ seed: this.mem.seed, deck, rival: this.mem.rival, mode: this.mem.mode }).game;
    this.duel();
  }
  protected rematch(fresh: boolean) {
    if (this.start_.demo !== undefined) {
      this.startDemo(this.start_.demo);
      return;
    }
    this.startDuel(!fresh);
  }

  // ---- The duel --------------------------------------------------------------------------------
  protected duel() {
    const g = this.game_;
    if (!g) {
      this.home();
      return;
    }
    this.clear('duel');
    const rival = rivalDef(g.rival);
    // Top bar.
    this.button(
      70,
      24,
      120,
      'Menu',
      () => {
        this.home();
      },
      'plain',
      32,
    );
    this.text(220, 24, `ROUND ${n(g.round)}`, gold, 22);
    const energy = g.demo ? 'Demo' : g.mode === 'fixed' ? 'Fixed 3' : 'Ramp';
    addText(
      this,
      290,
      24,
      g.demo ? `Teaching hand · ${g.demo}` : `${this.mem.slot} vs ${g.rival} · ${energy} · Seed ${n(g.seed)}`,
      { color: muted, fontSize: '12px' },
    ).setOrigin(0, 0.5);
    if (!g.demo)
      this.button(
        640,
        24,
        150,
        g.mode === 'fixed' ? 'Switch to Ramp' : 'Switch to Fixed 3',
        () => {
          this.mem.mode = g.mode === 'fixed' ? 'ramp' : 'fixed';
          this.startDuel(true);
        },
        'plain',
        32,
      );
    this.button(
      810,
      24,
      170,
      `Speed · ${SPEEDS[this.mem.speed] ?? ''}`,
      () => {
        this.mem.speed = (this.mem.speed + 1) % SPEEDS.length;
        if (!this.busy) this.duel();
      },
      'plain',
      32,
    );
    this.button(
      980,
      24,
      150,
      this.mem.breakdown ? 'Breakdown · on' : 'Breakdown · off',
      () => {
        this.mem.breakdown = !this.mem.breakdown;
        if (!this.busy) this.duel();
      },
      'plain',
      32,
    );
    this.button(
      1150,
      24,
      170,
      'Restart',
      () => {
        this.rematch(false);
      },
      'plain',
      32,
    );
    // Panels.
    this.gauges = [
      new Gauge(this, 16, 262, 'YOU', PLAYER_PORTRAIT, g.sides[0].maxHp, false),
      new Gauge(
        this,
        16,
        56,
        (rival?.portrait ?? g.rival).toUpperCase(),
        rival?.portrait ?? 'oliver',
        g.sides[1].maxHp,
        true,
      ),
    ];
    this.setGauges(snapshot(g));
    this.powers(g);
    this.planRow(g);
    // Middle and right.
    this.calloutBox = this.add.container(0, 0);
    this.box(1110, 330, 320, 196, 0x2b2539);
    this.energyText = this.text(1110, 254, '', gold, 24);
    this.text(
      1110,
      284,
      `Draw ${n(g.sides[0].draw.length)}   ·   Discard ${n(g.sides[0].discard.length)}`,
      muted,
      12,
    );
    this.button(
      1110,
      330,
      260,
      'End turn  (E)',
      () => {
        this.endTurn();
      },
      'primary',
      44,
    );
    this.text(1110, 380, 'The rival then plays its plan.', muted, 10);
    this.button(
      1035,
      412,
      140,
      'Same seed',
      () => {
        this.rematch(false);
      },
      'plain',
      30,
    );
    this.button(
      1185,
      412,
      140,
      this.start_.demo !== undefined ? 'Reset demo' : 'New shuffle',
      () => {
        this.rematch(true);
      },
      'plain',
      30,
    );
    this.setEnergy(g.sides[0].energy, allocation(g.mode, g.round));
    if (this.mem.breakdown) {
      this.box(1118, 560, 300, 236, 0x221d2e, 0x463c52);
      this.text(1118, 458, 'LAST PLAY', muted, 10);
      addText(this, 978, 474, this.breakdownLines().join('\n'), {
        color: cream,
        fontSize: '12px',
        lineSpacing: 2,
        wordWrap: { width: 280 },
      });
    }
    this.message = this.text(
      600,
      426,
      g.demo ? (DEMOS.find((d) => d.title === g.demo)?.goal ?? '') : 'Click a card to play it now.',
      mint,
      12,
      600,
    );
    if (this.choosing !== undefined || this.aiming !== undefined)
      this.button(
        1118,
        690,
        200,
        `Cancel ${card(this.game_?.sides[0].hand.find((c) => c.uid === (this.choosing ?? this.aiming))?.id ?? 'rummage').name}  (Esc)`,
        () => {
          this.cancelChoice();
        },
        'warn',
        30,
      );
    if (g.demo) this.text(520, 218, DEMOS.find((d) => d.title === g.demo)?.setup ?? '', violet, 10, 480);
    this.handRow(g);
    if (g.over) this.result(g);
  }
  protected setGauges(s: Snapshot) {
    if (!this.gauges) return;
    for (const k of [0, 1] as const) this.gauges[k].set(s.hp[k], s.shield[k], s.poison[k]);
  }
  protected setEnergy(e: number, base: number) {
    this.energyText.setText(`Energy ${n(e)}${e > base ? '  (+' + n(e - base) + ')' : ''}`);
  }
  protected powers(g: Game) {
    this.powerChips = [
      new Map<number, Phaser.GameObjects.Rectangle>(),
      new Map<number, Phaser.GameObjects.Rectangle>(),
    ];
    for (const seat of [0, 1] as const)
      g.sides[seat].powers.forEach((p, i) => {
        const at = this.chipSpot(seat, i);
        this.chip(g, seat, p, at.x, at.y, at.w);
      });
  }
  /** Where Power chip number `i` of a side goes (centre and width). */
  protected chipSpot(seat: 0 | 1, i: number) {
    return { x: 18 + (i % 2) * 122 + 58, y: (seat === 0 ? 404 : 198) + Math.floor(i / 2) * 26, w: 116 };
  }
  /** One active Power: hover inspects it; while aiming a Jam or Sabotage, valid targets light up. */
  protected chip(g: Game, seat: 0 | 1, p: Card, x: number, y: number, w: number) {
    const silenced = p.silencedUntil !== undefined;
    const twins = g.sides[seat].powers.filter((q) => q.id === p.id);
    const label = card(p.id).name + (twins.length > 1 ? ` ${n(twins.indexOf(p) + 1)}` : '');
    const aimed = this.aiming !== undefined && seat === 1;
    const aimId = g.sides[0].hand.find((c) => c.uid === this.aiming)?.id ?? '';
    const valid = aimed && targetsFor(g, 0, aimId).includes(p.uid);
    const chip = this.add
      .rectangle(x, y, w, 22, silenced ? 0x2a2433 : valid ? 0x5a4520 : 0x3b2f52)
      .setStrokeStyle(valid ? 3 : 2, valid ? 0xffcf77 : silenced ? 0x645373 : 0xc9a6ff);
    const t = addText(this, x, y, label, {
      color: silenced ? muted : cream,
      fontSize: '12px',
    }).setOrigin(0.5);
    fitText(t, w - 6, 20, 8);
    // Silenced: struck through and dimmed, still on the board.
    if (silenced) this.add.rectangle(x, y, w - 10, 2, 0xffa39e);
    if (valid) this.tweens.add({ targets: chip, alpha: 0.6, duration: 380, yoyo: true, repeat: -1 });
    chip
      .setInteractive({ useHandCursor: aimed })
      .on('pointerover', () => {
        if (aimed)
          this.say(
            valid ? `Target ${label}?` : `${label}: ${whyNot(g, 0, this.aiming ?? 0, p.uid) ?? ''}`,
            !valid,
          );
        else this.say(this.powerInfo(g, seat, p));
      })
      .on('pointerdown', () => {
        if (!aimed || this.aiming === undefined) return;
        if (!valid) {
          playSfx('deny');
          this.say(`${label}: ${whyNot(g, 0, this.aiming, p.uid) ?? ''}`, true);
          return;
        }
        const r = play(g, this.aiming, p.uid);
        this.aiming = undefined;
        this.apply(r.game, r.events, r.error);
      });
    this.powerChips[seat].set(p.uid, chip);
  }
  /** Exact timing and state of one Power, for inspection. */
  protected powerInfo(g: Game, seat: 0 | 1, p: Card): string {
    const c = card(p.id);
    const whose = seat === 0 ? 'Yours' : "The rival's";
    const timing = c.start
      ? ' Fires at the start of its owner’s turns, never on the turn it entered.'
      : c.triggers?.length
        ? ' Triggers as it happens.'
        : ' Always on while active.';
    const quiet =
      p.silencedUntil !== undefined
        ? ` SILENCED: no effects until the end of ${seat === 0 ? 'your' : 'its'} next turn, then it comes back by itself.`
        : '';
    const now = c.start?.kind === 'turret' ? ` Owner's Charge now: ${n(g.sides[seat].charge)}.` : '';
    return `${whose} ${c.name}: ${c.text}${timing}${now}${quiet}`;
  }
  protected planRow(g: Game) {
    this.planTiles = [];
    const x0 = 290;
    this.text(x0 + 6, 64, 'RIVAL PLAN', rose, 12).setOrigin(0, 0.5);
    this.text(
      x0 + 110,
      64,
      g.demo
        ? '(it plays after your turn)'
        : 'committed before your turn · plays in this order after you end yours',
      muted,
      10,
    ).setOrigin(0, 0.5);
    if (!g.plan.length) this.text(x0 + 300, 130, 'Pass: no cards planned.', muted, 12);
    g.plan.forEach((c, i) => {
      const x = x0 + 64 + i * 132;
      const done = i < g.planDone;
      const tile = this.add.rectangle(x, 136, 124, 116, 0x3a2533).setStrokeStyle(2, 0xd9757a);
      this.planTiles.push(tile);
      this.add.circle(x - 52, 84, 11, 0x1b1726).setStrokeStyle(2, 0xffa39e);
      this.text(x - 52, 84, n(i + 1), rose, 12);
      fitText(this.text(x + 8, 92, card(c.id).name, cream, 12), 96, 20, 8);
      this.add.image(x, 124, tex.cardArt(card(c.id).art)).setScale(0.5);
      fitText(this.text(x, 170, planText(g, c), gold, 10, 116), 116, 36, 8);
      if (done) tile.setAlpha(0.4);
    });
  }
  protected handRow(g: Game) {
    const hand = g.sides[0].hand;
    const span = 800;
    const step = hand.length > 1 ? Math.min(150, span / (hand.length - 1)) : 0;
    const left = 480 - ((hand.length - 1) * step) / 2;
    hand.forEach((c, i) => {
      const x = left + i * step;
      const view = new CardView(
        this,
        x - 70,
        468,
        { cardId: c.id, instanceId: c.uid },
        definition(c.id, c.temp),
      );
      view.home = { x: x - 70, y: 468 };
      view.setDepth(10 + i);
      const why = whyNot(g, 0, c.uid, sampleTarget(g, c));
      const choosingThis = this.choosing !== undefined;
      view.setPlayable(choosingThis ? c.uid !== this.choosing : !why);
      if (c.temp) {
        const tag = this.add.rectangle(70, 4, 124, 18, 0x7a3442).setStrokeStyle(1, 0xffa39e);
        view.add([tag, this.text(70, 4, 'COPY · vanishes', cream, 10)]);
      }
      view.enableInput(() => {
        this.clickCard(c, view);
      }, 28);
      view.list[0]?.on('pointerover', () => {
        if (this.busy) return;
        if (this.choosing !== undefined)
          this.say(c.uid === this.choosing ? 'This is the Rummage.' : `Discard ${card(c.id).name}?`);
        else this.say(why ? `${card(c.id).name}: ${why}` : `${card(c.id).name}: ${card(c.id).text}`, !!why);
      });
    });
    if (!hand.length) this.text(470, 566, 'No cards in hand. End the turn when you are ready.', muted, 12);
  }
  protected say(s: string, warn = false) {
    this.message.setText(s).setColor(warn ? rose : mint);
  }

  protected clickCard(c: Card, view: CardView) {
    const g = this.game_;
    if (!g || this.busy || g.over) return;
    if (this.choosing !== undefined) {
      if (c.uid === this.choosing) {
        this.cancelChoice();
        return;
      }
      const r = play(g, this.choosing, c.uid);
      this.choosing = undefined;
      this.apply(r.game, r.events, r.error);
      return;
    }
    if (this.aiming !== undefined) {
      if (c.uid === this.aiming) this.cancelChoice();
      else this.say('Choose an enemy Power first (Esc cancels, no cost).', true);
      return;
    }
    const def = card(c.id);
    if (def.target && def.target !== 'hand') {
      const why = whyNot(g, 0, c.uid, sampleTarget(g, c));
      if (why) {
        playSfx('deny');
        view.shake();
        this.say(why, true);
        return;
      }
      this.aiming = c.uid;
      this.duel();
      this.say(
        `${def.name}: click a highlighted enemy Power (click ${def.name} again or Esc to cancel, no cost).`,
      );
      return;
    }
    if (def.target) {
      const why = whyNot(g, 0, c.uid, g.sides[0].hand.find((x) => x.uid !== c.uid)?.uid);
      if (why) {
        playSfx('deny');
        view.shake();
        this.say(why, true);
        return;
      }
      this.choosing = c.uid;
      this.duel();
      this.say('Rummage: choose another card to discard (click Rummage again or Esc to cancel, no cost).');
      return;
    }
    const r = play(g, c.uid);
    if (r.error) {
      playSfx('deny');
      view.shake();
      this.say(r.error, true);
      return;
    }
    this.apply(r.game, r.events);
  }
  protected cancelChoice() {
    this.choosing = undefined;
    this.aiming = undefined;
    this.duel();
    this.say('Cancelled. Nothing was spent.');
  }
  protected endTurn() {
    const g = this.game_;
    if (!g || this.busy || g.over || this.screen !== 'duel') return;
    if (this.choosing !== undefined) this.cancelChoice();
    const r = endPlayerTurn(g);
    this.apply(r.game, r.events, r.error);
  }

  // ---- Playback -------------------------------------------------------------------------------
  protected apply(next: Game, events: GameEvent[], error?: string) {
    if (error) {
      playSfx('deny');
      this.say(error, true);
      return;
    }
    this.game_ = next;
    this.tallies.clear();
    this.lastSummary = [];
    this.busy = true;
    // Lock the hand at once: no stale or double input while the chain plays.
    const played = events.find((e) => e.kind === 'play' && e.actor === 0)?.card?.uid;
    for (const o of [...this.children.list])
      if (o instanceof CardView) {
        o.disableInput();
        if (o.instance.instanceId === played && o.y > 400) o.destroy();
      }
    const finished = () => {
      this.playing = undefined;
      this.busy = false;
      this.duel();
      this.showCallouts();
    };
    if (SPEED_SCALE[this.mem.speed] === 0 || !events.length) {
      for (const e of events) this.tally(e);
      this.summarise(events);
      finished();
      return;
    }
    this.playing = { events, i: 0, timer: undefined, done: finished };
    const first = this.children.list.length;
    this.button(
      1118,
      690,
      200,
      'Finish now  (Esc)',
      () => {
        this.finish();
      },
      'plain',
      30,
    );
    this.children.list
      .slice(first)
      .forEach((o, i) => (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(200 + i));
    // While the rival plays, the old hand is not yours to use.
    if (events.some((e) => e.kind === 'turn_end' && e.actor === 0))
      for (const o of this.children.list) if (o instanceof CardView) o.setAlpha(0.3);
    this.stepPlayback();
  }
  protected finish() {
    const p = this.playing;
    if (!p) return;
    p.timer?.remove();
    for (; p.i < p.events.length; p.i++) this.tally(p.events[p.i] as GameEvent);
    this.summarise(p.events);
    p.done();
  }
  protected stepPlayback() {
    const p = this.playing;
    if (!p) return;
    if (p.i >= p.events.length) {
      this.summarise(p.events);
      p.done();
      return;
    }
    const e = p.events[p.i++] as GameEvent;
    const ms = this.visual(e) * (SPEED_SCALE[this.mem.speed] ?? 1);
    p.timer = this.time.delayedCall(Math.max(16, ms), () => {
      this.stepPlayback();
    });
  }
  /** Draw one event and return how long it should hold the screen, in ms at normal speed. */
  protected visual(e: GameEvent): number {
    const gs = this.gauges;
    if (!gs) return 0;
    this.setGauges(e.after);
    this.setEnergy(e.after.energy[0], this.game_ ? allocation(this.game_.mode, this.game_.round) : 3);
    this.tally(e);
    this.showCallouts();
    const at = gs[e.target].centre;
    const float = (s: string, color: string, big = false) => {
      const t = this.text(
        at.x + 48 + Phaser.Math.Between(-16, 16),
        at.y + 14,
        s,
        color,
        big ? 24 : 16,
      ).setDepth(150);
      this.tweens.add({
        targets: t,
        y: t.y - 44,
        alpha: 0,
        duration: 760,
        delay: 220,
        onComplete: () => {
          t.destroy();
        },
      });
    };
    const sfx = (s: Sfx) => {
      playSfx(s);
    };
    switch (e.kind) {
      case 'play': {
        if (!e.card) return 100;
        this.showPlayed(e.card);
        if (e.actor === 1) {
          const i = this.game_?.plan.findIndex((c) => c.uid === e.card?.uid) ?? -1;
          const tile = this.planTiles[i];
          if (tile) {
            tile.setStrokeStyle(4, 0xffcf77);
            this.tweens.add({ targets: tile, scaleX: 1.06, scaleY: 1.06, duration: 120, yoyo: true });
          }
        }
        sfx('cardPlay');
        return 420;
      }
      case 'trigger': {
        const chip = e.source ? this.powerChips[e.actor].get(e.source.uid) : undefined;
        if (chip) {
          chip.setFillStyle(0x7d5bb0);
          this.tweens.add({
            targets: chip,
            scaleX: 1.2,
            scaleY: 1.2,
            duration: 110,
            yoyo: true,
            onComplete: () => chip.setFillStyle(0x3b2f52),
          });
          const t = this.text(chip.x, chip.y - 22, card(e.source?.id ?? '').name, violet, 12).setDepth(150);
          this.tweens.add({
            targets: t,
            y: t.y - 16,
            alpha: 0,
            duration: 520,
            onComplete: () => {
              t.destroy();
            },
          });
        }
        sfx('power');
        return 160;
      }
      case 'hit': {
        const dealt = (e.amount ?? 0) - (e.blocked ?? 0);
        if (dealt > 0) {
          gs[e.target].shake();
          float('-' + n(dealt), rose, dealt >= 8);
          burst(this, at.x - 74, at.y - 14, {
            color: [0xff8a80, 0xffd2a6],
            count: Math.min(18, 6 + dealt),
            distance: 30,
          });
        }
        if (e.blocked) float(`${n(e.blocked)} blocked`, blue);
        sfx(dealt >= 8 ? 'bigHit' : dealt > 0 ? 'hit' : 'block');
        return 190;
      }
      case 'shield_gain':
        float('+' + n(e.amount ?? 0) + ' shield', blue);
        sfx('shieldUp');
        return 170;
      case 'shield_spend':
      case 'break_shield':
        if (e.amount) float('-' + n(e.amount) + ' shield', blue);
        sfx('shieldDown');
        return 150;
      case 'poison':
        float('+' + n(e.amount ?? 0) + ' poison', violet);
        rise(this, at.x - 74, at.y, { color: [0xb68cff], count: 5, spread: 40, height: 30 });
        sfx('poison');
        return 170;
      case 'poison_tick':
        float('-' + n(e.amount ?? 0) + ' poison', violet, true);
        gs[e.target].shake();
        sfx('poison');
        return 380;
      case 'poison_remove':
      case 'cleanse':
        if (e.amount) float('-' + n(e.amount) + ' poison', green);
        return 140;
      case 'heal':
        float('+' + n(e.amount ?? 0) + ' health', green);
        sfx('heal');
        return 170;
      case 'lose_hp':
        float('-' + n(e.amount ?? 0) + ' (cost)', rose);
        gs[e.target].shake();
        sfx('hit');
        return 220;
      case 'energy':
        if (e.actor === 0) {
          const t = this.text(1110, 226, '+' + n(e.amount ?? 0) + ' energy', gold, 16).setDepth(150);
          this.tweens.add({
            targets: t,
            y: 206,
            alpha: 0,
            duration: 700,
            onComplete: () => {
              t.destroy();
            },
          });
        }
        sfx('energy');
        return 200;
      case 'draw':
        if (e.actor === 0) sfx('cardDraw');
        return e.actor === 0 ? 90 : 10;
      case 'reshuffle':
        sfx('shuffle');
        if (e.actor === 0) this.say('Discard pile shuffled into your draw pile.');
        return 200;
      case 'power_enter':
        if (e.actor === 0) this.say(`${card(e.card?.id ?? '').name} is now active.`);
        sfx('power');
        return 260;
      case 'copy':
        this.say(`A temporary copy of ${card(e.card?.id ?? '').name} joins your hand.`);
        return 200;
      case 'repeat':
        this.say('Echo: the Attack happens again, free.');
        return 220;
      case 'echo_charge':
      case 'overcharge_charge':
        this.say(
          e.kind === 'echo_charge'
            ? 'Echo: your next Attack this turn repeats.'
            : 'Overcharge: your next Attack this turn deals double.',
        );
        return 220;
      case 'skip':
        this.say(
          `The rival skips ${card(e.card?.id ?? '').name} (${e.reason === 'energy' ? 'not enough energy' : e.reason === 'fizzle' ? 'its target is gone: it fizzles, nothing spent' : 'no longer in hand'}).`,
          true,
        );
        return 420;
      case 'charge':
        float('+' + n(e.amount ?? 0) + ' Charge', gold, (e.amount ?? 0) >= 6);
        sfx('energy');
        return 260;
      case 'charge_spend':
        if (e.amount) float('-' + n(e.amount) + ' Charge', gold);
        return 160;
      case 'charge_drain':
        float(e.amount ? '-' + n(e.amount) + ' Charge' : 'no Charge', green);
        this.say(`Loose Wire pulls ${n(e.amount ?? 0)} Charge from ${e.target === 1 ? 'the rival' : 'you'}.`);
        sfx('shieldDown');
        return 300;
      case 'strength':
        float('+' + n(e.amount ?? 0) + ' Strength', rose);
        sfx('power');
        return 220;
      case 'weakness':
        float('+' + n(e.amount ?? 0) + ' Weakness', violet);
        sfx('poison');
        return 220;
      case 'weakness_end':
        this.say(`${e.target === 0 ? 'Your' : "The rival's"} Weakness wears off.`);
        return 160;
      case 'silence':
      case 'sabotage':
      case 'restore': {
        const name = card(e.card?.id ?? '').name;
        const chip = e.card ? this.powerChips[e.target].get(e.card.uid) : undefined;
        if (chip) {
          chip.setAlpha(e.kind === 'restore' ? 1 : 0.35);
          this.tweens.add({ targets: chip, scaleX: 1.25, scaleY: 1.25, duration: 120, yoyo: true });
        }
        const whose = e.target === 0 ? 'Your' : "The rival's";
        this.say(
          e.kind === 'silence'
            ? `${whose} ${name} is silenced until the end of its owner's next turn.`
            : e.kind === 'sabotage'
              ? `${whose} ${name} is shuffled back into its owner's draw pile.`
              : `${whose} ${name} is active again.`,
          e.kind !== 'restore' && e.target === 0,
        );
        sfx(e.kind === 'restore' ? 'power' : 'shieldDown');
        return e.kind === 'restore' ? 260 : 420;
      }
      case 'wires': {
        const t = gs[e.target].centre;
        burst(this, t.x - 74, t.y - 14, { color: [0xffcf77, 0xfff0ce], count: 14, distance: 34 });
        float(`+${n(e.amount ?? 0)} Loose Wires`, gold);
        this.say(
          e.target === 0
            ? 'Dynamo shuffles 2 Loose Wires into YOUR draw pile. Each one drains 4 of the rival’s Charge.'
            : 'Your Dynamo shuffles 2 Loose Wires into the rival’s draw pile.',
          e.target === 0,
        );
        sfx('shuffle');
        return 520;
      }
      case 'fizzle':
        this.say('It fizzles: the target is gone.', true);
        return 300;
      case 'exhaust':
        return 80;
      case 'turn_end':
        if (e.actor === 0) this.say('The rival plays its plan.');
        return e.actor === 0 ? 300 : 120;
      case 'round':
        this.say(`Round ${n(e.amount ?? 0)}. The rival commits its next plan.`);
        return 300;
      case 'ko':
        sfx(e.target === 1 ? 'victory' : 'defeat');
        return 500;
      case 'discard':
        return e.reason === 'chosen' ? 220 : 0;
      case 'pay':
      case 'plan':
      case 'turn_start':
      case 'shield_expire':
      case 'draw_empty':
      case 'vanish':
      case 'timeout':
        return 40;
      default:
        return e.kind satisfies never;
    }
  }
  protected showPlayed(c: Card) {
    this.shownCard?.destroy();
    const view = new CardView(this, 0, 0, { cardId: c.id, instanceId: c.uid }, definition(c.id, c.temp));
    const box = this.add.container(860, 316, [view]).setDepth(120);
    view.setPosition(-70, -98);
    box.setAlpha(0);
    this.tweens.add({ targets: box, alpha: 1, y: box.y - 10, duration: 140 });
    this.shownCard = box;
  }
  protected tally(e: GameEvent) {
    const key = e.source?.uid;
    if (key === undefined || e.actor !== 0) return;
    let t = this.tallies.get(key);
    if (!t) {
      t = {
        name: card(e.source?.id ?? '').name,
        hits: 0,
        damage: 0,
        blocked: 0,
        shield: 0,
        poison: 0,
        heal: 0,
        energy: 0,
        draws: 0,
        lost: 0,
      };
      this.tallies.set(key, t);
    }
    if (e.kind === 'hit') {
      t.hits++;
      t.damage += (e.amount ?? 0) - (e.blocked ?? 0);
      t.blocked += e.blocked ?? 0;
    } else if (e.kind === 'shield_gain') t.shield += e.amount ?? 0;
    else if (e.kind === 'poison') t.poison += e.amount ?? 0;
    else if (e.kind === 'heal') t.heal += e.amount ?? 0;
    else if (e.kind === 'energy') t.energy += e.amount ?? 0;
    else if (e.kind === 'draw') t.draws++;
    else if (e.kind === 'lose_hp') t.lost += e.amount ?? 0;
  }
  /** "Living Armour · 4 hits · 12 damage", one line per card that did something. */
  protected lines(): string[] {
    const out: string[] = [];
    for (const t of this.tallies.values()) {
      const parts: string[] = [];
      if (t.hits)
        parts.push(
          `${n(t.hits)} hit${t.hits > 1 ? 's' : ''}`,
          `${n(t.damage)} damage${t.blocked ? ` (${n(t.blocked)} blocked)` : ''}`,
        );
      if (t.shield) parts.push(`+${n(t.shield)} shield`);
      if (t.poison) parts.push(`+${n(t.poison)} poison`);
      if (t.heal) parts.push(`+${n(t.heal)} health`);
      if (t.lost) parts.push(`-${n(t.lost)} health`);
      if (t.energy) parts.push(`+${n(t.energy)} energy`);
      if (t.draws) parts.push(`drew ${n(t.draws)}`);
      if (parts.length) out.push([t.name, ...parts].join(' · '));
    }
    return out;
  }
  protected showCallouts() {
    this.calloutBox.removeAll(true);
    this.lines()
      .slice(-6)
      .forEach((l, i) => {
        const t = this.text(560, 262 + i * 20, l, i === 0 ? gold : cream, 12);
        this.calloutBox.add(t);
      });
    this.calloutBox.setDepth(130);
  }
  protected breakdownLines() {
    return [...this.lastSummary, ...this.lines()];
  }
  protected summarise(events: GameEvent[]) {
    const mine = events.filter((e) => e.actor === 0);
    const dealt = events
      .filter((e) => e.kind === 'hit' && e.target === 1)
      .reduce((a, e) => a + (e.amount ?? 0) - (e.blocked ?? 0), 0);
    const taken = events
      .filter((e) => (e.kind === 'hit' || e.kind === 'poison_tick') && e.target === 0)
      .reduce((a, e) => a + (e.amount ?? 0) - (e.blocked ?? 0), 0);
    const triggers = new Set(mine.filter((e) => e.kind === 'trigger').map((e) => e.source?.id));
    this.lastSummary = [
      `Last action: ${n(events.length)} events, ${n(triggers.size)} Power${triggers.size === 1 ? '' : 's'} triggered`,
      `You dealt ${n(dealt)}${taken ? `, you took ${n(taken)}` : ''}`,
    ];
  }

  // ---- The end of a match ----------------------------------------------------------------------
  protected result(g: Game) {
    if (!g.over) return;
    const win = g.over.reason === 'ko' && g.over.winner === 0;
    const title =
      g.over.reason === 'timeout'
        ? 'Timeout'
        : g.over.winner === 'draw'
          ? 'Draw'
          : win
            ? 'Victory'
            : 'Defeat';
    const first = this.children.list.length;
    this.add.rectangle(640, 360, 1280, 720, 0x0b0910, 0.55).setInteractive();
    this.box(640, 330, 520, 280, 0x2b2539, win ? 0xffcf77 : 0xd9757a);
    this.text(640, 236, title, win ? gold : rose, 40);
    this.text(
      640,
      284,
      `Round ${n(g.round)} · You ${n(Math.max(0, g.sides[0].hp))} · ${g.rival} ${n(Math.max(0, g.sides[1].hp))}`,
      cream,
      16,
    );
    this.button(
      510,
      340,
      240,
      'Rematch same seed',
      () => {
        this.rematch(false);
      },
      'primary',
    );
    this.button(770, 340, 240, this.start_.demo !== undefined ? 'Reset demo' : 'New shuffle', () => {
      this.rematch(true);
    });
    this.button(510, 392, 240, 'Edit deck', () => {
      this.editor();
    });
    this.button(770, 392, 240, 'Playground menu', () => {
      this.home();
    });
    // Everything made for the result sits above the board, in creation order.
    this.children.list
      .slice(first)
      .forEach((o, i) => (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(300 + i));
    if (win) burst(this, 640, 236, { color: [0xffcf77, 0x8ceac6, 0xffa39e], count: 30, distance: 90 });
  }
}

export function snapshot(g: Game): Snapshot {
  const [a, b] = g.sides;
  return {
    hp: [a.hp, b.hp],
    shield: [a.shield, b.shield],
    poison: [a.poison, b.poison],
    energy: [a.energy, b.energy],
    charge: [a.charge, b.charge],
    strength: [a.strength, b.strength],
    weakness: [a.weakness, b.weakness],
  };
}
/** A legal target for checking whether a card could be played now. */
export function sampleTarget(g: Game, c: Card): number | undefined {
  const t = card(c.id).target;
  if (t === 'hand') return g.sides[0].hand.find((x) => x.uid !== c.uid)?.uid;
  if (t) return targetsFor(g, 0, c.id)[0];
  return undefined;
}

export type { ComboCard };
