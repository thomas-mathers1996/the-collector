import { describe, expect, it } from 'vitest';
import { nextInt, nextUint32, seedRng, shuffle, type RngState } from '../../src/engine';

function sequence(seed: number, length: number): number[] {
  const values: number[] = [];
  let state: RngState = seedRng(seed);
  for (let i = 0; i < length; i++) {
    const [value, next] = nextUint32(state);
    values.push(value);
    state = next;
  }
  return values;
}

describe('rng', () => {
  it('produces the same sequence from the same seed', () => {
    expect(sequence(42, 20)).toEqual(sequence(42, 20));
  });

  it('produces different sequences from different seeds', () => {
    expect(sequence(1, 5)).not.toEqual(sequence(2, 5));
  });

  it('normalises seeds to unsigned 32-bit integers', () => {
    expect(seedRng(-1)).toBe(4294967295);
    expect(seedRng(2 ** 32 + 5)).toBe(5);
  });

  it('nextInt stays in range and covers every value', () => {
    const counts = [0, 0, 0, 0, 0, 0];
    let state = seedRng(7);
    for (let i = 0; i < 6000; i++) {
      const [value, next] = nextInt(state, 6);
      counts[value] = (counts[value] ?? 0) + 1;
      state = next;
    }
    expect(counts.reduce((a, b) => a + b, 0)).toBe(6000);
    for (const count of counts) expect(count).toBeGreaterThan(850);
  });

  it('nextInt rejects a bound that is not a positive integer', () => {
    expect(() => nextInt(1, 0)).toThrow(RangeError);
    expect(() => nextInt(1, 2.5)).toThrow(RangeError);
  });

  it('shuffle returns a deterministic permutation and leaves its input alone', () => {
    const input = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const [a, stateA] = shuffle(input, seedRng(3));
    const [b, stateB] = shuffle(input, seedRng(3));
    expect(a).toEqual(b);
    expect(stateA).toBe(stateB);
    expect([...a].sort((x, y) => x - y)).toEqual([...input]);
    expect(a).not.toEqual([...input]);
  });
});
