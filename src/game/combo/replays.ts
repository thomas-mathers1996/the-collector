// Brief 007: reproducible moments from real shuffled duels (found by findReplays.ts). Each starts at
// round one with nothing scripted; the hint says what to look for and when.
import type { EnergyMode } from './rules';

export interface Replay {
  title: string;
  starter: string;
  rival: string;
  seed: number;
  mode: EnergyMode;
  /** The round where the moment happens. */
  round: number;
  hint: string;
}

export const REPLAYS: readonly Replay[] = [
  {
    title: 'Rush before the engine',
    starter: 'Rush',
    rival: 'Engineer',
    seed: 6,
    mode: 'fixed',
    round: 3,
    hint: 'The Engineer is still installing. One line: R1 Battle Cry, Overcharge, Flurry; R2 Battle Cry, Hoarder, Quick Jab; R3 Overcharge, Flurry wins before its Turret ever fires.',
  },
  {
    title: 'An engine comes online',
    starter: 'Engine',
    rival: 'Engineer',
    seed: 23,
    mode: 'fixed',
    round: 4,
    hint: 'Watch the rival’s start forecast: 2, then 10, then 32 incoming by round 4 if nobody stops it (one line: R1 Rapid Guard, Quick Jab, Shield Bash; R2 Rapid Guard, Deep Breath, Ramplate; R3 Rapid Guard, Shield Bash, Loose Wire). Can your own engine race it?',
  },
  {
    title: 'Wire or race?',
    starter: 'Rush',
    rival: 'Engineer',
    seed: 4,
    mode: 'fixed',
    round: 3,
    hint: 'Round 3 (one line: R1 Battle Cry, Heavy Swing, Desperate Bargain, Quick Jab; R2 Overcharge, Flurry, Quick Jab): the rival is at 31 with 8 Charge, a Turret and a Discharge planned. Drain it with the Loose Wire, or spend your 3 energy on damage?',
  },
];
