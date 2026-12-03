import { describe, expect, it } from 'vitest';
import { assertNever } from '../../src/engine/assertNever';

type Shape = { kind: 'circle' } | { kind: 'square' };

function sides(shape: Shape): number {
  switch (shape.kind) {
    case 'circle':
      return 0;
    case 'square':
      return 4;
    default:
      return assertNever(shape, 'shape');
  }
}

describe('assertNever', () => {
  it('is never reached when every case is handled', () => {
    expect(sides({ kind: 'square' })).toBe(4);
  });

  it('throws with the unhandled value if reached at runtime', () => {
    const rogue = { kind: 'triangle' } as unknown as Shape;
    expect(() => sides(rogue)).toThrow('Unhandled shape: {"kind":"triangle"}');
  });
});
