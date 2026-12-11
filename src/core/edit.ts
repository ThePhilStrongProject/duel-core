/**
 * Structural edits for the mouse-first editor (docs/ISA.md, docs/UI.md).
 * Every edit returns a new Program and remaps jump targets and label
 * names so they keep pointing at the same instruction:
 *   - insert: later targets shift; END stays END.
 *   - move: targets follow the moved instruction.
 *   - remove: targets of the deleted line go to the line that took its
 *     place (END if it was last). Its name moves too, unless that line
 *     already has a name.
 */
import { type Instruction, type Op, type Operand, OP_SPEC, type Program, operandFits } from './isa.ts';

const DEFAULTS: Record<Op, () => Operand[]> = {
  IN: () => [{ kind: 'reg', reg: 'A' }],
  OUT: () => [{ kind: 'reg', reg: 'A' }],
  MOV: () => [
    { kind: 'reg', reg: 'A' },
    { kind: 'imm', value: 1 },
  ],
  ADD: () => [
    { kind: 'reg', reg: 'A' },
    { kind: 'reg', reg: 'A' },
  ],
  SUB: () => [
    { kind: 'reg', reg: 'A' },
    { kind: 'imm', value: 1 },
  ],
  JMP: () => [{ kind: 'target', index: 0 }],
  JZ: () => [
    { kind: 'reg', reg: 'A' },
    { kind: 'target', index: 0 },
  ],
  JNZ: () => [
    { kind: 'reg', reg: 'A' },
    { kind: 'target', index: 0 },
  ],
  HALT: () => [],
};

/** The instruction a palette key inserts (docs/UI.md); jumps target the first line. */
export function defaultInstruction(op: Op): Instruction {
  return { op, args: DEFAULTS[op]() };
}

/** Rebuild a program with every target and label index passed through `map`. */
function remap(
  instructions: readonly Instruction[],
  labels: Record<number, string>,
  map: (index: number) => number,
): Program {
  const outInstructions = instructions.map((ins) => ({
    op: ins.op,
    args: ins.args.map((a) => (a.kind === 'target' ? { kind: 'target' as const, index: map(a.index) } : a)),
  }));
  const outLabels: Record<number, string> = {};
  for (const [k, name] of Object.entries(labels)) outLabels[map(Number(k))] = name;
  return { instructions: outInstructions, labels: outLabels };
}

function checkIndex(index: number, max: number, what: string): void {
  if (!Number.isInteger(index) || index < 0 || index > max) {
    throw new RangeError(`${what} ${index} is out of range 0..${max}`);
  }
}

function checkInstruction(ins: Instruction, length: number): void {
  const sig = OP_SPEC[ins.op].signature;
  if (ins.args.length !== sig.length || !sig.every((k, i) => operandFits(k, ins.args[i] as Operand, length))) {
    throw new RangeError(`invalid operands for ${ins.op}`);
  }
}

/**
 * Insert `ins` so it becomes instruction `at` (0..length). Its own
 * targets refer to the resulting program and are not remapped.
 */
export function insertAt(program: Program, at: number, ins: Instruction): Program {
  const n = program.instructions.length;
  checkIndex(at, n, 'insert position');
  checkInstruction(ins, n + 1);
  const shifted = remap(program.instructions, program.labels, (t) => (t >= at ? t + 1 : t));
  const fresh: Instruction = { op: ins.op, args: ins.args.map((a) => ({ ...a })) };
  shifted.instructions.splice(at, 0, fresh);
  return shifted;
}

/** Insert after line `index`, or at the end when `index` is null (docs/UI.md). */
export function insertAfter(program: Program, index: number | null, ins: Instruction): Program {
  if (index !== null) checkIndex(index, program.instructions.length - 1, 'line');
  return insertAt(program, index === null ? program.instructions.length : index + 1, ins);
}

export function remove(program: Program, index: number): Program {
  const n = program.instructions.length;
  checkIndex(index, n - 1, 'line');
  const rest = program.instructions.filter((_, i) => i !== index);
  const labels: Record<number, string> = {};
  const deletedName = program.labels[index];
  for (const [k, name] of Object.entries(program.labels)) {
    const t = Number(k);
    if (t !== index) labels[t > index ? t - 1 : t] = name;
  }
  if (deletedName !== undefined && labels[index] === undefined) labels[index] = deletedName;
  const out = remap(rest, {}, (t) => (t > index ? t - 1 : t));
  return { instructions: out.instructions, labels };
}

/** Move line `from` so it ends up at index `to`. Targets and names travel with their lines. */
export function move(program: Program, from: number, to: number): Program {
  const n = program.instructions.length;
  checkIndex(from, n - 1, 'line');
  checkIndex(to, n - 1, 'line');
  if (from === to) return program;
  const order = program.instructions.map((_, i) => i);
  order.splice(from, 1);
  order.splice(to, 0, from);
  const newIndex = new Array<number>(n + 1);
  order.forEach((oldIdx, newIdx) => {
    newIndex[oldIdx] = newIdx;
  });
  newIndex[n] = n; // END stays END
  const remapped = remap(program.instructions, program.labels, (t) => newIndex[t] as number);
  return { instructions: order.map((oldIdx) => remapped.instructions[oldIdx] as Instruction), labels: remapped.labels };
}

export function setOperand(program: Program, index: number, slot: number, operand: Operand): Program {
  const n = program.instructions.length;
  checkIndex(index, n - 1, 'line');
  const ins = program.instructions[index] as Instruction;
  const sig = OP_SPEC[ins.op].signature;
  checkIndex(slot, sig.length - 1, 'operand');
  if (!operandFits(sig[slot] as (typeof sig)[number], operand, n)) {
    throw new RangeError(`operand does not fit ${ins.op} slot ${slot + 1}`);
  }
  const args = ins.args.map((a, i) => (i === slot ? { ...operand } : a));
  const instructions = program.instructions.map((x, i) => (i === index ? { op: x.op, args } : x));
  return { instructions, labels: { ...program.labels } };
}
