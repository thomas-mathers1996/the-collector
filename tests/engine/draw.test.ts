import { describe, expect, it } from 'vitest';
import { cardIds, endTurn, eventTypes, play, buildState } from './helpers';

describe('drawing', () => {
  it('draws from the top of the draw pile', () => {
    const state = buildState({ p1: { hand: ['study'], drawPile: ['zap', 'mend', 'guard'] } });
    const { state: next } = play(state, 'study');
    expect(cardIds(next.players.p1.hand)).toEqual(['zap', 'mend']);
    expect(cardIds(next.players.p1.drawPile)).toEqual(['guard']);
  });

  it('reshuffles the discard pile into the draw pile when it runs out mid-draw', () => {
    const state = buildState({
      turn: 2,
      active: 'p2',
      p1: { drawPile: ['zap', 'zap'], discardPile: ['strike', 'guard', 'mend', 'toxin'] },
    });
    const { state: next, events } = endTurn(state);
    const p1 = next.players.p1;

    expect(p1.hand).toHaveLength(5);
    expect(cardIds(p1.hand).slice(0, 2)).toEqual(['zap', 'zap']);
    expect(p1.drawPile).toHaveLength(1);
    expect(p1.discardPile).toHaveLength(0);
    expect(cardIds([...p1.hand, ...p1.drawPile]).sort()).toEqual(['guard', 'mend', 'strike', 'toxin', 'zap', 'zap']);
    expect(eventTypes(events).filter((t) => t === 'card_drawn' || t === 'deck_reshuffled')).toEqual([
      'card_drawn',
      'card_drawn',
      'deck_reshuffled',
      'card_drawn',
      'card_drawn',
      'card_drawn',
    ]);
    expect(events).toContainEqual({ type: 'deck_reshuffled', player: 'p1', count: 4 });
  });

  it('the reshuffle uses the battle RNG, so it is repeatable and advances the RNG', () => {
    const state = buildState({ active: 'p2', seed: 99, p1: { discardPile: ['strike', 'guard', 'mend', 'toxin', 'zap', 'study'] } });
    const a = endTurn(state).state;
    const b = endTurn(state).state;
    expect(a).toEqual(b);
    expect(a.rng).not.toBe(state.rng);
  });

  it('draws as many as are available when both piles run out', () => {
    const state = buildState({ active: 'p2', p1: { drawPile: ['zap'], discardPile: ['mend'] } });
    const { state: next } = endTurn(state);
    expect(cardIds(next.players.p1.hand).sort()).toEqual(['mend', 'zap']);
    expect(next.players.p1.drawPile).toHaveLength(0);
  });

  it('draws nothing, without error, when both piles are empty', () => {
    const state = buildState({ active: 'p2' });
    const { state: next, events } = endTurn(state);
    expect(next.players.p1.hand).toHaveLength(0);
    expect(eventTypes(events)).not.toContain('card_drawn');
  });

  it('can draw back the card being played, which is already in the discard pile', () => {
    const state = buildState({ p1: { hand: ['study'] } });
    const { state: next, events } = play(state, 'study');
    // Study itself went to the discard pile before resolving, so it is reshuffled and drawn back (GDD §4).
    expect(cardIds(next.players.p1.hand)).toEqual(['study']);
    expect(eventTypes(events)).toEqual(['card_played', 'deck_reshuffled', 'card_drawn']);
  });
});
