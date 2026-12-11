/**
 * Test checking and scoring (docs/ISA.md "Scoring" and "Test outcome").
 * Runs are integer-only; the mean cycle count is the one division, and the
 * exact total is kept alongside it.
 */
import { type Program, programCost } from './isa.ts';
import { CYCLE_CAP, run } from './machine.ts';

/** One test: an input queue and the exact expected output. (`Test` in docs/GENERATOR.md.) */
export interface TestCase {
  input: number[];
  expected: number[];
}

export type Failure =
  | { kind: 'wrong-value'; index: number; expected: number; actual: number }
  | { kind: 'missing-output'; expectedCount: number; actualCount: number }
  | { kind: 'extra-output'; expectedCount: number; actualCount: number }
  | { kind: 'timeout' };

/**
 * Compare actual output with expected. The first differing value wins;
 * then a short or long output. Returns null on an exact match.
 */
export function compareOutput(expected: readonly number[], actual: readonly number[]): Failure | null {
  const common = Math.min(expected.length, actual.length);
  for (let i = 0; i < common; i++) {
    if (expected[i] !== actual[i]) {
      return { kind: 'wrong-value', index: i, expected: expected[i] as number, actual: actual[i] as number };
    }
  }
  if (actual.length < expected.length) {
    return { kind: 'missing-output', expectedCount: expected.length, actualCount: actual.length };
  }
  if (actual.length > expected.length) {
    return { kind: 'extra-output', expectedCount: expected.length, actualCount: actual.length };
  }
  return null;
}

export type TestResult =
  | { pass: true; cycles: number; output: number[] }
  | { pass: false; cycles: number; output: number[]; failure: Failure };

/** Run one test. A timeout fails regardless of the output so far. */
export function runTest(program: Program, test: TestCase, cap: number = CYCLE_CAP): TestResult {
  const { outcome, machine } = run(program, test.input, cap);
  const output = [...machine.output];
  if (outcome === 'timeout') return { pass: false, cycles: machine.cycles, output, failure: { kind: 'timeout' } };
  const failure = compareOutput(test.expected, output);
  if (failure !== null) return { pass: false, cycles: machine.cycles, output, failure };
  return { pass: true, cycles: machine.cycles, output };
}

export type SubmissionResult =
  | { pass: true; cycles: number[] }
  | { pass: false; testIndex: number; cycles: number; output: number[]; failure: Failure };

/**
 * Run tests in order, stopping at the first failure. `onTest` is called
 * after each test that runs (for progress reporting).
 */
export function runTests(
  program: Program,
  tests: readonly TestCase[],
  onTest?: (index: number, result: TestResult) => void,
  cap: number = CYCLE_CAP,
): SubmissionResult {
  if (tests.length === 0) throw new Error('runTests needs at least one test');
  const cycles: number[] = [];
  for (let i = 0; i < tests.length; i++) {
    const result = runTest(program, tests[i] as TestCase, cap);
    onTest?.(i, result);
    if (!result.pass) {
      return { pass: false, testIndex: i, cycles: result.cycles, output: result.output, failure: result.failure };
    }
    cycles.push(result.cycles);
  }
  return { pass: true, cycles };
}

export interface Metrics {
  /** Mean cycles across tests (display to 1 decimal place). */
  cycles: number;
  /** Exact sum of cycles, for exact comparisons. */
  totalCycles: number;
  testCount: number;
  /** Number of instructions. */
  size: number;
  /** Sum of instruction cost weights. */
  cost: number;
}

export function metrics(program: Program, cyclesPerTest: readonly number[]): Metrics {
  if (cyclesPerTest.length === 0) throw new Error('metrics needs at least one test');
  const totalCycles = cyclesPerTest.reduce((a, b) => a + b, 0);
  return {
    cycles: totalCycles / cyclesPerTest.length,
    totalCycles,
    testCount: cyclesPerTest.length,
    size: program.instructions.length,
    cost: programCost(program),
  };
}
