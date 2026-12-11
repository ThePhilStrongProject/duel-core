import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Instruction, Program } from './isa.ts';
import { CYCLE_CAP, type Machine, initialMachine, run, step } from './machine.ts';
import { arbProgram } from './testing/arbitraries.ts';

/** Deep copy (structuredClone is not in the core lib). */
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const A = { kind: 'reg', reg: 'A' } as const;
const B = { kind: 'reg', reg: 'B' } as const;
const imm = (value: number) => ({ kind: 'imm', value }) as const;
const tgt = (index: number) => ({ kind: 'target', index }) as const;
const prog = (...instructions: Instruction[]): Program => ({ instructions, labels: {} });

const WORKED_EXAMPLE = prog(
  { op: 'IN', args: [A] },
  { op: 'ADD', args: [A, A] },
  { op: 'OUT', args: [A] },
  { op: 'JMP', args: [tgt(0)] },
);

/** Step n times. */
function stepN(m: Machine, p: Program, n: number): Machine {
  let cur = m;
  for (let i = 0; i < n; i++) cur = step(cur, p);
  return cur;
}

describe('initialMachine', () => {
  it('starts with A = B = 0, pc 0, no output, running', () => {
    const m = initialMachine([1, 2]);
    expect(m).toEqual({
      regs: { A: 0, B: 0 },
      pc: 0,
      input: [1, 2],
      inPos: 0,
      output: [],
      cycles: 0,
      status: 'running',
      haltReason: null,
    });
  });

  it('copies the input', () => {
    const input = [1];
    const m = initialMachine(input);
    input.push(2);
    expect(m.input).toEqual([1]);
  });
});

describe('step: each instruction', () => {
  it('IN reads the next value into a register', () => {
    const m = step(initialMachine([7, 8]), prog({ op: 'IN', args: [B] }));
    expect(m.regs).toEqual({ A: 0, B: 7 });
    expect(m.inPos).toBe(1);
    expect(m.pc).toBe(1);
    expect(m.cycles).toBe(1);
  });

  it('IN on empty input halts and still costs its cycle', () => {
    const m = step(initialMachine([]), prog({ op: 'IN', args: [A] }));
    expect(m.status).toBe('halted');
    expect(m.haltReason).toBe('input');
    expect(m.cycles).toBe(1);
    expect(m.pc).toBe(0);
    expect(m.regs.A).toBe(0);
  });

  it('IN halts once the queue is used up', () => {
    const p = prog({ op: 'IN', args: [A] }, { op: 'IN', args: [A] });
    const m = stepN(initialMachine([5]), p, 2);
    expect(m.status).toBe('halted');
    expect(m.haltReason).toBe('input');
    expect(m.regs.A).toBe(5);
    expect(m.pc).toBe(1);
    expect(m.cycles).toBe(2);
  });

  it('OUT appends a register or an immediate', () => {
    const p = prog({ op: 'MOV', args: [A, imm(4)] }, { op: 'OUT', args: [A] }, { op: 'OUT', args: [imm(-9)] });
    const m = stepN(initialMachine([]), p, 3);
    expect(m.output).toEqual([4, -9]);
    expect(m.cycles).toBe(3);
  });

  it('MOV copies a register or an immediate', () => {
    const p = prog({ op: 'MOV', args: [B, imm(-32768)] }, { op: 'MOV', args: [A, B] });
    const m = stepN(initialMachine([]), p, 2);
    expect(m.regs).toEqual({ A: -32768, B: -32768 });
  });

  it('ADD adds', () => {
    const p = prog({ op: 'MOV', args: [A, imm(5)] }, { op: 'ADD', args: [A, imm(-8)] }, { op: 'ADD', args: [B, A] });
    expect(stepN(initialMachine([]), p, 3).regs).toEqual({ A: -3, B: -3 });
  });

  it('SUB subtracts', () => {
    const p = prog({ op: 'MOV', args: [A, imm(5)] }, { op: 'SUB', args: [A, imm(8)] }, { op: 'SUB', args: [B, A] });
    expect(stepN(initialMachine([]), p, 3).regs).toEqual({ A: -3, B: 3 });
  });

  it('JMP jumps', () => {
    const p = prog({ op: 'JMP', args: [tgt(2)] }, { op: 'HALT', args: [] }, { op: 'OUT', args: [imm(1)] });
    const m = step(initialMachine([]), p);
    expect(m.pc).toBe(2);
    expect(m.cycles).toBe(1);
  });

  it('JZ jumps only when the register is 0', () => {
    const p = prog({ op: 'JZ', args: [A, tgt(3)] }, { op: 'JZ', args: [B, tgt(3)] });
    expect(step(initialMachine([]), p).pc).toBe(3);
    const nonZero = { ...initialMachine([]), regs: { A: 1, B: 0 } };
    expect(step(nonZero, p).pc).toBe(1);
  });

  it('JNZ jumps only when the register is not 0', () => {
    const p = prog({ op: 'JNZ', args: [A, tgt(1)] });
    expect(step(initialMachine([]), p).pc).toBe(1);
    const nonZero = { ...initialMachine([]), regs: { A: -1, B: 0 } };
    expect(step(nonZero, p).pc).toBe(1);
    const jumps = prog({ op: 'HALT', args: [] }, { op: 'JNZ', args: [A, tgt(0)] });
    expect(step({ ...nonZero, pc: 1 }, jumps).pc).toBe(0);
    expect(step({ ...initialMachine([]), pc: 1 }, jumps).pc).toBe(2);
  });

  it('HALT halts and costs its cycle', () => {
    const m = step(initialMachine([]), prog({ op: 'HALT', args: [] }, { op: 'OUT', args: [imm(1)] }));
    expect(m.status).toBe('halted');
    expect(m.haltReason).toBe('halt');
    expect(m.cycles).toBe(1);
    expect(m.pc).toBe(0);
    expect(m.output).toEqual([]);
  });

  it('running past the last instruction halts without a cycle', () => {
    const p = prog({ op: 'OUT', args: [imm(1)] });
    const m1 = step(initialMachine([]), p);
    expect(m1.status).toBe('running');
    const m2 = step(m1, p);
    expect(m2.status).toBe('halted');
    expect(m2.haltReason).toBe('end');
    expect(m2.cycles).toBe(1);
    expect(m2.pc).toBe(1);
  });

  it('the empty program halts at once with 0 cycles', () => {
    const m = step(initialMachine([1]), prog());
    expect(m.status).toBe('halted');
    expect(m.haltReason).toBe('end');
    expect(m.cycles).toBe(0);
  });

  it('jumping to END halts on the next step without a cycle', () => {
    const p = prog({ op: 'JMP', args: [tgt(1)] });
    const m = stepN(initialMachine([]), p, 2);
    expect(m.haltReason).toBe('end');
    expect(m.cycles).toBe(1);
  });

  it('stepping a halted machine returns it unchanged', () => {
    const p = prog({ op: 'HALT', args: [] });
    const halted = step(initialMachine([]), p);
    expect(step(halted, p)).toBe(halted);
  });
});

describe('step: wraparound', () => {
  it.each([
    ['ADD past the top', 32767, 'ADD', 1, -32768],
    ['ADD a negative past the bottom', -32768, 'ADD', -1, 32767],
    ['SUB past the bottom', -32768, 'SUB', 1, 32767],
    ['SUB a negative past the top', 32767, 'SUB', -1, -32768],
    ['ADD -32768 to itself', -32768, 'ADD', -32768, 0],
    ['SUB -32768 from 0', 0, 'SUB', -32768, -32768],
  ] as const)('%s', (_name, start, op, operand, expected) => {
    const p = prog({ op: 'MOV', args: [A, imm(start)] }, { op, args: [A, imm(operand)] });
    expect(stepN(initialMachine([]), p, 2).regs.A).toBe(expected);
  });

  it('ADD A, A doubles with wrap', () => {
    const p = prog({ op: 'MOV', args: [A, imm(20000)] }, { op: 'ADD', args: [A, A] });
    expect(stepN(initialMachine([]), p, 2).regs.A).toBe(40000 - 65536);
  });
});

describe('step is pure', () => {
  it('does not modify the machine it is given', () => {
    const p = prog({ op: 'IN', args: [A] }, { op: 'OUT', args: [A] });
    const m0 = initialMachine([3]);
    const snapshot = clone(m0);
    const m1 = step(m0, p);
    expect(m0).toEqual(snapshot);
    const snap1 = clone(m1);
    step(m1, p);
    expect(m1).toEqual(snap1);
  });

  it('does not share the output array between states', () => {
    const p = prog({ op: 'OUT', args: [imm(1)] }, { op: 'OUT', args: [imm(2)] });
    const m1 = step(initialMachine([]), p);
    const m2 = step(m1, p);
    expect(m1.output).toEqual([1]);
    expect(m2.output).toEqual([1, 2]);
  });
});

describe('run', () => {
  it('worked example: 21 cycles, output doubled', () => {
    const r = run(WORKED_EXAMPLE, [3, -7, 12, 0, 5]);
    expect(r.outcome).toBe('halted');
    expect(r.machine.cycles).toBe(21);
    expect(r.machine.output).toEqual([6, -14, 24, 0, 10]);
    expect(r.machine.haltReason).toBe('input');
  });

  it('the cycle cap is 100,000', () => {
    expect(CYCLE_CAP).toBe(100_000);
  });

  it('an infinite loop times out at the cap', () => {
    const r = run(prog({ op: 'JMP', args: [tgt(0)] }), []);
    expect(r.outcome).toBe('timeout');
    expect(r.machine.cycles).toBe(CYCLE_CAP);
    expect(r.machine.status).toBe('running');
  });

  it('an infinite OUT loop times out quickly', () => {
    const p = prog({ op: 'OUT', args: [imm(1)] }, { op: 'JMP', args: [tgt(0)] });
    const r = run(p, []);
    expect(r.outcome).toBe('timeout');
    expect(r.machine.output.length).toBe(CYCLE_CAP / 2);
  });

  it('honours a smaller cap', () => {
    const r = run(prog({ op: 'JMP', args: [tgt(0)] }), [], 10);
    expect(r.outcome).toBe('timeout');
    expect(r.machine.cycles).toBe(10);
  });

  it('halting on the cap cycle itself is not a timeout', () => {
    const p = prog({ op: 'OUT', args: [imm(1)] }, { op: 'OUT', args: [imm(2)] }, { op: 'HALT', args: [] });
    expect(run(p, [], 3).outcome).toBe('halted');
    expect(run(p, [], 2).outcome).toBe('timeout');
  });

  it('rejects an invalid program', () => {
    expect(() => run(prog({ op: 'JMP', args: [tgt(5)] }), [])).toThrow(/invalid program/i);
  });

  it('matches stepping one instruction at a time (property)', () => {
    fc.assert(
      fc.property(
        arbProgram(),
        fc.array(fc.integer({ min: -40000, max: 40000 }).map((v) => Math.max(-32768, Math.min(32767, v))), {
          maxLength: 6,
        }),
        (p, input) => {
          const cap = 300;
          const r = run(p, input, cap);
          let m = initialMachine(input);
          while (m.status === 'running' && m.cycles < cap) m = step(m, p);
          expect(r.machine).toEqual(m);
          expect(r.outcome).toBe(m.status === 'halted' ? 'halted' : 'timeout');
        },
      ),
      { numRuns: 500 },
    );
  });
});
