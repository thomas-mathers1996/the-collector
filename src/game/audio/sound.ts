import { getSettings } from '../settingsStore';

/**
 * Every sound effect in the game (Phase 6 plan, milestone 6.4). They are
 * synthesised with the Web Audio API when played: no sound files and no
 * dependency. No music, by the plan.
 */
export type Sfx =
  // Menus and buttons
  | 'click'
  | 'tick'
  | 'confirm'
  | 'deny'
  | 'open'
  | 'close'
  // The room
  | 'step'
  | 'use'
  | 'sleep'
  | 'wake'
  // Duels
  | 'cardDraw'
  | 'cardPlay'
  | 'shuffle'
  | 'hit'
  | 'bigHit'
  | 'block'
  | 'shieldUp'
  | 'shieldDown'
  | 'heal'
  | 'poison'
  | 'poisonTick'
  | 'energy'
  | 'power'
  | 'yourTurn'
  | 'rivalTurn'
  | 'victory'
  | 'defeat'
  | 'champion'
  // Coins and boosters
  | 'coin'
  | 'purchase'
  | 'packTear'
  | 'cardFlip'
  | 'newCard'
  | 'rare';

interface Tone {
  freq: number;
  /** Slide to this frequency over the tone. */
  to?: number;
  dur: number;
  wave?: OscillatorType;
  gain?: number;
  delay?: number;
}

interface Noise {
  dur: number;
  gain?: number;
  delay?: number;
  filter: BiquadFilterType;
  freq: number;
  /** Sweep the filter to this frequency over the sound. */
  to?: number;
  q?: number;
}

type Part = { tone: Tone } | { noise: Noise };

const t = (freq: number, dur: number, extra: Partial<Tone> = {}): Part => ({ tone: { freq, dur, ...extra } });
const n = (filter: BiquadFilterType, freq: number, dur: number, extra: Partial<Noise> = {}): Part => ({ noise: { filter, freq, dur, ...extra } });

/** A melody: one tone per note, each starting when the one before it has had `step` seconds. */
function notes(freqs: readonly number[], step: number, dur: number, extra: Partial<Tone> = {}): Part[] {
  return freqs.map((freq, i) => t(freq, i === freqs.length - 1 ? dur * 2.5 : dur, { ...extra, delay: (extra.delay ?? 0) + i * step }));
}

// Note frequencies (Hz), named for readability.
const G3 = 196, C4 = 262, E4 = 330, G4 = 392, A4 = 440, C5 = 523, D5 = 587, E5 = 659, G5 = 784, B5 = 988, C6 = 1047, E6 = 1319, G6 = 1568;

/**
 * The recipes. Soft triangle and sine tones for the cosy tone (STYLE_GUIDE.md),
 * square waves only quietly for retro chirps, filtered noise for paper,
 * footsteps and hits.
 */
const RECIPES: Record<Sfx, readonly Part[]> = {
  click: [t(1200, 0.035, { to: 900, gain: 0.08 })],
  tick: [t(950, 0.025, { gain: 0.06 })],
  confirm: [t(660, 0.06, { gain: 0.1 }), t(990, 0.09, { gain: 0.1, delay: 0.05 })],
  deny: [t(190, 0.1, { to: 150, wave: 'square', gain: 0.05 }), t(150, 0.12, { to: 120, wave: 'square', gain: 0.05, delay: 0.1 })],
  open: [n('bandpass', 700, 0.14, { to: 2400, gain: 0.08, q: 1.2 }), t(520, 0.1, { to: 780, gain: 0.05 })],
  close: [n('bandpass', 2400, 0.14, { to: 700, gain: 0.08, q: 1.2 }), t(700, 0.1, { to: 470, gain: 0.05 })],

  step: [n('lowpass', 380, 0.05, { gain: 0.25 })],
  use: [t(C5, 0.05, { gain: 0.08 }), t(G5, 0.08, { gain: 0.08, delay: 0.045 })],
  sleep: notes([C5, A4, G4], 0.32, 0.28, { wave: 'sine', gain: 0.08 }),
  wake: notes([G4, C5, E5], 0.12, 0.1, { wave: 'sine', gain: 0.08 }),

  cardDraw: [n('bandpass', 1800, 0.07, { to: 4200, gain: 0.1, q: 0.8 })],
  cardPlay: [n('bandpass', 1300, 0.09, { to: 500, gain: 0.12, q: 0.9 }), t(300, 0.08, { to: 170, gain: 0.08 })],
  shuffle: [0, 0.035, 0.07, 0.105, 0.14].map((delay) => n('bandpass', 2600, 0.03, { gain: 0.1, delay, q: 1.5 })),
  hit: [t(220, 0.14, { to: 70, wave: 'square', gain: 0.07 }), n('lowpass', 1300, 0.1, { gain: 0.16 })],
  bigHit: [t(180, 0.24, { to: 45, wave: 'square', gain: 0.08 }), n('lowpass', 900, 0.2, { gain: 0.22 }), t(80, 0.26, { wave: 'sine', gain: 0.18 })],
  block: [t(1400, 0.09, { to: 1100, gain: 0.08 }), t(2100, 0.07, { gain: 0.04, delay: 0.02 })],
  shieldUp: [t(A4, 0.16, { to: 880, gain: 0.08 }), t(1320, 0.14, { wave: 'sine', gain: 0.04, delay: 0.07 })],
  shieldDown: [n('bandpass', 3000, 0.14, { gain: 0.04 }), t(900, 0.16, { to: 380, gain: 0.04 })],
  heal: notes([C5, E5, G5], 0.07, 0.09, { wave: 'sine', gain: 0.07 }),
  poison: [t(300, 0.12, { to: 200, wave: 'sine', gain: 0.1 }), t(500, 0.05, { to: 720, wave: 'sine', gain: 0.05, delay: 0.08 }), t(560, 0.05, { to: 800, wave: 'sine', gain: 0.05, delay: 0.15 })],
  poisonTick: [t(260, 0.2, { to: 150, wave: 'sine', gain: 0.11 }), n('lowpass', 500, 0.12, { gain: 0.06 })],
  energy: [t(660, 0.08, { to: 1320, wave: 'square', gain: 0.03 }), t(1320, 0.07, { gain: 0.06, delay: 0.06 })],
  power: [t(G4, 0.1, { gain: 0.07 }), t(D5, 0.14, { gain: 0.07, delay: 0.06 })],
  yourTurn: [t(C5, 0.08, { gain: 0.08 }), t(G5, 0.14, { gain: 0.08, delay: 0.08 })],
  rivalTurn: [t(G4, 0.08, { gain: 0.06 }), t(D5 / 2, 0.14, { gain: 0.06, delay: 0.08 })],
  victory: [...notes([C5, E5, G5, C6], 0.11, 0.1, { gain: 0.09 }), t(C4, 0.6, { wave: 'sine', gain: 0.08, delay: 0.33 })],
  defeat: [...notes([G4, E4, C4], 0.2, 0.17, { gain: 0.08 }), t(G3 / 2, 0.6, { wave: 'sine', gain: 0.06, delay: 0.4 })],
  champion: [
    ...notes([C5, E5, G5, C6, G5, C6, E6], 0.1, 0.09, { gain: 0.09 }),
    t(C4, 0.9, { wave: 'sine', gain: 0.08, delay: 0.6 }),
    t(G6, 0.6, { wave: 'sine', gain: 0.03, delay: 0.62 }),
  ],

  coin: [t(B5, 0.05, { wave: 'square', gain: 0.055 }), t(E6, 0.22, { wave: 'square', gain: 0.055, delay: 0.05 })],
  purchase: [t(B5, 0.05, { wave: 'square', gain: 0.035 }), t(E6, 0.18, { wave: 'square', gain: 0.035, delay: 0.05 }), n('highpass', 5000, 0.12, { gain: 0.04, delay: 0.05 })],
  packTear: [n('bandpass', 1400, 0.28, { to: 5200, gain: 0.12, q: 0.7 })],
  cardFlip: [n('bandpass', 2600, 0.05, { gain: 0.07, q: 1 }), t(600, 0.04, { to: 900, gain: 0.03 })],
  newCard: notes([C6, E6], 0.07, 0.07, { wave: 'sine', gain: 0.05 }),
  rare: [...notes([G5, B5, D5 * 2, G6], 0.08, 0.08, { wave: 'sine', gain: 0.07 }), t(2093, 0.4, { wave: 'triangle', gain: 0.025, delay: 0.3 })],
};

/** The same sound again within this many seconds is dropped, so bursts (five draws at once) do not pile up. */
const MIN_GAP = 0.035;

/**
 * Plays the effects through one AudioContext. Browsers only allow sound after
 * the player has pressed a key or clicked, so the context is created on the
 * first such input and sounds before it are skipped. Volume and mute come
 * from the settings (`src/meta/settings.ts`).
 */
class SoundPlayer {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly lastPlayed = new Map<Sfx, number>();
  /** The latest sounds played, for the dev console and browser tests. */
  readonly recent: Sfx[] = [];

  /** Starts listening for the first key press or click that may start the audio. */
  listen(): void {
    const unlock = (): void => {
      this.unlock();
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  private unlock(): void {
    if (this.context === null) {
      if (typeof AudioContext === 'undefined') return;
      this.context = new AudioContext();
      const compressor = this.context.createDynamicsCompressor();
      compressor.connect(this.context.destination);
      this.master = this.context.createGain();
      this.master.connect(compressor);
      this.applySettings();
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  /** Call after the volume or mute setting changes. */
  applySettings(): void {
    if (this.context === null || this.master === null) return;
    const { volume, muted } = getSettings();
    // Loudness is heard roughly on a square-law curve, so the slider feels even.
    this.master.gain.setValueAtTime(muted ? 0 : volume * volume, this.context.currentTime);
  }

  play(sfx: Sfx): void {
    if (import.meta.env.DEV) {
      this.recent.push(sfx);
      if (this.recent.length > 60) this.recent.shift();
    }
    const { context, master } = this;
    const settings = getSettings();
    if (context === null || master === null || context.state !== 'running' || settings.muted || settings.volume === 0) return;
    const now = context.currentTime;
    const last = this.lastPlayed.get(sfx);
    if (last !== undefined && now - last < MIN_GAP) return;
    this.lastPlayed.set(sfx, now);
    for (const part of RECIPES[sfx]) {
      if ('tone' in part) this.tone(context, master, now, part.tone);
      else this.noise(context, master, now, part.noise);
    }
  }

  private tone(context: AudioContext, out: AudioNode, now: number, spec: Tone): void {
    const start = now + (spec.delay ?? 0);
    const end = start + spec.dur;
    const oscillator = context.createOscillator();
    oscillator.type = spec.wave ?? 'triangle';
    oscillator.frequency.setValueAtTime(spec.freq, start);
    if (spec.to !== undefined) oscillator.frequency.exponentialRampToValueAtTime(spec.to, end);
    const gain = this.envelope(context, start, end, spec.gain ?? 0.1);
    oscillator.connect(gain).connect(out);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }

  private noise(context: AudioContext, out: AudioNode, now: number, spec: Noise): void {
    const start = now + (spec.delay ?? 0);
    const end = start + spec.dur;
    const source = context.createBufferSource();
    source.buffer = this.whiteNoise(context);
    const filter = context.createBiquadFilter();
    filter.type = spec.filter;
    filter.Q.value = spec.q ?? 1;
    filter.frequency.setValueAtTime(spec.freq, start);
    if (spec.to !== undefined) filter.frequency.exponentialRampToValueAtTime(spec.to, end);
    const gain = this.envelope(context, start, end, spec.gain ?? 0.1);
    source.connect(filter).connect(gain).connect(out);
    source.start(start, Math.random() * 0.5);
    source.stop(end + 0.02);
  }

  /** A quick attack and an exponential fade, so nothing clicks. */
  private envelope(context: AudioContext, start: number, end: number, peak: number): GainNode {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, Math.min(end, start + 0.006));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    return gain;
  }

  private whiteNoise(context: AudioContext): AudioBuffer {
    if (this.noiseBuffer !== null) return this.noiseBuffer;
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    return buffer;
  }
}

export const sound = new SoundPlayer();

/** Plays one sound effect (skipped while muted, or before the first key press or click). */
export function playSfx(sfx: Sfx): void {
  sound.play(sfx);
}

if (import.meta.env.DEV) (window as unknown as { sound: unknown }).sound = sound;
