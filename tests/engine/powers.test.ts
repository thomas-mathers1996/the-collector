import { describe, expect, it } from 'vitest';
import type { CardDefinition, CardType, EffectOp, PowerPassive, PowerTrigger } from '../../src/engine';
import { buildState, endTurn, eventTypes, play, TEST_CARDS, type StateSpec } from './helpers';

function power(id: string, extra: { triggers?: PowerTrigger[]; passives?: PowerPassive[] }): CardDefinition {
  return { id, name: id, cost: 0, type: 'power', group: 'neutral', rarity: 'rare', artKey: id, text: id, effects: [], ...extra };
}

function plain(id: string, type: CardType, effects: EffectOp[]): CardDefinition {
  return { id, name: id, cost: 0, type, group: 'neutral', rarity: 'common', artKey: id, text: id, effects };
}

/** Like Spore Engine: 1 poison after each Attack you play. */
const SPORES = power('spores', { triggers: [{ when: 'card_played', cardType: 'attack', effects: [{ op: 'poison', amount: 1 }] }] });
/** Like Resonance: 3 damage after every third card you play each turn. */
const ECHO = power('echo', { triggers: [{ when: 'card_played', everyNth: 3, effects: [{ op: 'damage', amount: 3 }] }] });
/** Like Iron Memory: keep half your shield, rounded down. */
const MEMORY = power('memory', { passives: [{ kind: 'keep_shield', fraction: 0.5 }] });
const CARDS: CardDefinition[] = [
  ...TEST_CARDS,
  SPORES,
  ECHO,
  MEMORY,
  plain('tap', 'attack', [{ op: 'damage', amount: 1 }]),
  plain('calm', 'skill', [{ op: 'shield', amount: 1 }]),
];

const build = (spec: StateSpec) => buildState({ ...spec, cards: CARDS });

describe('powers: card_played triggers', () => {
  it('a played power goes to the powers zone and does not react to its own play', () => {
    // Echo enters as the third card this turn: it must not fire for itself.
    const { state, events } = play(build({ p1: { hand: ['echo'], cardsPlayedThisTurn: 2 } }), 'echo');
    expect(state.players.p1.powers.map((c) => c.cardId)).toEqual(['echo']);
    expect(state.players.p1.discardPile).toEqual([]);
    expect(eventTypes(events)).toEqual(['card_played']);
  });

  it('fires after the played card has resolved, filtered by card type', () => {
    const state = build({ p1: { hand: ['tap', 'calm'], powers: ['spores'] } });
    const attack = play(state, 'tap');
    expect(eventTypes(attack.events)).toEqual(['card_played', 'damage_dealt', 'power_triggered', 'poison_applied']);
    expect(attack.events[2]).toEqual({ type: 'power_triggered', player: 'p1', card: state.players.p1.powers[0] });
    expect(attack.state.players.p2.poison).toBe(1);

    const skill = play(attack.state, 'calm');
    expect(eventTypes(skill.events)).not.toContain('power_triggered');
    expect(skill.state.players.p2.poison).toBe(1);
  });

  it('everyNth fires on the third and sixth card of the turn, counting cards played before the power', () => {
    let state = build({ p1: { hand: ['calm', 'echo', 'calm', 'calm', 'calm', 'calm', 'calm'] } });
    const health: number[] = [];
    for (const id of ['calm', 'echo', 'calm', 'calm', 'calm', 'calm']) {
      state = play(state, id).state;
      health.push(state.players.p2.health);
    }
    // Card 3 (calm) fires: echo was played second, so it is in play by then. Card 6 fires again.
    expect(health).toEqual([40, 40, 37, 37, 37, 34]);
  });

  it('each copy triggers separately, in the order the powers entered play', () => {
    const { state, events } = play(build({ p1: { hand: ['tap'], powers: ['spores', 'spores'] } }), 'tap');
    expect(state.players.p2.poison).toBe(2);
    const triggered = events.filter((e) => e.type === 'power_triggered').map((e) => e.card.instanceId);
    expect(triggered).toEqual([2, 3]);
  });

  it("only reacts to its owner's plays", () => {
    const { state, events } = play(build({ p1: { hand: ['tap'] }, p2: { powers: ['spores'] } }), 'tap');
    expect(eventTypes(events)).not.toContain('power_triggered');
    expect(state.players.p1.poison).toBe(0);
  });

  it('does not fire once the played card has won the match', () => {
    const { state, events } = play(build({ p1: { hand: ['tap'], powers: ['spores'] }, p2: { health: 1 } }), 'tap');
    expect(state.result).toEqual({ kind: 'victory', winner: 'p1', loser: 'p2' });
    expect(eventTypes(events)).not.toContain('power_triggered');
    expect(events.at(-1)?.type).toBe('battle_ended');
  });

  it('trigger damage can win the match', () => {
    const { state, events } = play(build({ p1: { hand: ['calm'], powers: ['echo'], cardsPlayedThisTurn: 2 }, p2: { health: 3 } }), 'calm');
    expect(state.result).toEqual({ kind: 'victory', winner: 'p1', loser: 'p2' });
    expect(eventTypes(events).slice(-3)).toEqual(['power_triggered', 'damage_dealt', 'battle_ended']);
  });

  it('trigger effects do not count as playing a card', () => {
    const { state } = play(build({ p1: { hand: ['tap'], powers: ['spores'] } }), 'tap');
    expect(state.players.p1.cardsPlayedThisTurn).toBe(1);
  });
});

describe('powers: keep_shield passive (Iron Memory)', () => {
  /** p2 ends their turn, so p1's turn starts and p1's shield expires. */
  const startP1Turn = (shield: number, powers: string[]) =>
    endTurn(build({ turn: 2, active: 'p2', p1: { shield, powers, drawPile: ['calm'] } }));

  it('keeps half the shield, rounded down, and reports what was lost', () => {
    const { state, events } = startP1Turn(13, ['memory']);
    expect(state.players.p1.shield).toBe(6);
    expect(events).toContainEqual({ type: 'shield_expired', player: 'p1', amount: 7, shield: 6 });
    const types = eventTypes(events);
    expect(types.indexOf('power_triggered')).toBeLessThan(types.indexOf('shield_expired'));
  });

  it('copies do not stack', () => {
    const { state, events } = startP1Turn(13, ['memory', 'memory']);
    expect(state.players.p1.shield).toBe(6);
    expect(eventTypes(events).filter((t) => t === 'power_triggered')).toHaveLength(1);
  });

  it('does not announce itself when there is nothing to keep', () => {
    const { state, events } = startP1Turn(1, ['memory']);
    expect(state.players.p1.shield).toBe(0);
    expect(eventTypes(events)).not.toContain('power_triggered');
    expect(events).toContainEqual({ type: 'shield_expired', player: 'p1', amount: 1, shield: 0 });
  });

  it('does nothing with no shield', () => {
    const { events } = startP1Turn(0, ['memory']);
    expect(eventTypes(events)).not.toContain('power_triggered');
    expect(eventTypes(events)).not.toContain('shield_expired');
  });

  it("only keeps its owner's shield", () => {
    const { state } = endTurn(build({ turn: 2, active: 'p2', p1: { shield: 10, drawPile: ['calm'] }, p2: { powers: ['memory'] } }));
    expect(state.players.p1.shield).toBe(0);
  });
});
