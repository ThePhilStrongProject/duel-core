import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { WORD_MAX, WORD_MIN, isWord, wrap } from './word.ts';

describe('wrap', () => {
  it.each([
    [0, 0],
    [32767, 32767],
    [-32768, -32768],
    [32768, -32768],
    [-32769, 32767],
    [65536, 0],
    [65535, -1],
    [-65536, 0],
    [32767 + 32767, -2],
    [-32768 + -32768, 0],
  ])('wrap(%i) = %i', (v, expected) => {
    expect(wrap(v)).toBe(expected);
  });

  it('never returns -0', () => {
    expect(Object.is(wrap(-65536), -0)).toBe(false);
    expect(Object.is(wrap(0), -0)).toBe(false);
  });

  it('lands in range and is congruent mod 65536', () => {
    fc.assert(
      fc.property(fc.integer({ min: -1_000_000, max: 1_000_000 }), (v) => {
        const w = wrap(v);
        expect(w).toBeGreaterThanOrEqual(WORD_MIN);
        expect(w).toBeLessThanOrEqual(WORD_MAX);
        expect((((v - w) % 65536) + 65536) % 65536).toBe(0);
      }),
    );
  });

  it('is the identity on words', () => {
    fc.assert(fc.property(fc.integer({ min: WORD_MIN, max: WORD_MAX }), (v) => wrap(v) === v));
  });
});

describe('isWord', () => {
  it.each([
    [0, true],
    [-32768, true],
    [32767, true],
    [32768, false],
    [-32769, false],
    [1.5, false],
    [Number.NaN, false],
  ])('isWord(%d) = %s', (v, expected) => {
    expect(isWord(v)).toBe(expected);
  });
});
