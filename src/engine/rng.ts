/**
 * A small seeded random number generator (mulberry32). Its whole state is one
 * unsigned 32-bit integer, so it can live inside the JSON battle state.
 *
 * Every function is pure: it takes a state and returns the result together
 * with the next state. The AI uses the same functions with its own state.
 */
export type RngState = number;

const TWO_POW_32 = 4294967296;

export function seedRng(seed: number): RngState {
  return seed >>> 0;
}

/** Returns a uniformly distributed unsigned 32-bit integer. */
export function nextUint32(state: RngState): [value: number, next: RngState] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(next ^ (next >>> 15), next | 1);
  t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
  return [(t ^ (t >>> 14)) >>> 0, next];
}

/** Returns an integer in [0, maxExclusive). */
export function nextInt(state: RngState, maxExclusive: number): [value: number, next: RngState] {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new RangeError(`nextInt needs a positive integer bound, got ${maxExclusive}`);
  }
  const [value, next] = nextUint32(state);
  return [Math.floor((value / TWO_POW_32) * maxExclusive), next];
}

/** Returns a number in [0, 1). */
export function nextFloat(state: RngState): [value: number, next: RngState] {
  const [value, next] = nextUint32(state);
  return [value / TWO_POW_32, next];
}

/** Returns a shuffled copy (Fisher–Yates). The input array is not changed. */
export function shuffle<T>(items: readonly T[], state: RngState): [shuffled: T[], next: RngState] {
  const result = [...items];
  let rng = state;
  for (let i = result.length - 1; i > 0; i--) {
    const [j, next] = nextInt(rng, i + 1);
    rng = next;
    const a = result[i] as T;
    result[i] = result[j] as T;
    result[j] = a;
  }
  return [result, rng];
}
