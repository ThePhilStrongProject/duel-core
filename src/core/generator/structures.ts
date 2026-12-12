/**
 * Structures (docs/GENERATOR.md "Structures"): reference template, spec,
 * title, and how to draw test items. An item is one unit of input: a
 * value, a pair, or a group with its terminating 0.
 */
import type { Rng } from '../rng.ts';
import { emitMaps, inputBound, mapsWording } from './maps.ts';
import type { MapStep, Recipe, StructureKind } from './types.ts';

type Item = number[];

export interface StructureDef {
  /** Reference program as assembly text. */
  template(maps: readonly MapStep[]): string;
  spec(maps: readonly MapStep[]): string;
  title(maps: readonly MapStep[]): string;
  /** One random item. */
  item(rng: Rng, maps: readonly MapStep[]): Item;
  /** The example's items (docs: "chosen to show the rule clearly"). */
  example(rng: Rng, maps: readonly MapStep[]): Item[];
  /** Hidden 3: the range's minimum and maximum, and 0 where allowed. */
  edge(rng: Rng, maps: readonly MapStep[]): Item[];
  /** Hidden 4: the structure's own edge case. */
  structureEdge(rng: Rng, maps: readonly MapStep[]): Item[];
}

const MAX_ATTEMPTS = 10_000;

/** Draw until `ok` holds. Deterministic: retries consume the same RNG. */
function until<T>(draw: () => T, ok: (v: T) => boolean): T {
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const v = draw();
    if (ok(v)) return v;
  }
  throw new Error('generator could not satisfy a constraint');
}

/** Uniform over [lo, hi] without 0 (lo < 0 < hi). */
function nonZero(rng: Rng, lo: number, hi: number): number {
  const v = rng.int(lo, hi - 1);
  return v >= 0 ? v + 1 : v;
}

const times = <T>(n: number, f: () => T): T[] => Array.from({ length: n }, f);

const sameItem = (a: Item, b: Item) => a.length === b.length && a.every((v, i) => v === b[i]);
const noRepeats = (items: Item[]) => items.every((it, i) => i === 0 || !sameItem(it, items[i - 1] as Item));
const hasSign = (items: Item[]) => items.flat().some((v) => v < 0) && items.flat().some((v) => v > 0);

/** 5 to 8 random items, retried until `ok`. */
function exampleOf(rng: Rng, draw: () => Item, ok: (items: Item[]) => boolean): Item[] {
  return until(() => times(rng.int(5, 8), draw), (items) => noRepeats(items) && ok(items));
}

/** 5 to 8 items: values in 1..max, plus exactly one 0 at a random position. */
function exampleWithOneZero(rng: Rng, max: number): Item[] {
  return until(
    () => {
      const n = rng.int(5, 8);
      const items = times(n - 1, (): Item => [rng.int(1, max)]);
      items.splice(rng.int(0, n - 1), 0, [0]);
      return items;
    },
    noRepeats,
  );
}

const withMaps = (base: string, maps: readonly MapStep[]) =>
  maps.length === 0 ? `${base}.` : `${base} ${mapsWording(maps)}.`;

const eachLoop = (maps: readonly MapStep[], before: string[]) =>
  ['loop: IN A', ...before, ...emitMaps(maps, 'A', 'B'), 'OUT A', 'JMP loop'].join('\n');

function eachTitle(maps: readonly MapStep[]): string {
  const [m] = maps;
  if (maps.length !== 1 || m === undefined) return 'TRANSFORM EVERY VALUE';
  switch (m.kind) {
    case 'double':
      return 'DOUBLE EVERY VALUE';
    case 'triple':
      return 'TRIPLE EVERY VALUE';
    case 'quadruple':
      return 'QUADRUPLE EVERY VALUE';
    case 'add':
      return `ADD ${m.k} TO EVERY VALUE`;
    case 'subtract':
      return `SUBTRACT ${m.k} FROM EVERY VALUE`;
    case 'negate':
      return 'NEGATE EVERY VALUE';
  }
}

const EACH: StructureDef = {
  template: (maps) => eachLoop(maps, []),
  spec: (maps) => withMaps('Output every value', maps),
  title: eachTitle,
  item: (rng, maps) => {
    const b = inputBound(maps);
    return [rng.int(-b, b)];
  },
  example: (rng, maps) => exampleOf(rng, () => EACH.item(rng, maps), hasSign),
  edge: (_rng, maps) => {
    const b = inputBound(maps);
    return [[-b], [b], [0]];
  },
  structureEdge: (rng, maps) => times(5, () => [rng.int(-inputBound(maps), -1)]),
};

function pairs(op: 'ADD' | 'SUB', title: string, rule: string): StructureDef {
  const half = (maps: readonly MapStep[]) => {
    const b = inputBound(maps);
    return (b - (b % 2)) / 2;
  };
  const def: StructureDef = {
    template: (maps) => eachLoop(maps, ['IN B', `${op} A, B`]),
    spec: (maps) => `Inputs arrive in pairs. ${withMaps(rule, maps)}`,
    title: () => title,
    item: (rng, maps) => {
      const h = half(maps);
      return [rng.int(-h, h), rng.int(-h, h)];
    },
    example: (rng, maps) => exampleOf(rng, () => def.item(rng, maps), hasSign),
    edge: (_rng, maps) => {
      const h = half(maps);
      return [[-h, h], [h, -h], [-h, -h], [h, h], [0, 0]];
    },
    structureEdge: (rng, maps) => {
      const h = half(maps);
      return times(5, () => [rng.int(-h, -1), rng.int(-h, -1)]);
    },
  };
  return def;
}

const SKIP_ZEROS: StructureDef = {
  template: (maps) =>
    ['loop: IN A', 'JZ A, loop', ...emitMaps(maps, 'A', 'B'), 'OUT A', 'JMP loop'].join('\n'),
  spec: (maps) => `Zeros produce no output. ${withMaps('Output each non-zero value', maps)}`,
  title: () => 'SKIP THE ZEROS',
  item: (rng, maps) => {
    // About 30% zeros.
    if (rng.int(1, 10) <= 3) return [0];
    const b = inputBound(maps);
    return [nonZero(rng, -b, b)];
  },
  example: (rng, maps) =>
    exampleOf(
      rng,
      () => SKIP_ZEROS.item(rng, maps),
      (items) => {
        const zeros = items.filter(([v]) => v === 0).length;
        return zeros >= 2 && items.length - zeros >= 3;
      },
    ),
  edge: EACH.edge,
  structureEdge: () => times(5, () => [0]),
};

const RUNNING_TOTAL: StructureDef = {
  template: () => ['loop: IN A', 'ADD B, A', 'OUT B', 'JMP loop'].join('\n'),
  spec: () => 'Output the running total.',
  title: () => 'RUNNING TOTAL',
  item: (rng) => [rng.int(-30, 30)],
  example: (rng) => exampleOf(rng, () => [rng.int(-30, 30)], hasSign),
  edge: () => [[-30], [30], [0]],
  structureEdge: (rng) => times(5, () => [rng.int(-30, -1)]),
};

const COUNTDOWN: StructureDef = {
  template: () => ['loop: IN A', 'next: JZ A, loop', 'OUT A', 'SUB A, 1', 'JMP next'].join('\n'),
  spec: () => 'For each value n, output n, n - 1, and so on down to 1. Output nothing for 0.',
  title: () => 'COUNT DOWN',
  item: (rng) => [rng.int(0, 9)],
  example: (rng) => exampleWithOneZero(rng, 5),
  edge: () => [[0], [9]],
  structureEdge: () => times(5, () => [0]),
};

const TRIANGLE: StructureDef = {
  template: () =>
    [
      'loop: IN A',
      'MOV B, 0',
      'next: JZ A, done',
      'ADD B, A',
      'SUB A, 1',
      'JMP next',
      'done: OUT B',
      'JMP loop',
    ].join('\n'),
  spec: () => 'For each value n, output 1 + 2 + ... + n (0 for 0).',
  title: () => 'TRIANGLE NUMBERS',
  item: (rng) => [rng.int(0, 40)],
  example: (rng) => exampleWithOneZero(rng, 10),
  edge: () => [[0], [40]],
  structureEdge: () => times(5, () => [0]),
};

function groups(count: boolean): StructureDef {
  const g = (maps: readonly MapStep[]) => {
    const b = inputBound(maps);
    return (b - (b % 5)) / 5;
  };
  const value = (rng: Rng, maps: readonly MapStep[]) => (count ? nonZero(rng, -99, 99) : nonZero(rng, -g(maps), g(maps)));
  const rule = count ? 'Output how many values are in each group' : 'Output the sum of each group';
  const def: StructureDef = {
    template: (maps) =>
      [
        'loop: MOV B, 0',
        'next: IN A',
        'JZ A, done',
        count ? 'ADD B, 1' : 'ADD B, A',
        'JMP next',
        'done:',
        ...emitMaps(maps, 'B', 'A'),
        'OUT B',
        'JMP loop',
      ].join('\n'),
    spec: (maps) => `Values arrive in groups, each ending with 0. ${withMaps(rule, maps)}`,
    title: () => (count ? 'COUNT EACH GROUP' : 'SUM EACH GROUP'),
    item: (rng, maps) => [...times(rng.int(0, 5), () => value(rng, maps)), 0],
    example: (rng, maps) =>
      until(
        () => times(3, () => def.item(rng, maps)),
        (items) => items.some((it) => it.length >= 3),
      ),
    edge: (rng, maps) => {
      if (count) return [[-99, 0], [99, 0], [...times(5, () => value(rng, maps)), 0], [0]];
      const v = g(maps);
      return [[-v, 0], [v, 0], [...times(5, () => v), 0], [...times(5, () => -v), 0], [0]];
    },
    structureEdge: () => times(5, () => [0]),
  };
  return def;
}

export const STRUCTURES: Readonly<Record<StructureKind, StructureDef>> = {
  EACH,
  PAIRS_SUM: pairs('ADD', 'SUM EACH PAIR', 'Output the sum of each pair'),
  PAIRS_DIFF: pairs('SUB', 'SUBTRACT EACH PAIR', 'Output the first value minus the second'),
  SKIP_ZEROS,
  RUNNING_TOTAL,
  COUNTDOWN,
  GROUP_SUM: groups(false),
  GROUP_COUNT: groups(true),
  TRIANGLE,
};

export function structureOf(recipe: Recipe): StructureDef {
  return STRUCTURES[recipe.structure];
}
