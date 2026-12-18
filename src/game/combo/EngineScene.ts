// Brief 007: Engine Battles (development practice, /?stacks, from the Combo Playground). The same
// rules, playback and editor as the playground, with a board that shows both engines: each side's
// Powers, Charge and statuses, and what the start of the rival's next turn will do before its plan.
import Phaser from 'phaser';
import { addText, fitText, setTextSize } from '../ui/text';
import { PLAYER_PORTRAIT, TEXTURE_KEYS as tex } from '../scenes/keys';
import { playSfx } from '../audio/sound';
import { card, ENGINE_RIVALS, ENGINE_STARTERS } from './cards';
import {
  ComboScene,
  COMBO_KEY,
  cream,
  CUSTOM,
  ENGINE_KEY,
  Gauge,
  gold,
  type Memory,
  mint,
  muted,
  n,
  violet,
  rose,
  snapshot,
  SPEEDS,
} from './ComboScene';
import { allocation, forecast, newGame, planText, thorns, type Game, type Snapshot } from './rules';
import { REPLAYS } from './replays';

export { ENGINE_KEY };

const engineMemory: Memory = {
  decks: Object.fromEntries([
    ...Object.entries(ENGINE_STARTERS).map(([k, v]) => [k, [...v]]),
    [CUSTOM, []],
  ]) as Record<string, string[]>,
  slot: 'Rush',
  rival: 'Engineer',
  mode: 'fixed',
  seed: 1,
  speed: 0,
  breakdown: true,
};

export class EngineScene extends ComboScene {
  protected override mem = engineMemory;
  protected override homeLabel = 'Back to Engine Battles';
  private replay: number | undefined;
  private statusText: [Phaser.GameObjects.Text, Phaser.GameObjects.Text] | undefined;
  private lastThreat: { key: string; incoming: number } | undefined;

  constructor() {
    super(ENGINE_KEY);
  }
  protected override starters() {
    return ENGINE_STARTERS;
  }
  protected override leave() {
    this.scene.start(COMBO_KEY, {});
  }

  // ---- Home ------------------------------------------------------------------------------------
  protected override home() {
    this.clear('home');
    this.replay = undefined;
    this.text(640, 36, 'THE COLLECTOR    /    PRACTICE    /    COMBO PLAYGROUND', mint, 14);
    this.text(640, 78, 'Engine Battles', gold, 40);
    this.text(
      640,
      118,
      'Build an engine during the duel, race the rival’s, or break it. Both sides start with nothing.',
      cream,
    );
    this.button(
      640,
      168,
      380,
      'Race the Engineer  >',
      () => {
        this.mem.rival = 'Engineer';
        this.startDuel(false);
      },
      'primary',
      50,
    );
    this.text(640, 204, 'A fresh shuffle with your selected deck and energy.', muted, 10);
    // Rivals.
    Object.entries(ENGINE_RIVALS).forEach(([name, r], i) => {
      const x = 240 + i * 400;
      const picked = this.mem.rival === name;
      const bg = this.box(x, 282, 370, 104, picked ? 0x2f3f45 : 0x2b2539, picked ? 0x8ceac6 : 0x846995);
      this.add.image(x - 140, 282, tex.portrait(r.portrait)).setScale(0.8);
      this.text(x + 36, 252, name, picked ? mint : gold, 18);
      fitText(this.text(x + 36, 294, r.specialty ?? '', cream, 12, 270), 280, 56, 8);
      bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        playSfx('click');
        this.mem.rival = name;
        this.home();
      });
    });
    this.text(150, 368, 'Your deck', muted);
    Object.keys(this.mem.decks).forEach((s, i) => {
      this.button(
        330 + i * 200,
        368,
        190,
        `${s} (${n(this.mem.decks[s]?.length ?? 0)})`,
        () => {
          this.mem.slot = s;
          this.home();
        },
        this.mem.slot === s ? 'on' : 'plain',
      );
    });
    this.text(150, 418, 'Energy', muted);
    (['fixed', 'ramp'] as const).forEach((m, i) => {
      this.button(
        330 + i * 200,
        418,
        190,
        m === 'fixed' ? 'Fixed 3' : 'Ramp 3 → 8',
        () => {
          this.mem.mode = m;
          this.home();
        },
        this.mem.mode === m ? 'on' : 'plain',
      );
    });
    this.text(860, 418, `Seed ${n(this.mem.seed)}`, muted);
    const deck = this.mem.decks[this.mem.slot] ?? [];
    this.button(
      450,
      476,
      300,
      `Duel the ${this.mem.rival}  >`,
      () => {
        this.startDuel(true);
      },
      deck.length ? 'primary' : 'plain',
      40,
    );
    this.button(
      790,
      476,
      260,
      'Edit deck',
      () => {
        this.editor();
      },
      'plain',
      40,
    );
    this.text(640, 534, 'REPLAY A MOMENT  ·  real shuffles from round one, nothing scripted', muted);
    REPLAYS.forEach((rp, i) => {
      const x = 240 + i * 400;
      this.box(x, 604, 370, 92, 0x2b2539, 0x846995);
      this.text(x, 574, rp.title, gold, 14);
      fitText(
        this.text(
          x,
          602,
          `${rp.starter} vs ${rp.rival} · ${rp.mode === 'fixed' ? 'Fixed 3' : 'Ramp'} · seed ${n(rp.seed)} · round ${n(rp.round)}`,
          muted,
          10,
          350,
        ),
        350,
        16,
        8,
      );
      this.button(
        x,
        630,
        160,
        'Replay',
        () => {
          this.startReplay(i);
        },
        'plain',
        28,
      );
    });
    this.button(640, 690, 300, 'Back to the Combo Playground', () => {
      this.leave();
    });
  }

  private startReplay(i: number) {
    const rp = REPLAYS[i];
    if (!rp) return;
    this.replay = i;
    this.choosing = undefined;
    this.aiming = undefined;
    this.start_ = {};
    this.lastThreat = undefined;
    this.game_ = newGame({
      seed: rp.seed,
      deck: ENGINE_STARTERS[rp.starter] ?? [],
      rival: rp.rival,
      mode: rp.mode,
    }).game;
    this.duel();
    this.say(`${rp.title}: ${rp.hint}`);
  }
  protected override startDuel(sameSeed = true) {
    this.replay = undefined;
    this.lastThreat = undefined;
    super.startDuel(sameSeed);
  }
  protected override rematch(fresh: boolean) {
    if (this.replay !== undefined && !fresh) {
      this.startReplay(this.replay);
      return;
    }
    super.rematch(fresh);
  }

  // ---- The duel --------------------------------------------------------------------------------
  protected override duel() {
    const g = this.game_;
    if (!g) {
      this.home();
      return;
    }
    this.clear('duel');
    const rival = ENGINE_RIVALS[g.rival];
    this.topBar(g);
    this.gauges = [
      new Gauge(this, 16, 300, 'YOU', PLAYER_PORTRAIT, g.sides[0].maxHp, false),
      new Gauge(this, 16, 52, g.rival.toUpperCase(), rival?.portrait ?? 'oliver', g.sides[1].maxHp, true),
    ];
    this.statusText = [this.statusLine(g, 0, 448), this.statusLine(g, 1, 198)];
    this.setGauges(snapshot(g));
    // Engines: each side's Powers in its own column.
    this.text(274, 62, 'RIVAL ENGINE', rose, 10).setOrigin(0, 0.5);
    if (!g.sides[1].powers.length) this.text(388, 92, 'No Powers yet.', muted, 10);
    this.text(274, 306, 'YOUR ENGINE', mint, 10).setOrigin(0, 0.5);
    const mine = forecast(g, 0);
    fitText(
      addText(this, 274, 322, 'Your next start: ' + startWords(mine, g, 0), {
        color: muted,
        fontSize: '10px',
      }).setOrigin(0, 0.5),
      236,
      16,
      8,
    );
    if (!g.sides[0].powers.length) this.text(388, 352, 'No Powers yet.', muted, 10);
    this.powers(g);
    this.forecastStrip(g);
    this.planRow(g);
    this.calloutBox = this.add.container(0, 0);
    this.rightColumn(g);
    this.message = this.text(720, 446, 'Click a card to play it now.', mint, 12, 440);
    // A replay's note sits in the middle of the board, clear of the hand.
    const rp = this.replay !== undefined ? REPLAYS[this.replay] : undefined;
    if (rp) {
      this.box(732, 384, 424, 76, 0x221d2e, 0x463c52);
      fitText(this.text(732, 384, rp.hint, violet, 10, 408), 408, 68, 8);
    }
    if (this.choosing !== undefined || this.aiming !== undefined)
      this.button(
        1118,
        690,
        200,
        `Cancel ${card(g.sides[0].hand.find((c) => c.uid === (this.choosing ?? this.aiming))?.id ?? 'jam').name}  (Esc)`,
        () => {
          this.cancelChoice();
        },
        'warn',
        30,
      );
    this.handRow(g);
    if (g.over) this.result(g);
  }

  private topBar(g: Game) {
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
    const label =
      this.replay !== undefined
        ? `Replay · ${REPLAYS[this.replay]?.title ?? ''}`
        : `${this.mem.slot} vs ${g.rival} · ${g.mode === 'fixed' ? 'Fixed 3' : 'Ramp'} · Seed ${n(g.seed)}`;
    fitText(addText(this, 290, 24, label, { color: muted, fontSize: '12px' }).setOrigin(0, 0.5), 270, 20, 8);
    this.button(
      640,
      24,
      150,
      g.mode === 'fixed' ? 'Switch to Ramp' : 'Switch to Fixed 3',
      () => {
        this.mem.mode = g.mode === 'fixed' ? 'ramp' : 'fixed';
        // Same seed, rival and deck.
        const rp = this.replay !== undefined ? REPLAYS[this.replay] : undefined;
        this.lastThreat = undefined;
        this.game_ = newGame({
          seed: g.seed,
          deck: rp ? (ENGINE_STARTERS[rp.starter] ?? []) : (this.mem.decks[this.mem.slot] ?? []),
          rival: g.rival,
          mode: this.mem.mode,
        }).game;
        this.duel();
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
  }

  private rightColumn(g: Game) {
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
    this.text(1110, 380, 'The rival’s turn starts, then it plays its plan.', muted, 10);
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
      'New shuffle',
      () => {
        this.rematch(true);
      },
      'plain',
      30,
    );
    this.setEnergy(g.sides[0].energy, allocation(g.mode, g.round));
    if (this.mem.breakdown) {
      this.box(1118, 560, 300, 236, 0x221d2e, 0x463c52);
      this.text(1118, 458, 'LAST ACTION', muted, 10);
      addText(this, 978, 474, this.breakdownLines().join('\n'), {
        color: cream,
        fontSize: '12px',
        lineSpacing: 2,
        wordWrap: { width: 280 },
      });
    }
  }

  /** Charge and statuses under a side's panel; hover explains each. */
  private statusLine(g: Game, seat: 0 | 1, y: number) {
    const t = addText(this, 20, y, '', {
      color: cream,
      fontSize: '12px',
      lineSpacing: 1,
      wordWrap: { width: 240 },
    }).setOrigin(0, 0.5);
    t.setInteractive().on('pointerover', () => {
      const s = g.sides[seat];
      this.say(
        `Charge persists until spent or drained (Auto Turrets fire it each start, Discharge spends it). ` +
          `Strength +${n(s.strength)} to each printed Attack hit. ` +
          (s.weakness
            ? `Weakness -${n(s.weakness)} per printed Attack hit through the end of its next turn. `
            : '') +
          (thorns(s)
            ? `Thorns ${n(thorns(s))}: printed Attack hits that cost health take that much back.`
            : ''),
      );
    });
    return t;
  }
  protected override setGauges(s: Snapshot) {
    super.setGauges(s);
    const g = this.game_;
    if (!this.statusText || !g) return;
    for (const seat of [0, 1] as const) {
      const parts = [`Charge ${n(s.charge[seat])}`];
      if (s.strength[seat]) parts.push(`Strength ${n(s.strength[seat])}`);
      if (s.weakness[seat]) parts.push(`Weakness ${n(s.weakness[seat])}`);
      const th = thorns(g.sides[seat]);
      if (th) parts.push(`Thorns ${n(th)}`);
      if (seat === 1 && s.energy[1]) parts.push(`Energy ${n(s.energy[1])}`);
      const t = this.statusText[seat].setText(parts.join('  ·  '));
      t.setColor(s.charge[seat] ? gold : cream);
    }
  }
  protected override chipSpot(seat: 0 | 1, i: number) {
    return { x: 274 + 56 + (i % 2) * 118, y: (seat === 0 ? 340 : 82) + Math.floor(i / 2) * 24, w: 112 };
  }

  /** What the start of the rival's turn will do, before its card row. Updated after every action. */
  private forecastStrip(g: Game) {
    const f = forecast(g, 1);
    const box = this.box(732, 78, 424, 48, f.lethal ? 0x4a2030 : 0x2b2539, f.lethal ? 0xffa39e : 0x846995);
    this.text(528, 62, 'WHEN THE RIVAL’S TURN STARTS', rose, 10).setOrigin(0, 0.5);
    const words = f.lethal
      ? 'LETHAL: its start alone would finish you. ' + startWords(f, g, 1)
      : startWords(f, g, 1);
    fitText(this.text(528, 86, words, f.lethal ? rose : cream, 12, 412).setOrigin(0, 0.5), 412, 30, 8);
    // A cue when the threat changes because of something you did.
    const key = String(g.round);
    const was = this.lastThreat;
    if (was && was.key === key && was.incoming !== f.incoming) {
      this.tweens.add({ targets: box, scaleX: 1.04, scaleY: 1.12, duration: 140, yoyo: true, repeat: 1 });
      this.time.delayedCall(0, () => {
        this.say(
          `Threat changed: the rival’s start now costs you ${n(f.incoming)} health (was ${n(was.incoming)}).`,
          f.incoming > was.incoming,
        );
      });
    }
    this.lastThreat = { key, incoming: f.incoming };
  }

  protected override planRow(g: Game) {
    this.planTiles = [];
    this.text(528, 108, 'RIVAL PLAN', rose, 10).setOrigin(0, 0.5);
    this.text(608, 108, 'committed before your turn · plays in this order', muted, 10).setOrigin(0, 0.5);
    if (!g.plan.length) this.text(732, 162, 'Pass: no cards planned.', muted, 12);
    const energy = forecast(g, 1).energy;
    let spent = 0;
    g.plan.forEach((c, i) => {
      const x = 528 + 52 + i * 110;
      const def = card(c.id);
      spent += def.cost;
      const short = i >= g.planDone && spent > energy;
      const tile = this.add
        .rectangle(x, 168, 104, 96, 0x3a2533)
        .setStrokeStyle(2, short ? 0x9a8aa8 : 0xd9757a);
      this.planTiles.push(tile);
      this.add.circle(x - 42, 124, 9, 0x1b1726).setStrokeStyle(2, 0xffa39e);
      this.text(x - 42, 124, n(i + 1), rose, 10);
      fitText(this.text(x + 8, 130, def.name, cream, 12), 80, 18, 8);
      this.add.image(x, 156, tex.cardArt(def.art)).setScale(0.4);
      fitText(
        this.text(x, 196, def.kind === 'power' ? powerShort(c.id) : planText(g, c), gold, 10, 98),
        98,
        30,
        8,
      );
      if (short) {
        this.add.rectangle(x, 168, 104, 96, 0x0b0910, 0.55);
        this.text(x, 168, 'CAN’T AFFORD\n(will skip)', rose, 10);
      }
      if (i < g.planDone) tile.setAlpha(0.4);
      tile.setInteractive().on('pointerover', () => {
        this.say(
          `Plan ${n(i + 1)}: ${def.name} (${n(def.cost)} energy). ${def.text}` +
            (short
              ? ` It now costs more energy than the rival will have (${n(energy)}): it will be skipped.`
              : ''),
          short,
        );
      });
    });
  }

  /** Messages stay on two lines, clear of the hand. */
  protected override say(s: string, warn = false) {
    super.say(s, warn);
    setTextSize(this.message, 12);
    fitText(this.message, 440, 36, 8);
  }

  protected override showCallouts() {
    this.calloutBox.removeAll(true);
    this.lines()
      .slice(-6)
      .forEach((l, i) => {
        const t = fitText(
          addText(this, 528, 244 + i * 18, l, { color: i === 0 ? gold : cream, fontSize: '12px' }).setOrigin(
            0,
            0.5,
          ),
          250,
          18,
          8,
        );
        this.calloutBox.add(t);
      });
    this.calloutBox.setDepth(130);
  }
}

/** "Energy 4 (+1) · Charge 6 → 10 · Turret fires 10: 10 to health" */
function startWords(f: ReturnType<typeof forecast>, g: Game, seat: 0 | 1): string {
  const parts: string[] = [`Energy ${n(f.energy)}${f.generators ? ` (+${n(f.generators)} Generator)` : ''}`];
  if (f.chargeGain || g.sides[seat].charge)
    parts.push(
      f.chargeGain
        ? `Charge ${n(g.sides[seat].charge)} → ${n(f.chargeAfter)}`
        : `Charge stays ${n(g.sides[seat].charge)}`,
    );
  if (f.shots.length) {
    const shots = f.shots.map((s) => n(s.amount)).join(' + ');
    parts.push(
      seat === 1
        ? `${f.shots.length > 1 ? 'Turrets fire' : 'Turret fires'} ${shots}: ${n(f.incoming)} to your health`
        : `${f.shots.length > 1 ? 'Turrets fire' : 'Turret fires'} ${shots}`,
    );
  }
  if (parts.length === 1) parts.push('no start effects');
  return parts.join('  ·  ');
}

/** A Power in the rival's plan, in a few words. */
function powerShort(id: string): string {
  const c = card(id);
  if (c.start?.kind === 'turret') return 'Power: fires its Charge every start';
  if (c.start?.kind === 'charge') return `Power: +${n(c.start.amount)} Charge every start; Wires for you`;
  if (c.start?.kind === 'energy') return `Power: +${n(c.start.amount)} energy every start`;
  if (c.chargeTimes) return 'Power: doubles its Charge gains';
  if (c.thorns) return `Power: Thorns ${n(c.thorns)}`;
  if (c.hitBonus) return `Power: +${n(c.hitBonus)} per Attack hit`;
  if (c.shieldTimes) return 'Power: doubles shield gains';
  return 'Power: ' + c.text;
}
