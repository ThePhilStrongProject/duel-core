/**
 * Text syntax (docs/ISA.md): one instruction per line, optional `name:`
 * labels (alone on a line they refer to the next instruction, or END at
 * the end of the text), `;` comments, case-insensitive ops and registers,
 * case-sensitive labels.
 */
import {
  type Instruction,
  LABEL_PATTERN,
  type Operand,
  type OperandKind,
  OP_SPEC,
  type Program,
  isOp,
} from './isa.ts';
import { WORD_MAX, WORD_MIN } from './word.ts';

export interface AssembleError {
  /** 1-based. */
  line: number;
  /** 1-based. */
  col: number;
  message: string;
}

export type AssembleResult = { program: Program } | { errors: AssembleError[] };

const LABEL_DEF = /^(\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/;
const INTEGER = /^-?\d+$/;
const REGISTER = /^[AaBb]$/;

interface PendingRef {
  name: string;
  line: number;
  col: number;
  /** Instruction and operand slot to patch once labels are known. */
  at: number;
  slot: number;
}

interface PendingLabel {
  name: string;
  line: number;
  col: number;
}

export function assemble(text: string): AssembleResult {
  const errors: AssembleError[] = [];
  const instructions: Instruction[] = [];
  const labels: Record<number, string> = {};
  const labelIndex = new Map<string, number>();
  const refs: PendingRef[] = [];
  let pending: PendingLabel | null = null;

  const defineLabel = (label: PendingLabel, index: number): void => {
    if (labelIndex.has(label.name)) {
      errors.push({ line: label.line, col: label.col, message: `duplicate label ${label.name}` });
      return;
    }
    labelIndex.set(label.name, index);
    labels[index] = label.name;
  };

  text.split(/\r?\n/).forEach((raw, lineIdx) => {
    const line = lineIdx + 1;
    const semi = raw.indexOf(';');
    let rest = semi >= 0 ? raw.slice(0, semi) : raw;
    let offset = 0; // characters of `raw` consumed before `rest`

    // Label definitions at the start of the line.
    for (let m = LABEL_DEF.exec(rest); m !== null; m = LABEL_DEF.exec(rest)) {
      const name = m[2] as string;
      const col = offset + (m[1] as string).length + 1;
      if (pending !== null) {
        errors.push({ line, col, message: `this line already has a label (${pending.name})` });
      } else {
        pending = { name, line, col };
      }
      offset += m[0].length;
      rest = rest.slice(m[0].length);
    }

    const opMatch = /^(\s*)(\S+)/.exec(rest);
    if (opMatch === null) return; // blank, comment-only or label-only line
    const opCol = offset + (opMatch[1] as string).length + 1;
    const opText = opMatch[2] as string;
    const opName = opText.toUpperCase();
    const index = instructions.length;
    if (pending !== null) {
      defineLabel(pending, index);
      pending = null;
    }
    if (!isOp(opName)) {
      errors.push({ line, col: opCol, message: `unknown op ${opText}` });
      instructions.push({ op: 'HALT', args: [] }); // placeholder keeps indices stable
      return;
    }
    const spec = OP_SPEC[opName];

    // Split operands on commas, keeping each part's column.
    const operandText = rest.slice(opMatch[0].length);
    const operandStart = offset + opMatch[0].length; // 0-based index in raw
    const parts: { text: string; col: number }[] = [];
    if (operandText.trim() !== '') {
      let start = 0;
      for (const piece of operandText.split(',')) {
        const lead = piece.length - piece.trimStart().length;
        parts.push({ text: piece.trim(), col: operandStart + start + lead + 1 });
        start += piece.length + 1;
      }
    }

    for (const p of parts) {
      if (p.text === '') {
        errors.push({ line, col: p.col, message: 'missing operand' });
        instructions.push({ op: opName, args: [] });
        return;
      }
      if (/\s/.test(p.text)) {
        errors.push({ line, col: p.col, message: `invalid operand "${p.text}" (operands are separated by commas)` });
        instructions.push({ op: opName, args: [] });
        return;
      }
    }

    if (parts.length !== spec.signature.length) {
      errors.push({
        line,
        col: opCol,
        message: `${opName} takes ${spec.signature.length} operand(s), got ${parts.length}`,
      });
      instructions.push({ op: opName, args: [] });
      return;
    }

    const args: Operand[] = [];
    spec.signature.forEach((kind, slot) => {
      const part = parts[slot] as { text: string; col: number };
      const parsed = parseOperand(kind, part.text);
      if ('error' in parsed) {
        errors.push({ line, col: part.col, message: parsed.error });
        args.push({ kind: 'imm', value: 0 });
      } else if ('label' in parsed) {
        refs.push({ name: parsed.label, line, col: part.col, at: index, slot });
        args.push({ kind: 'target', index: -1 });
      } else {
        args.push(parsed.operand);
      }
    });
    instructions.push({ op: opName, args });
  });

  if (pending !== null) defineLabel(pending, instructions.length);

  for (const ref of refs) {
    const index = labelIndex.get(ref.name);
    if (index === undefined) {
      errors.push({ line: ref.line, col: ref.col, message: `unknown label ${ref.name}` });
      continue;
    }
    const ins = instructions[ref.at] as Instruction;
    ins.args[ref.slot] = { kind: 'target', index };
  }

  if (errors.length > 0) {
    errors.sort((a, b) => a.line - b.line || a.col - b.col);
    return { errors };
  }
  return { program: { instructions, labels } };
}

type Parsed = { operand: Operand } | { label: string } | { error: string };

function parseOperand(kind: OperandKind, text: string): Parsed {
  if (kind === 'target') {
    if (LABEL_PATTERN.test(text)) return { label: text };
    return { error: `expected a label, got ${text}` };
  }
  if (REGISTER.test(text)) {
    return { operand: { kind: 'reg', reg: text.toUpperCase() as 'A' | 'B' } };
  }
  if (kind === 'r') return { error: `expected a register (A or B), got ${text}` };
  if (INTEGER.test(text)) {
    const value = Number(text);
    if (value < WORD_MIN || value > WORD_MAX) {
      return { error: `number ${text} is out of range (${WORD_MIN} to ${WORD_MAX})` };
    }
    return { operand: { kind: 'imm', value: value === 0 ? 0 : value } };
  }
  return { error: `expected a register or number, got ${text}` };
}

/**
 * Names for every labelled or targeted index: the program's own names,
 * then L1, L2, ... in program order for unnamed targets, skipping names
 * already in use.
 */
export function labelNames(program: Program): Map<number, string> {
  const n = program.instructions.length;
  const names = new Map<number, string>();
  const used = new Set<string>();
  for (const [k, name] of Object.entries(program.labels)) {
    names.set(Number(k), name);
    used.add(name);
  }
  const targets = new Set<number>();
  for (const ins of program.instructions) {
    for (const a of ins.args) if (a.kind === 'target') targets.add(a.index);
  }
  let counter = 0;
  for (let i = 0; i <= n; i++) {
    if (!targets.has(i) || names.has(i)) continue;
    let name: string;
    do {
      counter++;
      name = `L${counter}`;
    } while (used.has(name));
    used.add(name);
    names.set(i, name);
  }
  return names;
}

export function formatOperand(op: Operand, names: ReadonlyMap<number, string>): string {
  switch (op.kind) {
    case 'reg':
      return op.reg;
    case 'imm':
      return String(op.value);
    case 'target':
      return names.get(op.index) ?? `@${op.index}`;
  }
}

export function formatInstruction(ins: Instruction, names: ReadonlyMap<number, string>): string {
  if (ins.args.length === 0) return ins.op;
  return `${ins.op} ${ins.args.map((a) => formatOperand(a, names)).join(', ')}`;
}

export function disassemble(program: Program): string {
  const names = labelNames(program);
  const n = program.instructions.length;
  let width = 0;
  for (const name of names.values()) width = Math.max(width, name.length + 2);
  const lines: string[] = program.instructions.map((ins, i) => {
    const name = names.get(i);
    const prefix = name === undefined ? '' : `${name}:`;
    return prefix.padEnd(width) + formatInstruction(ins, names);
  });
  const endName = names.get(n);
  if (endName !== undefined) lines.push(`${endName}:`);
  return lines.map((l) => `${l}\n`).join('');
}
