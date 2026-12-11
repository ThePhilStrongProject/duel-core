/** Plain-English explanations of instructions, for the editor's help line. */
import type { Op, Operand, Program } from '../../core/isa.ts';
import { lineNumber } from '../format.ts';

/** An operand as the editor shows it: A, 8, @03 or END. */
export function fieldText(a: Operand, length: number): string {
  switch (a.kind) {
    case 'reg':
      return a.reg;
    case 'imm':
      return String(a.value);
    case 'target':
      return a.index === length ? 'END' : `@${lineNumber(a.index)}`;
  }
}

function where(a: Operand | undefined, length: number): string {
  if (a?.kind !== 'target') return '?';
  return a.index === length ? 'END (stop)' : `line ${lineNumber(a.index)}`;
}

/** What line `index` does, using its own operands; null if there is no such line. */
export function describeInstruction(program: Program, index: number): string | null {
  const ins = program.instructions[index];
  if (!ins) return null;
  const n = program.instructions.length;
  const [a, b] = ins.args;
  const x = a ? fieldText(a, n) : '?';
  const y = b ? fieldText(b, n) : '?';
  const head = ins.args.length === 0 ? ins.op : `${ins.op} ${ins.args.map((o) => fieldText(o, n)).join(', ')}`;
  const otherwise = 'Otherwise go on to the next line.';
  const body: Record<Op, () => string> = {
    IN: () => `read the next input into ${x}. Halts if there is no input left.`,
    OUT: () => `write ${x} to the output.`,
    MOV: () => `copy ${y} into ${x}.`,
    ADD: () => `add ${y} to ${x}. ${x} = ${x} + ${y}.`,
    SUB: () => `subtract ${y} from ${x}. ${x} = ${x} - ${y}.`,
    JMP: () => `jump to ${where(a, n)}.`,
    JZ: () => `if ${x} is 0, jump to ${where(b, n)}. ${otherwise}`,
    JNZ: () => `if ${x} is not 0, jump to ${where(b, n)}. ${otherwise}`,
    HALT: () => 'stop the program.',
  };
  return `${head}: ${body[ins.op]()}`;
}

const OP_HELP: Record<Op, string> = {
  IN: 'IN X: read the next input into register X. Halts if there is no input left.',
  OUT: 'OUT Y: write Y to the output. Y can be A, B or a number.',
  MOV: 'MOV X, Y: copy Y into register X. Y can be A, B or a number.',
  ADD: 'ADD X, Y: add Y to register X. Y can be A, B or a number.',
  SUB: 'SUB X, Y: subtract Y from register X. Y can be A, B or a number.',
  JMP: 'JMP line: jump to that line.',
  JZ: 'JZ X, line: if register X is 0, jump to that line.',
  JNZ: 'JNZ X, line: if register X is not 0, jump to that line.',
  HALT: 'HALT: stop the program.',
};

/** A general explanation of an op, for its palette key. */
export function describeOp(op: Op): string {
  return OP_HELP[op];
}

/** What the pointer or keyboard focus is on, for the help line. */
export type HelpTarget = { kind: 'line'; index: number } | { kind: 'op'; op: Op } | null;

/** The help line's text for a target, worked out from the program as it is now. */
export function describeTarget(program: Program, target: HelpTarget): string | null {
  if (target === null) return null;
  return target.kind === 'op' ? describeOp(target.op) : describeInstruction(program, target.index);
}
