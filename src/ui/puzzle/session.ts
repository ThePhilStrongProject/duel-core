/**
 * Editor and debugger state for the puzzle screen, as a pure reducer.
 * The machine only ever changes through core `step`; the UI never
 * mutates machine state (CLAUDE.md).
 */
import { defaultInstruction, insertAfter, move, remove, setOperand } from '../../core/edit.ts';
import { OP_SPEC, type Op, type Operand, type Program, type Reg } from '../../core/isa.ts';
import { CYCLE_CAP, type Machine, initialMachine, step } from '../../core/machine.ts';
import { compareOutput } from '../../core/score.ts';
import { WORD_MAX, WORD_MIN } from '../../core/word.ts';
import { describeFailure } from '../format.ts';
import { nextOperand } from './operandCycle.ts';
import type { RunState } from './machineArt.ts';

export const HISTORY_LIMIT = 10_000;

export interface NumberEntry {
  line: number;
  slot: number;
  /** What the player has typed (may be invalid until confirmed). */
  text: string;
}

export interface Session {
  program: Program;
  selected: number | null;
  /** Lines with a breakpoint, ascending. */
  breakpoints: number[];
  /** Machine states, oldest first; the last is the current one. Never empty. */
  history: Machine[];
  running: boolean;
  input: number[];
  expected: number[];
  entry: NumberEntry | null;
  /** Why the last submission failed; shown while the machine is at the start of the example. */
  notice: string | null;
  /**
   * The field whose number entry just closed. Its next click wraps to A, so
   * the source cycle always comes round to the registers.
   */
  wrapNext: { line: number; slot: number } | null;
}

export type Action =
  | { type: 'select'; line: number }
  | { type: 'insert'; op: Op }
  | { type: 'delete' }
  | { type: 'moveUp' }
  | { type: 'moveDown' }
  | { type: 'moveTo'; from: number; to: number }
  | { type: 'cycleOperand'; line: number; slot: number }
  | { type: 'openEntry'; line: number; slot: number }
  | { type: 'entryText'; text: string }
  | { type: 'entryAdjust'; delta: number }
  | { type: 'entryConfirm' }
  | { type: 'entryCancel' }
  | { type: 'entryRegister'; reg: Reg }
  | { type: 'toggleBreakpoint'; line: number }
  | { type: 'step' }
  | { type: 'stepBack' }
  | { type: 'run' }
  | { type: 'pause' }
  | { type: 'tick' }
  | { type: 'reset' }
  | { type: 'loadExample'; test: { input: number[]; expected: number[] } }
  | { type: 'setProgram'; program: Program }
  | { type: 'submitFailed'; test: { input: number[]; expected: number[] }; notice: string };

export function createSession(
  program: Program,
  test: { input: number[]; expected: number[] },
  notice: string | null = null,
): Session {
  return {
    program,
    selected: null,
    breakpoints: [],
    history: [initialMachine(test.input)],
    running: false,
    input: [...test.input],
    expected: [...test.expected],
    entry: null,
    notice,
    wrapNext: null,
  };
}

export function current(s: Session): Machine {
  return s.history[s.history.length - 1] as Machine;
}

const atCap = (m: Machine) => m.status === 'running' && m.cycles >= CYCLE_CAP;

export function runState(s: Session): RunState {
  if (s.running) return 'running';
  return current(s).status === 'halted' ? 'halted' : 'paused';
}

export function passesExample(s: Session): boolean {
  const m = current(s);
  return m.status === 'halted' && compareOutput(s.expected, m.output) === null;
}

export function statusText(s: Session): string {
  if (s.running) return 'Running';
  const m = current(s);
  if (s.notice !== null && s.history.length === 1) return s.notice;
  if (atCap(m)) return `Timeout: ${CYCLE_CAP.toLocaleString('en-GB')} cycles without halting`;
  if (m.status !== 'halted') return 'Paused';
  const failure = compareOutput(s.expected, m.output);
  return failure === null ? 'Passes example: now run without debugger' : `Halted: ${describeFailure(failure)}`;
}

/** After any program edit: back to the start of the example, not running. */
function edited(s: Session, program: Program, selected: number | null, breakpoints: number[]): Session {
  return {
    ...s,
    program,
    selected,
    breakpoints: [...new Set(breakpoints)].sort((a, b) => a - b),
    history: [initialMachine(s.input)],
    running: false,
    entry: null,
    notice: null,
    wrapNext: null,
  };
}

function pushState(s: Session, m: Machine): Session {
  const history = s.history.length >= HISTORY_LIMIT ? [...s.history.slice(1), m] : [...s.history, m];
  return { ...s, history };
}

const clampWord = (v: number) => Math.min(WORD_MAX, Math.max(WORD_MIN, v));

function parseEntry(text: string): number | null {
  const t = text.trim();
  if (!/^-?\d+$/.test(t)) return null;
  const v = Number(t);
  return v === 0 ? 0 : clampWord(v);
}

/** Map breakpoints through a line move (old index -> new index). */
function movedIndex(i: number, from: number, to: number): number {
  if (i === from) return to;
  if (from < to && i > from && i <= to) return i - 1;
  if (from > to && i >= to && i < from) return i + 1;
  return i;
}

function moveLine(s: Session, from: number, to: number): Session {
  const n = s.program.instructions.length;
  if (from < 0 || from >= n || to < 0 || to >= n || from === to) return s;
  return edited(
    s,
    move(s.program, from, to),
    to,
    s.breakpoints.map((b) => movedIndex(b, from, to)),
  );
}

export function reduce(s: Session, a: Action): Session {
  const n = s.program.instructions.length;
  switch (a.type) {
    case 'select':
      if (a.line < 0 || a.line >= n) return s;
      return { ...s, selected: s.selected === a.line ? null : a.line, entry: null };

    case 'insert': {
      const after = s.selected;
      const at = after === null ? n : after + 1;
      return edited(
        s,
        insertAfter(s.program, after, defaultInstruction(a.op)),
        at,
        s.breakpoints.map((b) => (b >= at ? b + 1 : b)),
      );
    }

    case 'delete': {
      const k = s.selected;
      if (k === null) return s;
      const program = remove(s.program, k);
      const len = program.instructions.length;
      return edited(
        s,
        program,
        len === 0 ? null : Math.min(k, len - 1),
        s.breakpoints.filter((b) => b !== k).map((b) => (b > k ? b - 1 : b)),
      );
    }

    case 'moveUp':
      return s.selected === null ? s : moveLine(s, s.selected, s.selected - 1);

    case 'moveDown':
      return s.selected === null ? s : moveLine(s, s.selected, s.selected + 1);

    case 'moveTo':
      return moveLine(s, a.from, a.to);

    case 'cycleOperand': {
      const ins = s.program.instructions[a.line];
      const kind = ins ? OP_SPEC[ins.op].signature[a.slot] : undefined;
      const cur = ins?.args[a.slot];
      if (!ins || kind === undefined || cur === undefined) return s;
      const wrap = s.wrapNext?.line === a.line && s.wrapNext.slot === a.slot;
      const next: Operand | 'entry' = wrap ? { kind: 'reg', reg: 'A' } : nextOperand(kind, cur, n);
      if (next === 'entry') return reduce(s, { type: 'openEntry', line: a.line, slot: a.slot });
      return edited(s, setOperand(s.program, a.line, a.slot, next), a.line, s.breakpoints);
    }

    case 'openEntry': {
      const ins = s.program.instructions[a.line];
      if (!ins || OP_SPEC[ins.op].signature[a.slot] !== 'v') return s;
      const cur = ins.args[a.slot];
      const text = cur?.kind === 'imm' ? String(cur.value) : '0';
      return { ...s, selected: a.line, running: false, entry: { line: a.line, slot: a.slot, text } };
    }

    case 'entryText':
      return s.entry ? { ...s, entry: { ...s.entry, text: a.text } } : s;

    case 'entryAdjust': {
      if (!s.entry) return s;
      const v = clampWord((parseEntry(s.entry.text) ?? 0) + a.delta);
      return { ...s, entry: { ...s.entry, text: String(v) } };
    }

    case 'entryConfirm': {
      const e = s.entry;
      const value = e ? parseEntry(e.text) : null;
      if (!e || value === null) return s;
      return {
        ...edited(s, setOperand(s.program, e.line, e.slot, { kind: 'imm', value }), e.line, s.breakpoints),
        wrapNext: { line: e.line, slot: e.slot },
      };
    }

    case 'entryCancel':
      return s.entry ? { ...s, entry: null, wrapNext: { line: s.entry.line, slot: s.entry.slot } } : s;

    case 'entryRegister': {
      const e = s.entry;
      if (!e) return s;
      return edited(s, setOperand(s.program, e.line, e.slot, { kind: 'reg', reg: a.reg }), e.line, s.breakpoints);
    }

    case 'toggleBreakpoint':
      if (a.line < 0 || a.line >= n) return s;
      return {
        ...s,
        breakpoints: s.breakpoints.includes(a.line)
          ? s.breakpoints.filter((b) => b !== a.line)
          : [...s.breakpoints, a.line].sort((x, y) => x - y),
      };

    case 'step': {
      const m = current(s);
      if (m.status === 'halted' || atCap(m)) return s;
      return { ...pushState(s, step(m, s.program)), running: false };
    }

    case 'stepBack':
      if (s.history.length <= 1) return s.running ? { ...s, running: false } : s;
      return { ...s, history: s.history.slice(0, -1), running: false };

    case 'run': {
      const m = current(s);
      if (s.running || m.status === 'halted' || atCap(m)) return s;
      return { ...s, running: true, entry: null };
    }

    case 'pause':
      return s.running ? { ...s, running: false } : s;

    case 'tick': {
      if (!s.running) return s;
      const before = current(s);
      if (before.status === 'halted' || atCap(before)) return { ...s, running: false };
      const m = step(before, s.program);
      const stop = m.status === 'halted' || atCap(m) || s.breakpoints.includes(m.pc);
      return { ...pushState(s, m), running: !stop };
    }

    case 'reset':
      return { ...s, history: [initialMachine(s.input)], running: false };

    case 'loadExample':
      return {
        ...s,
        input: [...a.test.input],
        expected: [...a.test.expected],
        history: [initialMachine(a.test.input)],
        running: false,
      };

    case 'setProgram': {
      const len = a.program.instructions.length;
      return edited(s, a.program, null, s.breakpoints.filter((b) => b < len));
    }

    case 'submitFailed':
      return { ...reduce(s, { type: 'loadExample', test: a.test }), entry: null, notice: a.notice };
  }
}

/** Type guard used by the program pane to show a field as a number. */
export function isImmediate(o: Operand | undefined): o is { kind: 'imm'; value: number } {
  return o?.kind === 'imm';
}
