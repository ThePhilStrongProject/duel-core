import { describe, expect, it } from 'vitest';
import { assemble } from '../core/assembler.ts';
import type { Program } from '../core/isa.ts';
import { CYCLE_CAP } from '../core/machine.ts';
import type { TestCase } from '../core/score.ts';
import type { SubmitResponse } from './protocol.ts';
import { handleSubmit } from './submit.ts';

function asm(text: string): Program {
  const r = assemble(text);
  if ('errors' in r) throw new Error(JSON.stringify(r.errors));
  return r.program;
}

const DOUBLE = asm('loop: IN A\nADD A, A\nOUT A\nJMP loop');
const TESTS: TestCase[] = [
  { input: [3, -7, 12, 0, 5], expected: [6, -14, 24, 0, 10] },
  { input: [], expected: [] },
  { input: [1, 2], expected: [2, 4] },
];

function collect(program: Program, tests: TestCase[], id = 7): SubmitResponse[] {
  const out: SubmitResponse[] = [];
  handleSubmit({ type: 'submit', id, program, tests }, (m) => out.push(m));
  return out;
}

describe('handleSubmit', () => {
  it('posts progress per test, then done with metrics on a pass', () => {
    expect(collect(DOUBLE, TESTS)).toEqual([
      { type: 'progress', id: 7, index: 0, total: 3, pass: true, cycles: 21 },
      { type: 'progress', id: 7, index: 1, total: 3, pass: true, cycles: 1 },
      { type: 'progress', id: 7, index: 2, total: 3, pass: true, cycles: 9 },
      {
        type: 'done',
        id: 7,
        result: { pass: true, cycles: [21, 1, 9] },
        metrics: { cycles: 31 / 3, totalCycles: 31, testCount: 3, size: 4, cost: 4 },
      },
    ]);
  });

  it('stops at the first failure and reports it', () => {
    const tests: TestCase[] = [TESTS[0]!, { input: [1], expected: [5] }, TESTS[2]!];
    const msgs = collect(DOUBLE, tests);
    expect(msgs.map((m) => m.type)).toEqual(['progress', 'progress', 'done']);
    expect(msgs[1]).toEqual({ type: 'progress', id: 7, index: 1, total: 3, pass: false, cycles: 5 });
    expect(msgs[2]).toEqual({
      type: 'done',
      id: 7,
      result: {
        pass: false,
        testIndex: 1,
        cycles: 5,
        output: [2],
        failure: { kind: 'wrong-value', index: 0, expected: 5, actual: 2 },
      },
      metrics: null,
    });
  });

  it('an infinite loop fails with timeout at the cycle cap', () => {
    const msgs = collect(asm('x: JMP x'), TESTS);
    expect(msgs.at(-1)).toEqual({
      type: 'done',
      id: 7,
      result: { pass: false, testIndex: 0, cycles: CYCLE_CAP, output: [], failure: { kind: 'timeout' } },
      metrics: null,
    });
  });

  it('reports an invalid program as an error instead of throwing', () => {
    const bad: Program = { instructions: [{ op: 'JMP', args: [{ kind: 'target', index: 9 }] }], labels: {} };
    const msgs = collect(bad, TESTS);
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toMatchObject({ type: 'error', id: 7 });
    expect((msgs[0] as { message: string }).message).toMatch(/invalid program/i);
  });

  it('reports an empty test list as an error', () => {
    expect(collect(DOUBLE, [])[0]).toMatchObject({ type: 'error', id: 7 });
  });

  it('ignores messages that are not submissions', () => {
    const out: SubmitResponse[] = [];
    handleSubmit({ type: 'nonsense' } as never, (m) => out.push(m));
    expect(out).toEqual([]);
  });
});
