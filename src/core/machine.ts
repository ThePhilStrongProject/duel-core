/**
 * The tier 0 machine (docs/ISA.md). `step` is pure: it never mutates the
 * machine or program it is given. `run` uses a mutable fast path with the
 * same semantics; a property test checks the two agree.
 */
import { type Instruction, type Operand, OP_SPEC, type Program, type Reg, validateProgram } from './isa.ts';
import { wrap } from './word.ts';

export const CYCLE_CAP = 100_000;

/** `input`: IN on an empty queue. `halt`: a HALT instruction. `end`: ran past the last instruction. */
export type HaltReason = 'input' | 'halt' | 'end';

export interface Machine {
  readonly regs: Readonly<Record<Reg, number>>;
  readonly pc: number;
  readonly input: readonly number[];
  /** Index of the next input value; values before it have been consumed. */
  readonly inPos: number;
  readonly output: readonly number[];
  readonly cycles: number;
  readonly status: 'running' | 'halted';
  readonly haltReason: HaltReason | null;
}

export function initialMachine(input: readonly number[]): Machine {
  return {
    regs: { A: 0, B: 0 },
    pc: 0,
    input: [...input],
    inPos: 0,
    output: [],
    cycles: 0,
    status: 'running',
    haltReason: null,
  };
}

/** What executing one instruction does. Shared by `step` and `run`. */
interface Effect {
  cycles: number;
  pc: number;
  write: { reg: Reg; value: number } | null;
  consume: boolean;
  out: number | null;
  halt: HaltReason | null;
}

const NO_CYCLE_END: Omit<Effect, 'pc'> = { cycles: 0, write: null, consume: false, out: null, halt: 'end' };

function value(op: Operand, regs: Readonly<Record<Reg, number>>): number {
  switch (op.kind) {
    case 'reg':
      return regs[op.reg];
    case 'imm':
      return op.value;
    case 'target':
      throw new Error('a jump target is not a value');
  }
}

function regOf(op: Operand | undefined): Reg {
  if (op?.kind !== 'reg') throw new Error('expected a register operand');
  return op.reg;
}

function targetOf(op: Operand | undefined): number {
  if (op?.kind !== 'target') throw new Error('expected a jump target operand');
  return op.index;
}

function effect(
  regs: Readonly<Record<Reg, number>>,
  pc: number,
  input: readonly number[],
  inPos: number,
  program: Program,
): Effect {
  const ins: Instruction | undefined = program.instructions[pc];
  if (ins === undefined) return { ...NO_CYCLE_END, pc };
  const cycles = OP_SPEC[ins.op].cycles;
  const base: Effect = { cycles, pc: pc + 1, write: null, consume: false, out: null, halt: null };
  const [a0, a1] = ins.args;
  switch (ins.op) {
    case 'IN': {
      const next = input[inPos];
      if (next === undefined) return { ...base, pc, halt: 'input' };
      return { ...base, write: { reg: regOf(a0), value: next }, consume: true };
    }
    case 'OUT':
      return { ...base, out: value(a0 as Operand, regs) };
    case 'MOV':
      return { ...base, write: { reg: regOf(a0), value: value(a1 as Operand, regs) } };
    case 'ADD': {
      const r = regOf(a0);
      return { ...base, write: { reg: r, value: wrap(regs[r] + value(a1 as Operand, regs)) } };
    }
    case 'SUB': {
      const r = regOf(a0);
      return { ...base, write: { reg: r, value: wrap(regs[r] - value(a1 as Operand, regs)) } };
    }
    case 'JMP':
      return { ...base, pc: targetOf(a0) };
    case 'JZ':
      return regs[regOf(a0)] === 0 ? { ...base, pc: targetOf(a1) } : base;
    case 'JNZ':
      return regs[regOf(a0)] !== 0 ? { ...base, pc: targetOf(a1) } : base;
    case 'HALT':
      return { ...base, pc, halt: 'halt' };
  }
}

/** Execute one instruction. Returns a new machine; a halted machine is returned unchanged. */
export function step(machine: Machine, program: Program): Machine {
  if (machine.status === 'halted') return machine;
  const e = effect(machine.regs, machine.pc, machine.input, machine.inPos, program);
  return {
    regs: e.write ? { ...machine.regs, [e.write.reg]: e.write.value } : machine.regs,
    pc: e.pc,
    input: machine.input,
    inPos: e.consume ? machine.inPos + 1 : machine.inPos,
    output: e.out === null ? machine.output : [...machine.output, e.out],
    cycles: machine.cycles + e.cycles,
    status: e.halt ? 'halted' : 'running',
    haltReason: e.halt,
  };
}

export interface RunResult {
  outcome: 'halted' | 'timeout';
  machine: Machine;
}

/**
 * Run to completion. A run that has used `cap` cycles without halting is a
 * timeout; halting on the cap cycle itself is not.
 */
export function run(program: Program, input: readonly number[], cap: number = CYCLE_CAP): RunResult {
  const errors = validateProgram(program);
  if (errors.length > 0) {
    throw new Error(`invalid program: ${errors.map((e) => `#${e.index} ${e.message}`).join('; ')}`);
  }
  const regs: Record<Reg, number> = { A: 0, B: 0 };
  const output: number[] = [];
  const inputCopy = [...input];
  let pc = 0;
  let inPos = 0;
  let cycles = 0;
  let halt: HaltReason | null = null;
  while (halt === null && cycles < cap) {
    const e = effect(regs, pc, inputCopy, inPos, program);
    if (e.write) regs[e.write.reg] = e.write.value;
    if (e.consume) inPos++;
    if (e.out !== null) output.push(e.out);
    pc = e.pc;
    cycles += e.cycles;
    halt = e.halt;
  }
  return {
    outcome: halt === null ? 'timeout' : 'halted',
    machine: {
      regs,
      pc,
      input: inputCopy,
      inPos,
      output,
      cycles,
      status: halt === null ? 'running' : 'halted',
      haltReason: halt,
    },
  };
}
