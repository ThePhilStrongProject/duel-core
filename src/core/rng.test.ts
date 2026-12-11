import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createRng, cyrb128, sfc32 } from './rng.ts';

// Vectors from an independent Python port of the reference algorithms.
const VECTORS: [string, [number, number, number, number], number[]][] = [
  ['', [41608494, 3485963809, 1435736333, 1262568316], [495173323, 487725788, 2249504753, 4020827468, 757662001]],
  ['a', [1589175524, 148824423, 2405369273, 1476957317], [3214957264, 1798985246, 2411669711, 3507361324, 612495605]],
  [
    'campaign',
    [1808964037, 1318025146, 36526570, 670885977],
    [3797875160, 2319270293, 1479018788, 2487173310, 3170657315],
  ],
  [
    '1|t0|l1|campaign',
    [1473882610, 3706753646, 1595148525, 4084244010],
    [674945674, 667146407, 3224161804, 2066221772, 4131272842],
  ],
];

describe('cyrb128', () => {
  it.each(VECTORS)('hashes %j', (seed, hash) => {
    expect(cyrb128(seed)).toEqual(hash);
  });
});

describe('sfc32', () => {
  it.each(VECTORS)('seeded from cyrb128(%j) gives the reference sequence', (_seed, hash, outputs) => {
    const next = sfc32(...hash);
    expect(outputs.map(() => next())).toEqual(outputs);
  });
});

describe('createRng', () => {
  it('nextU32 continues the sfc32 sequence for the seed string', () => {
    const [seed, , outputs] = VECTORS[2] as (typeof VECTORS)[number];
    const rng = createRng(seed);
    expect(outputs.map(() => rng.nextU32())).toEqual(outputs);
  });

  it('is deterministic per seed and differs between seeds', () => {
    const a = createRng('x');
    const b = createRng('x');
    const c = createRng('y');
    const sa = Array.from({ length: 20 }, () => a.nextU32());
    expect(Array.from({ length: 20 }, () => b.nextU32())).toEqual(sa);
    expect(Array.from({ length: 20 }, () => c.nextU32())).not.toEqual(sa);
  });

  it('nextU32 returns unsigned 32-bit integers', () => {
    fc.assert(
      fc.property(fc.string(), (seed) => {
        const rng = createRng(seed);
        for (let i = 0; i < 50; i++) {
          const v = rng.nextU32();
          expect(Number.isInteger(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(0xffffffff);
        }
      }),
    );
  });

  describe('int', () => {
    it('stays within inclusive bounds', () => {
      fc.assert(
        fc.property(
          fc.string(),
          fc.integer({ min: -100000, max: 100000 }),
          fc.integer({ min: 0, max: 100000 }),
          (seed, lo, span) => {
            const rng = createRng(seed);
            for (let i = 0; i < 20; i++) {
              const v = rng.int(lo, lo + span);
              expect(Number.isInteger(v)).toBe(true);
              expect(v).toBeGreaterThanOrEqual(lo);
              expect(v).toBeLessThanOrEqual(lo + span);
            }
          },
        ),
      );
    });

    it('returns lo when lo = hi without consuming bias', () => {
      expect(createRng('s').int(7, 7)).toBe(7);
    });

    it('handles the full 32-bit span', () => {
      const v = createRng('s').int(0, 0xffffffff);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(0xffffffff);
    });

    it('rejects bad bounds', () => {
      const rng = createRng('s');
      expect(() => rng.int(2, 1)).toThrow(RangeError);
      expect(() => rng.int(0, 1.5)).toThrow(RangeError);
      expect(() => rng.int(0, 2 ** 32)).toThrow(RangeError);
    });

    it('is roughly uniform (every value of 0..9 within 15% of its share)', () => {
      const rng = createRng('uniform');
      const counts = new Array<number>(10).fill(0);
      const n = 100_000;
      for (let i = 0; i < n; i++) counts[rng.int(0, 9)]! += 1;
      for (const c of counts) {
        expect(c).toBeGreaterThan(8500);
        expect(c).toBeLessThan(11500);
      }
    });

    it('uses rejection sampling: a span that does not divide 2^32 is still unbiased', () => {
      // 3 * 2^30 values: plain modulo would make 0 twice as likely as 2.
      const rng = createRng('bias');
      const span = 3 * 2 ** 30;
      let low = 0;
      const n = 30_000;
      for (let i = 0; i < n; i++) if (rng.int(0, span - 1) < 2 ** 30) low++;
      expect(low / n).toBeGreaterThan(0.3);
      expect(low / n).toBeLessThan(0.37);
    });
  });

  it('pick returns an element and rejects an empty array', () => {
    const rng = createRng('p');
    const arr = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 20; i++) expect(arr).toContain(rng.pick(arr));
    expect(() => rng.pick([])).toThrow(RangeError);
  });

  it('shuffle returns a permutation and leaves the input alone', () => {
    fc.assert(
      fc.property(fc.string(), fc.array(fc.integer(), { maxLength: 20 }), (seed, arr) => {
        const copy = [...arr];
        const out = createRng(seed).shuffle(arr);
        expect(arr).toEqual(copy);
        expect([...out].sort((a, b) => a - b)).toEqual([...arr].sort((a, b) => a - b));
      }),
    );
  });
});
