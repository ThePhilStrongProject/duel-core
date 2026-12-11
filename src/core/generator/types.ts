import type { Program } from '../isa.ts';
import type { TestCase } from '../score.ts';

/** A test: input queue and expected output (docs/GENERATOR.md). */
export type Test = TestCase;

export type MapKind = 'double' | 'triple' | 'quadruple' | 'add' | 'subtract' | 'negate';

/** One affine map. `k` is present only for add and subtract (1 to 20). */
export type MapStep = { kind: 'double' | 'triple' | 'quadruple' | 'negate' } | { kind: 'add' | 'subtract'; k: number };

export type StructureKind =
  | 'EACH'
  | 'PAIRS_SUM'
  | 'PAIRS_DIFF'
  | 'SKIP_ZEROS'
  | 'RUNNING_TOTAL'
  | 'COUNTDOWN'
  | 'GROUP_SUM'
  | 'GROUP_COUNT'
  | 'TRIANGLE';

/** What a puzzle was built from. The future hint system derives pseudocode from it. */
export interface Recipe {
  structure: StructureKind;
  maps: MapStep[];
}

export interface Par {
  /** Mean cycles over all 21 tests. */
  cycles: number;
  /** Exact total cycles over all 21 tests. */
  totalCycles: number;
  size: number;
  cost: number;
}

export interface Puzzle {
  generatorVersion: number;
  seed: string;
  tier: number;
  level: number;
  /** 4 digits from the seed hash, e.g. "0042". */
  ticket: string;
  title: string;
  spec: string;
  recipe: Recipe;
  example: Test;
  /** 20 hidden tests, in the order of docs/GENERATOR.md "Tests". */
  hidden: Test[];
  reference: Program;
  par: Par;
}
