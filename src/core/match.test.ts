import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  MODES,
  type Mode,
  compareResults,
  levelMode,
  levelPoints,
  levelSequence,
  matchScore,
  modeSeedString,
} from './match.ts';
import type { Metrics } from './score.ts';
import { GENERATOR_VERSION } from './generator/version.ts';

function m(totalCycles: number, size: number, cost: number): Metrics {
  // `cycles` (the float mean) is deliberately nonsense: comparisons must ignore it.
  return { cycles: -1, totalCycles, testCount: 4, size, cost };
}

describe('levelMode', () => {
  it('is deterministic for the same seed, tier and level', () => {
    for (const level of levelSequence(0)) {
      expect(levelMode('match-abc', 0, level)).toBe(levelMode('match-abc', 0, level));
    }
  });

  it('only returns the three modes', () => {
    fc.assert(
      fc.property(fc.string(), fc.integer({ min: 1, max: 9 }), (seed, level) => {
        expect(MODES).toContain(levelMode(seed, 0, level));
      }),
    );
  });

  it('seeds from the generator version, tier, level and match seed', () => {
    const s = modeSeedString('xyz', 0, 3);
    expect(s).toContain(`${GENERATOR_VERSION}`);
    expect(s).toContain('t0');
    expect(s).toContain('l3');
    expect(s).toContain('xyz');
    // Distinct from the puzzle seed string, so the mode draw is independent of the puzzle.
    expect(s).not.toBe(`${GENERATOR_VERSION}|t0|l3|xyz`);
  });

  it('varies with the level and the seed', () => {
    const seen = new Set<Mode>();
    for (let i = 0; i < 50; i++) for (const level of levelSequence(0)) seen.add(levelMode(`s${i}`, 0, level));
    expect(seen.size).toBe(3);
  });

  it('gives each mode at least 20% of the time across many seeds', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1 }), { minLength: 600, maxLength: 600 }),
        fc.integer({ min: 1, max: 9 }),
        (seeds, level) => {
          const counts: Record<Mode, number> = { race: 0, golf: 0, budget: 0 };
          // Index-suffix the seeds so duplicates from the generator do not skew the sample.
          seeds.forEach((s, i) => counts[levelMode(`${s}#${i}`, 0, level)]++);
          for (const mode of MODES) expect(counts[mode] * 5).toBeGreaterThanOrEqual(seeds.length);
        },
      ),
      { numRuns: 20 },
    );
  });
});

describe('compareResults', () => {
  it('race compares total cycles first', () => {
    expect(compareResults('race', m(10, 9, 9), m(11, 1, 1))).toBe('a');
    expect(compareResults('race', m(12, 1, 1), m(11, 9, 9))).toBe('b');
  });

  it('race tie on cycles goes to size, then cost', () => {
    expect(compareResults('race', m(10, 4, 9), m(10, 5, 1))).toBe('a');
    expect(compareResults('race', m(10, 6, 1), m(10, 5, 9))).toBe('b');
    expect(compareResults('race', m(10, 5, 7), m(10, 5, 8))).toBe('a');
    expect(compareResults('race', m(10, 5, 9), m(10, 5, 8))).toBe('b');
  });

  it('golf compares size first', () => {
    expect(compareResults('golf', m(99, 4, 99), m(1, 5, 1))).toBe('a');
    expect(compareResults('golf', m(1, 6, 1), m(99, 5, 99))).toBe('b');
  });

  it('golf tie on size goes to cycles, then cost', () => {
    expect(compareResults('golf', m(10, 5, 9), m(11, 5, 1))).toBe('a');
    expect(compareResults('golf', m(12, 5, 1), m(11, 5, 9))).toBe('b');
    expect(compareResults('golf', m(10, 5, 7), m(10, 5, 8))).toBe('a');
    expect(compareResults('golf', m(10, 5, 9), m(10, 5, 8))).toBe('b');
  });

  it('budget compares cost first', () => {
    expect(compareResults('budget', m(99, 99, 4), m(1, 1, 5))).toBe('a');
    expect(compareResults('budget', m(1, 1, 6), m(99, 99, 5))).toBe('b');
  });

  it('budget tie on cost goes to cycles, then size', () => {
    expect(compareResults('budget', m(10, 9, 5), m(11, 1, 5))).toBe('a');
    expect(compareResults('budget', m(12, 1, 5), m(11, 9, 5))).toBe('b');
    expect(compareResults('budget', m(10, 4, 5), m(10, 5, 5))).toBe('a');
    expect(compareResults('budget', m(10, 6, 5), m(10, 5, 5))).toBe('b');
  });

  it('an exact tie on every metric is a draw in every mode', () => {
    for (const mode of MODES) expect(compareResults(mode, m(10, 5, 7), m(10, 5, 7))).toBe('draw');
  });

  it('ignores the float mean', () => {
    const a = { ...m(10, 5, 7), cycles: 1 };
    const b = { ...m(10, 5, 7), cycles: 2 };
    expect(compareResults('race', a, b)).toBe('draw');
  });

  it('is antisymmetric', () => {
    const metric = fc.record({
      totalCycles: fc.integer({ min: 0, max: 50 }),
      size: fc.integer({ min: 0, max: 5 }),
      cost: fc.integer({ min: 0, max: 5 }),
    });
    fc.assert(
      fc.property(fc.constantFrom(...MODES), metric, metric, (mode, x, y) => {
        const a = m(x.totalCycles, x.size, x.cost);
        const b = m(y.totalCycles, y.size, y.cost);
        const flipped = { a: 'b', b: 'a', draw: 'draw' } as const;
        expect(compareResults(mode, b, a)).toBe(flipped[compareResults(mode, a, b)]);
      }),
    );
  });
});

describe('levelSequence and levelPoints', () => {
  it('tier 0 plays levels 1 to 9 in order', () => {
    expect(levelSequence(0)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('rejects tiers that do not exist yet', () => {
    expect(() => levelSequence(1)).toThrow(RangeError);
    expect(() => levelPoints(1, 1)).toThrow(RangeError);
  });

  it('rejects levels outside the tier', () => {
    expect(() => levelPoints(0, 0)).toThrow(RangeError);
    expect(() => levelPoints(0, 10)).toThrow(RangeError);
  });

  it('the certification level is worth 2 points, the rest 1', () => {
    expect(levelPoints(0, 9)).toBe(2);
    for (let level = 1; level <= 8; level++) expect(levelPoints(0, level)).toBe(1);
  });
});

describe('matchScore', () => {
  it('scores nothing for no results', () => {
    expect(matchScore([])).toEqual({ aHalfPoints: 0, bHalfPoints: 0 });
  });

  it('a win takes the level points', () => {
    expect(matchScore([{ tier: 0, level: 1, outcome: 'a' }])).toEqual({ aHalfPoints: 2, bHalfPoints: 0 });
    expect(matchScore([{ tier: 0, level: 9, outcome: 'b' }])).toEqual({ aHalfPoints: 0, bHalfPoints: 4 });
  });

  it('a draw splits the level points', () => {
    expect(matchScore([{ tier: 0, level: 1, outcome: 'draw' }])).toEqual({ aHalfPoints: 1, bHalfPoints: 1 });
    expect(matchScore([{ tier: 0, level: 9, outcome: 'draw' }])).toEqual({ aHalfPoints: 2, bHalfPoints: 2 });
  });

  it('sums a full campaign', () => {
    const outcomes = ['a', 'b', 'draw', 'a', 'a', 'b', 'draw', 'a', 'b'] as const;
    const results = outcomes.map((outcome, i) => ({ tier: 0, level: i + 1, outcome }));
    // a: 4 wins (1 point each) + 2 draws (half each) = 5 points; b: 2 + 1 (draws) + 2 (certification) = 5.
    expect(matchScore(results)).toEqual({ aHalfPoints: 10, bHalfPoints: 10 });
  });

  it('always awards the whole of every level', () => {
    const outcome = fc.constantFrom('a' as const, 'b' as const, 'draw' as const);
    fc.assert(
      fc.property(fc.array(outcome, { minLength: 9, maxLength: 9 }), (outs) => {
        const { aHalfPoints, bHalfPoints } = matchScore(outs.map((o, i) => ({ tier: 0, level: i + 1, outcome: o })));
        expect(Number.isInteger(aHalfPoints) && Number.isInteger(bHalfPoints)).toBe(true);
        expect(aHalfPoints + bHalfPoints).toBe(2 * 10);
      }),
    );
  });
});
