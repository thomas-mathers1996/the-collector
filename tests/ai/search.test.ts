import { describe, expect, it } from 'vitest';
import { chooseAction, playMatch, profileAgent, randomAgent } from '../../src/ai';
import { CARDS } from '../../src/content/cards';
import { DECKS, MAX_DECK, STARTER_DECK } from '../../src/content/decks';
import { MAX, MAX_AI, RIVALS, type AiProfile } from '../../src/content/rivals';
import { applyAction, getView, seedRng, type Action, type BattleState } from '../../src/engine';
import { buildState, type PlayerSpec } from '../engine/helpers';

/** Max without the random noise, so tests are about judgement, not luck. */
const STEADY: AiProfile = { ...MAX_AI, randomness: 0 };

function decide(p1: PlayerSpec, p2: PlayerSpec = {}, profile: AiProfile = STEADY): { action: Action; state: BattleState } {
  const state = buildState({ cards: CARDS, p1, p2 });
  return { action: chooseAction(getView(state, 'p1'), profile, seedRng(1)).action, state };
}

function cardOf(state: BattleState, action: Action): string {
  if (action.type !== 'play_card') return action.type;
  return state.players.p1.hand.find((c) => c.instanceId === action.instanceId)?.cardId ?? 'not in hand';
}

describe('chooseAction', () => {
  it('takes lethal when it is available', () => {
    const { action, state } = decide({ hand: ['guard_up', 'quick_jab'] }, { health: 5 });
    expect(cardOf(state, action)).toBe('quick_jab');
  });

  it('looks ahead: builds shield before Ramplate to find lethal', () => {
    const { action, state } = decide({ hand: ['ramplate', 'quick_jab', 'stonewall'], energy: 2 }, { health: 7 });
    expect(cardOf(state, action)).toBe('stonewall');
  });

  it('plays cards in the order that gets the most out of them (Guard Up before Reinforce)', () => {
    const { action, state } = decide({ hand: ['reinforce', 'guard_up'], energy: 2 });
    expect(cardOf(state, action)).toBe('guard_up');
  });

  it('ends the turn when no play helps', () => {
    expect(decide({ hand: ['field_remedy'] }).action.type).toBe('end_turn'); // already at full health
  });

  it('ends the turn when nothing is affordable', () => {
    expect(decide({ hand: ['heavy_swing'], energy: 1 }).action.type).toBe('end_turn');
  });

  it('heals when hurt', () => {
    const { action, state } = decide({ hand: ['field_remedy'], health: 20 });
    expect(cardOf(state, action)).toBe('field_remedy');
  });

  it('returns a legal action from the real hand', () => {
    const { action, state } = decide({ hand: ['quick_jab', 'heavy_swing', 'guard_up'], drawPile: ['stonewall', 'ramplate'] });
    expect(action.type === 'end_turn' || state.players.p1.hand.some((c) => c.instanceId === action.instanceId)).toBe(true);
  });

  it('is deterministic for the same view and RNG, and advances its RNG', () => {
    const state = buildState({ cards: CARDS, p1: { hand: ['quick_jab', 'deep_breath'], drawPile: ['stonewall', 'ramplate', 'reinforce'] } });
    const a = chooseAction(getView(state, 'p1'), MAX_AI, seedRng(9));
    const b = chooseAction(getView(state, 'p1'), MAX_AI, seedRng(9));
    expect(a).toEqual(b);
    expect(a.rng).not.toBe(seedRng(9));
  });

  it('refuses to act out of turn', () => {
    const state = buildState({ cards: CARDS });
    expect(() => chooseAction(getView(state, 'p2'), MAX_AI, seedRng(1))).toThrow('not their turn');
  });
});

describe('playMatch', () => {
  it('replays exactly from the config, AI seed and decks', () => {
    const config = {
      seed: 77,
      cards: CARDS,
      players: { p1: { name: 'You', deck: STARTER_DECK.cards }, p2: { name: 'Max', deck: MAX_DECK.cards } },
    };
    const agents = { p1: profileAgent(MAX_AI), p2: profileAgent(MAX_AI) };
    expect(playMatch(config, agents, 5)).toEqual(playMatch(config, agents, 5));
  });

  for (const rival of RIVALS) {
    it(`${rival.name} clearly beats a player who picks random legal actions`, () => {
      let wins = 0;
      const games = rival === MAX ? 40 : 20;
      for (let seed = 1; seed <= games; seed++) {
        const deck = DECKS[seed % DECKS.length]?.cards ?? STARTER_DECK.cards;
        const { state } = playMatch(
          { seed, cards: CARDS, players: { p1: { name: rival.name, deck: rival.deck.cards }, p2: { name: 'Random', deck } } },
          { p1: profileAgent(rival.ai), p2: randomAgent },
          seed,
        );
        if (state.result?.kind === 'victory' && state.result.winner === 'p1') wins++;
      }
      expect(wins / games).toBeGreaterThanOrEqual(0.8);
    });
  }
});

/** Lets the AI play p1's whole turn; returns the state when it ends its turn and the cards it played. */
function playTurn(p1: PlayerSpec, profile: AiProfile = STEADY): { state: BattleState; played: string[] } {
  let state = buildState({ cards: CARDS, p1 });
  let rng = seedRng(1);
  const played: string[] = [];
  for (;;) {
    const decision = chooseAction(getView(state, 'p1'), profile, rng);
    rng = decision.rng;
    if (decision.action.type === 'end_turn') return { state, played };
    played.push(cardOf(state, decision.action));
    const result = applyAction(state, decision.action);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
}

describe('chooseAction: Powers and energy (Phase 2)', () => {
  /** A profile that values Powers clearly, so these tests are about judgement rather than Max's personality. */
  const SETUP: AiProfile = { ...STEADY, weights: { ...STEADY.weights, power: 10 } };

  it('plays a Power when it has energy to spare', () => {
    const { action, state } = decide({ hand: ['resonance'] }, {}, SETUP);
    expect(cardOf(state, action)).toBe('resonance');
  });

  it('ignores Powers when its profile gives them no value', () => {
    const noSetup: AiProfile = { ...STEADY, weights: { ...STEADY.weights, power: 0 } };
    expect(decide({ hand: ['resonance'] }, {}, noSetup).action.type).toBe('end_turn');
  });

  it('per-card values override the general Power weight', () => {
    const picky: AiProfile = { ...SETUP, weights: { ...SETUP.weights, powerValues: { resonance: 0 } } };
    expect(decide({ hand: ['resonance'] }, {}, picky).action.type).toBe('end_turn');
    const { action, state } = decide({ hand: ['spore_engine'] }, {}, picky);
    expect(cardOf(state, action)).toBe('spore_engine');
  });

  it('takes lethal instead of setting up a Power', () => {
    const { action, state } = decide({ hand: ['resonance', 'quick_jab'] }, { health: 5 }, SETUP);
    expect(cardOf(state, action)).toBe('quick_jab');
  });

  it('does not play a second Iron Memory, because copies do not stack', () => {
    expect(decide({ hand: ['iron_memory'], powers: ['iron_memory'] }, {}, SETUP).action.type).toBe('end_turn');
    // A second Spore Engine does stack, so it is still worth playing.
    const { action, state } = decide({ hand: ['spore_engine'], powers: ['spore_engine'] }, {}, SETUP);
    expect(cardOf(state, action)).toBe('spore_engine');
  });

  it('values a Power less late in the match', () => {
    // Early, the Power (worth 10) beats 2 damage from Spark; with the opponent nearly dead, damage wins.
    const early = decide({ hand: ['resonance', 'spark'], energy: 2 }, {}, SETUP);
    expect(cardOf(early.state, early.action)).toBe('resonance');
    const late = decide({ hand: ['resonance', 'spark'], energy: 0 }, { health: 6 }, SETUP);
    expect(cardOf(late.state, late.action)).toBe('spark');
  });

  it('plays Momentum when one more card this turn makes Echo Pulse hit harder', () => {
    // Spark then Echo Pulse: 2 + 3 = 5. Spark, Momentum, then Echo Pulse (two others): 2 + 6 = 8, for the same energy.
    const { state, played } = playTurn({ hand: ['echo_pulse', 'momentum', 'spark'], energy: 3 });
    expect(played).toContain('momentum');
    expect(state.players.p2.health).toBe(32);
  });

  it('does not play Momentum when there is nothing to spend the energy on', () => {
    expect(decide({ hand: ['momentum'] }).action.type).toBe('end_turn');
  });

  it('plays Arcane Note for its damage and draws, then uses what it drew', () => {
    const { action, state } = decide({ hand: ['arcane_note'], energy: 2, drawPile: ['quick_jab', 'quick_jab'] });
    expect(cardOf(state, action)).toBe('arcane_note');
  });
});

describe('chooseAction: search budget', () => {
  const COMBO_HAND: PlayerSpec = {
    hand: ['spark', 'spark', 'momentum', 'arcane_note', 'flicker', 'echo_pulse', 'quick_jab', 'brace'],
    energy: 4,
    drawPile: ['spark', 'flicker', 'momentum', 'arcane_note', 'echo_pulse', 'resonance'],
  };

  it('stays within its budget and still returns a legal action', () => {
    const tight: AiProfile = { ...STEADY, maxNodes: 60 };
    const state = buildState({ cards: CARDS, p1: COMBO_HAND });
    const decision = chooseAction(getView(state, 'p1'), tight, seedRng(3));
    const candidates = decision.options.length;
    expect(decision.nodes).toBeLessThanOrEqual(tight.samples * (tight.maxNodes + candidates));
    const { action } = decision;
    expect(action.type === 'end_turn' || state.players.p1.hand.some((c) => c.instanceId === action.instanceId)).toBe(true);
  });

  it("Max's budget does not change a big combo decision compared with an unlimited search", () => {
    const state = buildState({ cards: CARDS, p1: COMBO_HAND });
    const limited = chooseAction(getView(state, 'p1'), STEADY, seedRng(3));
    const unlimited = chooseAction(getView(state, 'p1'), { ...STEADY, maxNodes: Number.MAX_SAFE_INTEGER }, seedRng(3));
    expect(limited.nodes).toBeLessThanOrEqual(STEADY.samples * (STEADY.maxNodes + limited.options.length));
    expect(limited.action).toEqual(unlimited.action);
  });
});
