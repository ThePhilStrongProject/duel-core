import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { disassemble } from '../assembler.ts';
import { programCost } from '../isa.ts';
import { CYCLE_CAP } from '../machine.ts';
import { runTests } from '../score.ts';
import { LEVELS } from './levels.ts';
import { composeMaps, inputBound } from './maps.ts';
import { buildReference, generatePuzzle, seedString, specFor, titleFor } from './puzzle.ts';
import type { Puzzle, Recipe, StructureKind } from './types.ts';
import { GENERATOR_VERSION } from './version.ts';

const LEVEL_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const RUNS_PER_LEVEL = 500;

// --- An independent model of each structure, written straight from the spec.

function applyMaps(recipe: Recipe, x: number): number {
  const { f, c } = composeMaps(recipe.maps);
  return f * x + c;
}

/** Split input into items; throws if the input is malformed for the structure. */
function itemsOf(structure: StructureKind, input: number[]): number[][] {
  switch (structure) {
    case 'PAIRS_SUM':
    case 'PAIRS_DIFF': {
      if (input.length % 2 !== 0) throw new Error('odd-length pair input');
      const out: number[][] = [];
      for (let i = 0; i < input.length; i += 2) out.push(input.slice(i, i + 2));
      return out;
    }
    case 'GROUP_SUM':
    case 'GROUP_COUNT': {
      if (input.length > 0 && input[input.length - 1] !== 0) throw new Error('group input must end with 0');
      const out: number[][] = [];
      let cur: number[] = [];
      for (const v of input) {
        if (v === 0) {
          out.push(cur);
          cur = [];
        } else cur.push(v);
      }
      return out;
    }
    default:
      return input.map((v) => [v]);
  }
}

function model(recipe: Recipe, input: number[]): number[] {
  const items = itemsOf(recipe.structure, input);
  const m = (x: number) => applyMaps(recipe, x);
  switch (recipe.structure) {
    case 'EACH':
      return items.map(([x]) => m(x as number));
    case 'PAIRS_SUM':
      return items.map(([a, b]) => m((a as number) + (b as number)));
    case 'PAIRS_DIFF':
      return items.map(([a, b]) => m((a as number) - (b as number)));
    case 'SKIP_ZEROS':
      return items.filter(([x]) => x !== 0).map(([x]) => m(x as number));
    case 'RUNNING_TOTAL': {
      let total = 0;
      return items.map(([x]) => (total += x as number));
    }
    case 'COUNTDOWN':
      return items.flatMap(([n]) => Array.from({ length: n as number }, (_, i) => (n as number) - i));
    case 'GROUP_SUM':
      return items.map((g) => m(g.reduce((a, b) => a + b, 0)));
    case 'GROUP_COUNT':
      return items.map((g) => m(g.length));
    case 'TRIANGLE':
      return items.map(([n]) => ((n as number) * ((n as number) + 1)) / 2);
  }
}

/** Allowed range for every input value (group terminators aside). */
function valueRange(recipe: Recipe): { min: number; max: number } {
  const b = inputBound(recipe.maps);
  switch (recipe.structure) {
    case 'EACH':
    case 'SKIP_ZEROS':
      return { min: -b, max: b };
    case 'PAIRS_SUM':
    case 'PAIRS_DIFF':
      return { min: -Math.floor(b / 2), max: Math.floor(b / 2) };
    case 'RUNNING_TOTAL':
      return { min: -30, max: 30 };
    case 'COUNTDOWN':
      return { min: 0, max: 9 };
    case 'TRIANGLE':
      return { min: 0, max: 40 };
    case 'GROUP_SUM':
      return { min: -Math.floor(b / 5), max: Math.floor(b / 5) };
    case 'GROUP_COUNT':
      return { min: -99, max: 99 };
  }
}

const isGroup = (s: StructureKind) => s === 'GROUP_SUM' || s === 'GROUP_COUNT';

/** Assert every property GENERATOR.md requires of one puzzle. */
function checkPuzzle(p: Puzzle, level: number): void {
  const def = LEVELS[level - 1]!;
  const { structure, maps } = p.recipe;
  const all = [p.example, ...p.hidden];

  // Shape.
  expect(p.generatorVersion).toBe(GENERATOR_VERSION);
  expect(p.tier).toBe(0);
  expect(p.level).toBe(level);
  expect(p.hidden).toHaveLength(20);
  expect(p.ticket).toMatch(/^\d{4}$/);

  // Level rules.
  expect(def.structures).toContain(structure);
  expect(def.mapCounts).toContain(maps.length);
  for (const m of maps) expect(def.mapPool).toContain(m.kind);
  expect(new Set(maps.map((m) => m.kind)).size).toBe(maps.length);
  if (maps.length > 0) expect(composeMaps(maps)).not.toEqual({ f: 1, c: 0 });
  for (const m of maps) {
    if (m.kind === 'add' || m.kind === 'subtract') {
      expect(m.k).toBeGreaterThanOrEqual(1);
      expect(m.k).toBeLessThanOrEqual(20);
    } else expect(m).not.toHaveProperty('k');
  }
  expect(inputBound(maps)).toBeGreaterThanOrEqual(5);
  if (structure === 'GROUP_COUNT') {
    const { f, c } = composeMaps(maps);
    expect(Math.abs(5 * f + c)).toBeLessThanOrEqual(999);
    expect(Math.abs(c)).toBeLessThanOrEqual(999);
  }

  // Recipe matches how the reference and spec were built (hint readiness).
  expect(p.reference).toEqual(buildReference(p.recipe));
  expect(p.spec).toBe(specFor(p.recipe));
  expect(p.title).toBe(titleFor(p.recipe));

  // Reference passes all 21 tests, none reaching the cap; the independent model agrees.
  const result = runTests(p.reference, all);
  expect(result.pass).toBe(true);
  if (result.pass) for (const c of result.cycles) expect(c).toBeLessThan(CYCLE_CAP);
  const disagree = all.filter((t) => JSON.stringify(t.expected) !== JSON.stringify(model(p.recipe, t.input)));
  expect(disagree, 'tests where the model disagrees with the reference').toEqual([]);

  // Values within ±999, and inputs within the structure's range.
  // (Plain checks gathered into one assertion each: per-value expects are slow.)
  const range = valueRange(p.recipe);
  const tooBig = all.flatMap((t) => [...t.input, ...t.expected]).filter((v) => Math.abs(v) > 999);
  expect(tooBig, 'values beyond ±999').toEqual([]);
  const allItems = all.flatMap((t) => itemsOf(structure, t.input));
  const outOfRange = allItems.flat().filter((v) => v < range.min || v > range.max || (isGroup(structure) && v === 0));
  expect(outOfRange, `input values outside ${range.min}..${range.max}`).toEqual([]);
  if (isGroup(structure)) expect(allItems.filter((g) => g.length > 5), 'groups over 5 values').toEqual([]);
  if (structure === 'RUNNING_TOTAL') {
    expect(all.filter((t) => t.input.length > 30), 'running total over 30 items').toEqual([]);
  }

  // Example.
  const ex = itemsOf(structure, p.example.input);
  if (isGroup(structure)) {
    expect(ex).toHaveLength(3);
    expect(ex.some((g) => g.length >= 2)).toBe(true);
  } else {
    expect(ex.length).toBeGreaterThanOrEqual(5);
    expect(ex.length).toBeLessThanOrEqual(8);
    for (let i = 1; i < ex.length; i++) expect(ex[i]).not.toEqual(ex[i - 1]);
    const vals = ex.flat();
    if (structure === 'SKIP_ZEROS') {
      expect(vals.filter((v) => v === 0).length).toBeGreaterThanOrEqual(2);
      expect(vals.filter((v) => v !== 0).length).toBeGreaterThanOrEqual(3);
    } else if (structure === 'COUNTDOWN') {
      expect(vals.filter((v) => v === 0)).toHaveLength(1);
      expect(Math.max(...vals)).toBeLessThanOrEqual(5);
    } else if (structure === 'TRIANGLE') {
      expect(vals.filter((v) => v === 0)).toHaveLength(1);
      expect(Math.max(...vals)).toBeLessThanOrEqual(10);
    } else {
      expect(vals.some((v) => v < 0)).toBe(true);
      expect(vals.some((v) => v > 0)).toBe(true);
    }
  }

  // Hidden 1: empty input.
  expect(p.hidden[0]!.input).toEqual([]);

  // Hidden 2: exactly one item.
  expect(itemsOf(structure, p.hidden[1]!.input)).toHaveLength(1);

  // Hidden 3: the range's minimum and maximum, and 0 where the structure allows it.
  const h3 = itemsOf(structure, p.hidden[2]!.input);
  const h3vals = h3.flat();
  expect(h3vals).toContain(range.min);
  expect(h3vals).toContain(range.max);
  if (isGroup(structure)) expect(h3.some((g) => g.length === 0)).toBe(true);
  else expect(h3vals).toContain(0);

  // Hidden 4: the structure's edge case, 5 items.
  const h4 = itemsOf(structure, p.hidden[3]!.input);
  expect(h4).toHaveLength(5);
  if (isGroup(structure)) expect(h4.every((g) => g.length === 0)).toBe(true);
  else if (structure === 'SKIP_ZEROS' || structure === 'COUNTDOWN' || structure === 'TRIANGLE') {
    expect(h4.flat().every((v) => v === 0)).toBe(true);
  } else expect(h4.flat().every((v) => v < 0)).toBe(true);

  // Hidden 5 to 20: 5 to 30 random items.
  const counts = p.hidden.slice(4).map((t) => itemsOf(structure, t.input).length);
  expect(counts.filter((n) => n < 5 || n > 30), 'random tests outside 5..30 items').toEqual([]);

  // Par is the reference's own score.
  if (result.pass) {
    const total = result.cycles.reduce((a, b) => a + b, 0);
    expect(p.par).toEqual({
      cycles: total / 21,
      totalCycles: total,
      size: p.reference.instructions.length,
      cost: programCost(p.reference),
    });
  }
}

describe('seedString', () => {
  it('follows the documented format', () => {
    expect(seedString(0, 3, 'campaign')).toBe(`${GENERATOR_VERSION}|t0|l3|campaign`);
  });
});

describe('generatePuzzle', () => {
  it('defaults to tier 0 and the campaign seed', () => {
    const p = generatePuzzle({ level: 1 });
    expect(p.seed).toBe(seedString(0, 1, 'campaign'));
    expect(p).toEqual(generatePuzzle({ tier: 0, level: 1, campaignSeed: 'campaign' }));
  });

  it('is deterministic: the same seed gives deep-equal puzzles', () => {
    fc.assert(
      fc.property(fc.string(), fc.constantFrom(...LEVEL_NUMBERS), (seed, level) => {
        expect(generatePuzzle({ level, campaignSeed: seed })).toEqual(generatePuzzle({ level, campaignSeed: seed }));
      }),
      { numRuns: 200 },
    );
  });

  it('different seeds give different puzzles', () => {
    expect(generatePuzzle({ level: 2, campaignSeed: 'a' })).not.toEqual(
      generatePuzzle({ level: 2, campaignSeed: 'b' }),
    );
  });

  it('rejects tiers and levels that do not exist in Phase 1', () => {
    expect(() => generatePuzzle({ level: 0 })).toThrow(RangeError);
    expect(() => generatePuzzle({ level: 10 })).toThrow(RangeError);
    expect(() => generatePuzzle({ tier: 1, level: 1 })).toThrow(RangeError);
  });

  it('level 9 is the TRIANGLE certification', () => {
    const p = generatePuzzle({ level: 9 });
    expect(p.recipe).toEqual({ structure: 'TRIANGLE', maps: [] });
    expect(disassemble(p.reference)).toBe(
      'loop: IN A\n      MOV B, 0\nnext: JZ A, done\n      ADD B, A\n      SUB A, 1\n      JMP next\ndone: OUT B\n      JMP loop\n',
    );
    expect(p.spec).toBe('For each value n, output 1 + 2 + ... + n (0 for 0).');
  });

  it('builds the EACH template with maps in place', () => {
    const ref = buildReference({ structure: 'EACH', maps: [{ kind: 'double' }, { kind: 'add', k: 3 }] });
    expect(disassemble(ref)).toBe('loop: IN A\n      ADD A, A\n      ADD A, 3\n      OUT A\n      JMP loop\n');
  });

  it('builds the GROUP_SUM template with maps on B and scratch A', () => {
    const ref = buildReference({ structure: 'GROUP_SUM', maps: [{ kind: 'negate' }] });
    expect(disassemble(ref)).toBe(
      'loop: MOV B, 0\nnext: IN A\n      JZ A, done\n      ADD B, A\n      JMP next\ndone: MOV A, 0\n      SUB A, B\n      MOV B, A\n      OUT B\n      JMP loop\n',
    );
  });

  it('builds GROUP_COUNT with ADD B, 1', () => {
    const ref = buildReference({ structure: 'GROUP_COUNT', maps: [] });
    expect(ref.instructions[3]).toEqual({
      op: 'ADD',
      args: [
        { kind: 'reg', reg: 'B' },
        { kind: 'imm', value: 1 },
      ],
    });
  });

  it.each<[Recipe, string, string]>([
    [{ structure: 'EACH', maps: [{ kind: 'double' }] }, 'Output every value doubled.', 'DOUBLE EVERY VALUE'],
    [
      { structure: 'EACH', maps: [{ kind: 'double' }, { kind: 'add', k: 3 }] },
      'Output every value doubled, then plus 3.',
      'TRANSFORM EVERY VALUE',
    ],
    [{ structure: 'EACH', maps: [{ kind: 'add', k: 7 }] }, 'Output every value plus 7.', 'ADD 7 TO EVERY VALUE'],
    [
      { structure: 'EACH', maps: [{ kind: 'subtract', k: 2 }] },
      'Output every value minus 2.',
      'SUBTRACT 2 FROM EVERY VALUE',
    ],
    [{ structure: 'PAIRS_SUM', maps: [] }, 'Inputs arrive in pairs. Output the sum of each pair.', 'SUM EACH PAIR'],
    [
      { structure: 'PAIRS_DIFF', maps: [] },
      'Inputs arrive in pairs. Output the first value minus the second.',
      'SUBTRACT EACH PAIR',
    ],
    [
      { structure: 'SKIP_ZEROS', maps: [{ kind: 'negate' }] },
      'Zeros produce no output. Output each non-zero value negated.',
      'SKIP THE ZEROS',
    ],
    [{ structure: 'RUNNING_TOTAL', maps: [] }, 'Output the running total.', 'RUNNING TOTAL'],
    [
      { structure: 'COUNTDOWN', maps: [] },
      'For each value n, output n, n - 1, and so on down to 1. Output nothing for 0.',
      'COUNT DOWN',
    ],
    [
      { structure: 'GROUP_SUM', maps: [] },
      'Values arrive in groups, each ending with 0. Output the sum of each group.',
      'SUM EACH GROUP',
    ],
    [
      { structure: 'GROUP_COUNT', maps: [{ kind: 'triple' }] },
      'Values arrive in groups, each ending with 0. Output how many values are in each group tripled.',
      'COUNT EACH GROUP',
    ],
  ])('spec and title for %j', (recipe, spec, title) => {
    expect(specFor(recipe)).toBe(spec);
    expect(titleFor(recipe)).toBe(title);
  });
});

describe.each(LEVEL_NUMBERS)(`level %i (${RUNS_PER_LEVEL} seeds)`, (level) => {
  it('meets every GENERATOR.md requirement', () => {
    checkPuzzle(generatePuzzle({ level }), level);
    fc.assert(
      fc.property(fc.string({ maxLength: 16 }), (seed) => checkPuzzle(generatePuzzle({ level, campaignSeed: seed }), level)),
      { numRuns: RUNS_PER_LEVEL },
    );
  }, 60_000);
});

describe('coverage across seeds', () => {
  it('levels with a choice produce every option', () => {
    const seen = (level: number) =>
      new Set(Array.from({ length: 200 }, (_, i) => generatePuzzle({ level, campaignSeed: `c${i}` }).recipe.structure));
    expect(seen(3)).toEqual(new Set(['PAIRS_SUM', 'PAIRS_DIFF']));
    expect(seen(8)).toEqual(new Set(['GROUP_SUM', 'GROUP_COUNT']));
  });

  it('level 7 produces both 0 and 1 maps; level 8 both 1 and 2', () => {
    const counts = (level: number) =>
      new Set(Array.from({ length: 200 }, (_, i) => generatePuzzle({ level, campaignSeed: `c${i}` }).recipe.maps.length));
    expect(counts(7)).toEqual(new Set([0, 1]));
    expect(counts(8)).toEqual(new Set([1, 2]));
  });

  it('every map kind appears at level 2', () => {
    const kinds = new Set(
      Array.from({ length: 300 }, (_, i) => generatePuzzle({ level: 2, campaignSeed: `c${i}` }).recipe.maps)
        .flat()
        .map((m) => m.kind),
    );
    expect(kinds).toEqual(new Set(['double', 'triple', 'quadruple', 'add', 'subtract', 'negate']));
  });
});
