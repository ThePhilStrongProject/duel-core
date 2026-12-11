/**
 * Instruction set (docs/ISA.md). OP_SPEC is the single table that
 * validation, the editor and the interpreter all read. A later tier adds
 * rows here, not new code paths.
 */
import { isWord } from './word.ts';

export type Reg = 'A' | 'B';
export const REGISTERS: readonly Reg[] = ['A', 'B'];

export type Operand =
  | { kind: 'reg'; reg: Reg }
  | { kind: 'imm'; value: number }
  | { kind: 'target'; index: number };

export type Op = 'IN' | 'OUT' | 'MOV' | 'ADD' | 'SUB' | 'JMP' | 'JZ' | 'JNZ' | 'HALT';

export interface Instruction {
  op: Op;
  args: Operand[];
}

export interface Program {
  instructions: Instruction[];
  /** Optional names for jump targets, keyed by instruction index (0..length). */
  labels: Record<number, string>;
}

/** `r` = register (destination), `v` = register or immediate (source), `target` = jump target. */
export type OperandKind = 'r' | 'v' | 'target';

export interface OpSpec {
  signature: readonly OperandKind[];
  cycles: number;
  cost: number;
  tier: number;
}

export const OP_SPEC: Readonly<Record<Op, OpSpec>> = {
  IN: { signature: ['r'], cycles: 1, cost: 1, tier: 0 },
  OUT: { signature: ['v'], cycles: 1, cost: 1, tier: 0 },
  MOV: { signature: ['r', 'v'], cycles: 1, cost: 1, tier: 0 },
  ADD: { signature: ['r', 'v'], cycles: 1, cost: 1, tier: 0 },
  SUB: { signature: ['r', 'v'], cycles: 1, cost: 1, tier: 0 },
  JMP: { signature: ['target'], cycles: 1, cost: 1, tier: 0 },
  JZ: { signature: ['r', 'target'], cycles: 1, cost: 1, tier: 0 },
  JNZ: { signature: ['r', 'target'], cycles: 1, cost: 1, tier: 0 },
  HALT: { signature: [], cycles: 1, cost: 1, tier: 0 },
};

/** Ops in palette order. */
export const OPS: readonly Op[] = ['IN', 'OUT', 'MOV', 'ADD', 'SUB', 'JMP', 'JZ', 'JNZ', 'HALT'];

export const LABEL_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function isOp(s: string): s is Op {
  return Object.prototype.hasOwnProperty.call(OP_SPEC, s);
}

export function isReg(s: string): s is Reg {
  return (REGISTERS as readonly string[]).includes(s);
}

/** Does `operand` fit an operand slot of `kind` in a program of `length` instructions? */
export function operandFits(kind: OperandKind, operand: Operand, length: number): boolean {
  switch (operand.kind) {
    case 'reg':
      return (kind === 'r' || kind === 'v') && isReg(operand.reg);
    case 'imm':
      return kind === 'v' && isWord(operand.value);
    case 'target':
      return (
        kind === 'target' && Number.isInteger(operand.index) && operand.index >= 0 && operand.index <= length
      );
  }
}

export interface ProgramError {
  /** Instruction index, or the label's index for label errors. */
  index: number;
  message: string;
}

const KIND_NAME: Record<OperandKind, string> = {
  r: 'a register',
  v: 'a register or number',
  target: 'a jump target',
};

/** Structural check against OP_SPEC. Returns [] for a valid program. */
export function validateProgram(program: Program, maxTier = 0): ProgramError[] {
  const errors: ProgramError[] = [];
  const n = program.instructions.length;
  program.instructions.forEach((ins, index) => {
    if (!isOp(ins.op)) {
      errors.push({ index, message: `unknown op ${String(ins.op)}` });
      return;
    }
    const spec = OP_SPEC[ins.op];
    if (spec.tier > maxTier) {
      errors.push({ index, message: `${ins.op} needs hardware rev ${spec.tier}` });
    }
    if (ins.args.length !== spec.signature.length) {
      errors.push({
        index,
        message: `${ins.op} takes ${spec.signature.length} operand(s), got ${ins.args.length}`,
      });
      return;
    }
    spec.signature.forEach((kind, i) => {
      const arg = ins.args[i] as Operand;
      if (!operandFits(kind, arg, n)) {
        errors.push({ index, message: `${ins.op} operand ${i + 1} must be ${KIND_NAME[kind]} in range` });
      }
    });
  });
  const seen = new Set<string>();
  for (const [key, name] of Object.entries(program.labels)) {
    const index = Number(key);
    if (!Number.isInteger(index) || index < 0 || index > n) {
      errors.push({ index, message: `label ${name} points outside the program` });
    }
    if (!LABEL_PATTERN.test(name)) errors.push({ index, message: `invalid label name ${name}` });
    if (seen.has(name)) errors.push({ index, message: `duplicate label ${name}` });
    seen.add(name);
  }
  return errors;
}

export function programCost(program: Program): number {
  return program.instructions.reduce((sum, ins) => sum + OP_SPEC[ins.op].cost, 0);
}
