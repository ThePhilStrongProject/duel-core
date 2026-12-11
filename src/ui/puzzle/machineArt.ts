/**
 * Text-art views of machine state for the Machine and Tapes panes
 * (docs/UI.md "Puzzle screen layout"). Pure functions of state.
 */
import type { Instruction, Program } from '../../core/isa.ts';
import type { Machine } from '../../core/machine.ts';
import { formatInstruction, labelNames } from '../../core/assembler.ts';

export type RunState = 'paused' | 'running' | 'halted';

/** Sign plus five digits, so every word is six characters wide. */
export function formatWord(v: number): string {
  return `${v < 0 ? '-' : ' '}${String(Math.abs(v)).padStart(5, '0')}`;
}

const ALU_OPS = new Set(['ADD', 'SUB', 'MOV']);
const arrow = (on: boolean) => (on ? '=====>' : '----->');

function centre(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  const left = Math.floor((width - text.length) / 2);
  return ' '.repeat(left) + text + ' '.repeat(width - text.length - left);
}

/** The instruction about to execute, or null when halted or past the end. */
export function nextInstruction(m: Machine, program: Program): Instruction | null {
  if (m.status === 'halted') return null;
  return program.instructions[m.pc] ?? null;
}

export function machineArt(m: Machine, program: Program, state: RunState): string {
  const next = nextInstruction(m, program);
  const op = next?.op ?? null;
  const names = labelNames(program);
  const compact = next && ALU_OPS.has(next.op) ? formatInstruction(next, names).replace(/, /g, ',') : '---';
  return [
    `  CLOCK [${String(m.cycles).padStart(4, '0')}]   ${state.toUpperCase()}`,
    '',
    '  +------+      +----------+      +---------+      +------+',
    `  |  IN  |${arrow(op === 'IN')}| A ${formatWord(m.regs.A)} |${arrow(op !== null && ALU_OPS.has(op))}|   ALU   |${arrow(op === 'OUT')}| OUT  |`,
    `  +------+      +----------+      |${centre(compact, 9)}|      +------+`,
    `                | B ${formatWord(m.regs.B)} |      +---------+`,
    '                +----------+',
    '',
    `  NEXT: ${next ? formatInstruction(next, names) : 'END'}`,
  ].join('\n');
}

export interface TapeRow {
  input: number | null;
  consumed: boolean;
  out: number | null;
  want: number | null;
  /** ok / bad once an output exists at this index. */
  mark: 'ok' | 'bad' | null;
  firstMismatch: boolean;
}

/** IN, OUT and WANT columns lined up by index. */
export function tapeRows(m: Machine, expected: readonly number[]): TapeRow[] {
  const n = Math.max(m.input.length, m.output.length, expected.length);
  let seenMismatch = false;
  return Array.from({ length: n }, (_, i) => {
    const out = m.output[i] ?? null;
    const want = expected[i] ?? null;
    const mark = out === null ? null : out === want ? 'ok' : 'bad';
    const firstMismatch = mark === 'bad' && !seenMismatch;
    if (mark === 'bad') seenMismatch = true;
    return { input: m.input[i] ?? null, consumed: i < m.inPos, out, want, mark, firstMismatch };
  });
}
