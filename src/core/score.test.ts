import { describe, expect, it } from 'vitest';
import { assemble } from './assembler.ts';
import type { Program } from './isa.ts';
import { CYCLE_CAP } from './machine.ts';
import { type TestCase, compareOutput, metrics, runTest, runTests } from './score.ts';

function asm(text: string): Program {
  const r = assemble(text);
  if ('errors' in r) throw new Error(JSON.stringify(r.errors));
  return r.program;
}

const DOUBLE = asm('loop: IN A\nADD A, A\nOUT A\nJMP loop');
const WORKED_TEST: TestCase = { input: [3, -7, 12, 0, 5], expected: [6, -14, 24, 0, 10] };

describe('compareOutput', () => {
  it('passes on an exact match', () => {
    expect(compareOutput([1, 2], [1, 2])).toBeNull();
    expect(compareOutput([], [])).toBeNull();
  });

  it('reports the first wrong value', () => {
    expect(compareOutput([1, 2, 3], [1, 9, 8])).toEqual({ kind: 'wrong-value', index: 1, expected: 2, actual: 9 });
  });

  it('reports missing output', () => {
    expect(compareOutput([1, 2, 3], [1])).toEqual({ kind: 'missing-output', expectedCount: 3, actualCount: 1 });
  });

  it('reports extra output', () => {
    expect(compareOutput([1], [1, 2])).toEqual({ kind: 'extra-output', expectedCount: 1, actualCount: 2 });
  });

  it('a wrong value takes precedence over a length mismatch', () => {
    expect(compareOutput([1, 2], [5])).toEqual({ kind: 'wrong-value', index: 0, expected: 1, actual: 5 });
    expect(compareOutput([1], [5, 6])).toEqual({ kind: 'wrong-value', index: 0, expected: 1, actual: 5 });
  });
});

describe('runTest', () => {
  it('passes the worked example in 21 cycles', () => {
    expect(runTest(DOUBLE, WORKED_TEST)).toEqual({ pass: true, cycles: 21, output: [6, -14, 24, 0, 10] });
  });

  it('fails with the comparison result', () => {
    const r = runTest(DOUBLE, { input: [1], expected: [3] });
    expect(r).toEqual({
      pass: false,
      cycles: 5,
      output: [2],
      failure: { kind: 'wrong-value', index: 0, expected: 3, actual: 2 },
    });
  });

  it('a timeout is a failure even if the output so far is right', () => {
    const p = asm('OUT 1\nx: JMP x');
    const r = runTest(p, { input: [], expected: [1] });
    expect(r).toEqual({ pass: false, cycles: CYCLE_CAP, output: [1], failure: { kind: 'timeout' } });
  });
});

describe('runTests', () => {
  const tests: TestCase[] = [WORKED_TEST, { input: [], expected: [] }, { input: [1, 2], expected: [2, 4] }];

  it('returns per-test cycles on a full pass', () => {
    expect(runTests(DOUBLE, tests)).toEqual({ pass: true, cycles: [21, 1, 9] });
  });

  it('stops at the first failing test', () => {
    const bad: TestCase[] = [tests[0] as TestCase, { input: [1], expected: [1] }, { input: [], expected: [7] }];
    const seen: number[] = [];
    const r = runTests(DOUBLE, bad, (i) => seen.push(i));
    expect(r).toEqual({
      pass: false,
      testIndex: 1,
      cycles: 5,
      output: [2],
      failure: { kind: 'wrong-value', index: 0, expected: 1, actual: 2 },
    });
    expect(seen).toEqual([0, 1]);
  });

  it('reports progress after each test with its result', () => {
    const results: boolean[] = [];
    runTests(DOUBLE, tests, (_i, r) => results.push(r.pass));
    expect(results).toEqual([true, true, true]);
  });

  it('rejects an empty test list', () => {
    expect(() => runTests(DOUBLE, [])).toThrow(/at least one test/);
  });
});

describe('metrics', () => {
  it('worked example: 21 cycles, size 4, cost 4', () => {
    const r = runTests(DOUBLE, [WORKED_TEST]);
    if (!r.pass) throw new Error('expected a pass');
    expect(metrics(DOUBLE, r.cycles)).toEqual({ cycles: 21, totalCycles: 21, testCount: 1, size: 4, cost: 4 });
  });

  it('cycles is the mean across tests; the total is kept exactly', () => {
    expect(metrics(DOUBLE, [21, 1, 9])).toEqual({ cycles: 31 / 3, totalCycles: 31, testCount: 3, size: 4, cost: 4 });
  });

  it('the empty program has size 0 and cost 0', () => {
    expect(metrics({ instructions: [], labels: {} }, [0])).toEqual({
      cycles: 0,
      totalCycles: 0,
      testCount: 1,
      size: 0,
      cost: 0,
    });
  });
});
