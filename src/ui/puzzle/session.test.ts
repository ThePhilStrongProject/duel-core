import { describe, expect, it } from 'vitest';
import { disassemble } from '../../core/assembler.ts';
import { generatePuzzle } from '../../core/generator/puzzle.ts';
import { CYCLE_CAP } from '../../core/machine.ts';
import type { Op, Program } from '../../core/isa.ts';
import { HISTORY_LIMIT, type Session, createSession, current, reduce, runState, statusText } from './session.ts';

const EMPTY: Program = { instructions: [], labels: {} };
const TEST = { input: [3, -7], expected: [6, -14] };

function apply(s: Session, ...actions: Parameters<typeof reduce>[1][]): Session {
  return actions.reduce(reduce, s);
}

const insert = (op: Op) => ({ type: 'insert', op }) as const;
const text = (s: Session) => disassemble(s.program);

/** IN A / ADD A, A / OUT A / JMP 01 — built with palette clicks only. */
function doubler(): Session {
  return apply(createSession(EMPTY, TEST), insert('IN'), insert('ADD'), insert('OUT'), insert('JMP'));
}

describe('editing', () => {
  it('inserts at the end when nothing is selected, then selects the new line', () => {
    const s = apply(createSession(EMPTY, TEST), insert('IN'));
    expect(text(s)).toBe('IN A\n');
    expect(s.selected).toBe(0);
  });

  it('inserts after the selected line with default operands', () => {
    const s = apply(doubler(), { type: 'select', line: 0 }, insert('MOV'));
    expect(text(s)).toBe('L1: IN A\n    MOV A, 1\n    ADD A, A\n    OUT A\n    JMP L1\n');
    expect(s.selected).toBe(1);
  });

  it('select toggles off when the selected line is clicked again', () => {
    const s = apply(doubler(), { type: 'select', line: 1 }, { type: 'select', line: 1 });
    expect(s.selected).toBeNull();
  });

  it('deletes the selected line and keeps a sensible selection', () => {
    expect(doubler().selected).toBe(3);
    let s = apply(doubler(), { type: 'delete' });
    expect(s.program.instructions).toHaveLength(3);
    expect(s.selected).toBe(2);
    s = apply(s, { type: 'delete' }, { type: 'delete' }, { type: 'delete' });
    expect(s.program.instructions).toHaveLength(0);
    expect(s.selected).toBeNull();
    expect(apply(s, { type: 'delete' })).toBe(s);
  });

  it('moves the selected line and the selection follows; jumps follow their target', () => {
    const s = apply(doubler(), { type: 'select', line: 0 }, { type: 'moveDown' });
    expect(s.selected).toBe(1);
    expect(text(s)).toBe('    ADD A, A\nL1: IN A\n    OUT A\n    JMP L1\n');
    expect(apply(s, { type: 'moveUp' }).program).toEqual(doubler().program);
  });

  it('moving past either end does nothing', () => {
    const top = apply(doubler(), { type: 'select', line: 0 });
    expect(apply(top, { type: 'moveUp' })).toBe(top);
    const bottom = doubler();
    expect(bottom.selected).toBe(3);
    expect(apply(bottom, { type: 'moveDown' })).toBe(bottom);
  });

  it('drag moves a line to any position', () => {
    const s = apply(doubler(), { type: 'moveTo', from: 3, to: 0 });
    expect(s.program.instructions.map((i) => i.op)).toEqual(['JMP', 'IN', 'ADD', 'OUT']);
    expect(s.selected).toBe(0);
    expect(s.program.instructions[0]?.args[0]).toEqual({ kind: 'target', index: 1 });
  });

  it('clicking an operand cycles it', () => {
    let s = apply(doubler(), { type: 'cycleOperand', line: 1, slot: 1 });
    expect(text(s)).toContain('ADD A, B');
    s = apply(s, { type: 'cycleOperand', line: 3, slot: 0 });
    expect(s.program.instructions[3]?.args[0]).toEqual({ kind: 'target', index: 1 });
  });

  it('cycling past -1 opens number entry; confirming sets the value', () => {
    let s = doubler();
    for (let i = 0; i < 5; i++) s = reduce(s, { type: 'cycleOperand', line: 1, slot: 1 });
    expect(s.program.instructions[1]?.args[1]).toEqual({ kind: 'imm', value: -1 });
    expect(s.entry).toBeNull();
    s = reduce(s, { type: 'cycleOperand', line: 1, slot: 1 });
    expect(s.entry).toEqual({ line: 1, slot: 1, text: '-1' });
    s = apply(s, { type: 'entryAdjust', delta: 10 }, { type: 'entryAdjust', delta: -1 });
    expect(s.entry?.text).toBe('8');
    s = reduce(s, { type: 'entryConfirm' });
    expect(s.entry).toBeNull();
    expect(text(s)).toContain('ADD A, 8');
  });

  it('number entry accepts typing, clamps to the word range, and rejects junk', () => {
    let s = apply(doubler(), { type: 'openEntry', line: 1, slot: 1 });
    expect(s.entry?.text).toBe('0');
    s = apply(s, { type: 'entryText', text: '99999' }, { type: 'entryConfirm' });
    expect(s.program.instructions[1]?.args[1]).toEqual({ kind: 'imm', value: 32767 });
    s = apply(s, { type: 'openEntry', line: 1, slot: 1 }, { type: 'entryText', text: '1x' });
    expect(apply(s, { type: 'entryConfirm' }).entry).not.toBeNull();
    s = apply(s, { type: 'entryText', text: '-40000' }, { type: 'entryAdjust', delta: -10 });
    expect(s.entry?.text).toBe('-32768');
  });

  it('cancelling number entry changes nothing', () => {
    const before = doubler();
    const s = apply(before, { type: 'openEntry', line: 1, slot: 1 }, { type: 'entryText', text: '5' }, { type: 'entryCancel' });
    expect(s.program).toEqual(before.program);
    expect(s.entry).toBeNull();
  });

  it('number entry only opens on a source slot', () => {
    const s = doubler();
    expect(reduce(s, { type: 'openEntry', line: 1, slot: 0 })).toBe(s);
  });
});

describe('breakpoints', () => {
  it('toggle on and off', () => {
    const s = apply(doubler(), { type: 'toggleBreakpoint', line: 2 });
    expect(s.breakpoints).toEqual([2]);
    expect(apply(s, { type: 'toggleBreakpoint', line: 2 }).breakpoints).toEqual([]);
  });

  it('follow their line through insert, move and delete', () => {
    let s = apply(doubler(), { type: 'toggleBreakpoint', line: 2 }, { type: 'select', line: 0 }, insert('HALT'));
    expect(s.breakpoints).toEqual([3]);
    s = apply(s, { type: 'moveTo', from: 3, to: 0 });
    expect(s.breakpoints).toEqual([0]);
    expect(s.selected).toBe(0);
    s = apply(s, { type: 'delete' });
    expect(s.breakpoints).toEqual([]);
  });

  it('do not reset the machine', () => {
    const s = apply(doubler(), { type: 'step' }, { type: 'toggleBreakpoint', line: 2 });
    expect(current(s).cycles).toBe(1);
  });
});

describe('debugger', () => {
  it('steps and steps back through history', () => {
    let s = apply(doubler(), { type: 'step' }, { type: 'step' });
    expect(current(s).regs.A).toBe(6);
    expect(s.history).toHaveLength(3);
    s = reduce(s, { type: 'stepBack' });
    expect(current(s).regs.A).toBe(3);
    s = apply(s, { type: 'stepBack' }, { type: 'stepBack' });
    expect(current(s).cycles).toBe(0);
  });

  it('any edit resets the machine and stops running', () => {
    let s = apply(doubler(), { type: 'run' }, { type: 'tick' }, { type: 'tick' });
    expect(current(s).cycles).toBe(2);
    s = reduce(s, { type: 'cycleOperand', line: 1, slot: 1 });
    expect(current(s).cycles).toBe(0);
    expect(s.history).toHaveLength(1);
    expect(s.running).toBe(false);
  });

  it('reset returns to the start and keeps the program', () => {
    const s = apply(doubler(), { type: 'step' }, { type: 'step' }, { type: 'reset' });
    expect(current(s).cycles).toBe(0);
    expect(s.program).toEqual(doubler().program);
  });

  it('run stops when it halts', () => {
    let s = apply(doubler(), { type: 'run' });
    for (let i = 0; i < 20; i++) s = reduce(s, { type: 'tick' });
    expect(s.running).toBe(false);
    expect(current(s).status).toBe('halted');
    expect(current(s).cycles).toBe(9);
  });

  it('run pauses when the next instruction is a breakpoint, and can resume past it', () => {
    let s = apply(doubler(), { type: 'toggleBreakpoint', line: 2 }, { type: 'run' });
    for (let i = 0; i < 5; i++) s = reduce(s, { type: 'tick' });
    expect(s.running).toBe(false);
    expect(current(s).pc).toBe(2);
    expect(current(s).cycles).toBe(2);
    s = apply(s, { type: 'run' }, { type: 'tick' });
    expect(current(s).pc).toBe(3);
    expect(s.running).toBe(true);
  });

  it('pause stops running; ticks while paused do nothing', () => {
    const s = apply(doubler(), { type: 'run' }, { type: 'pause' });
    expect(s.running).toBe(false);
    expect(reduce(s, { type: 'tick' })).toBe(s);
  });

  it('stepping or running a halted machine does nothing', () => {
    let s = apply(doubler(), { type: 'run' });
    for (let i = 0; i < 20; i++) s = reduce(s, { type: 'tick' });
    expect(reduce(s, { type: 'step' })).toBe(s);
    expect(reduce(s, { type: 'run' })).toBe(s);
  });

  it('stops at the cycle cap and reports a timeout', () => {
    let s = apply(createSession(EMPTY, TEST), insert('JMP'));
    s = { ...s, history: [{ ...current(s), cycles: CYCLE_CAP - 1 }] };
    s = apply(s, { type: 'run' }, { type: 'tick' }, { type: 'tick' });
    expect(current(s).cycles).toBe(CYCLE_CAP);
    expect(s.running).toBe(false);
    expect(statusText(s)).toMatch(/timeout/i);
    expect(reduce(s, { type: 'step' })).toBe(s);
  });

  it(`keeps at most ${HISTORY_LIMIT} states`, () => {
    let s = apply(createSession(EMPTY, TEST), insert('JMP'));
    for (let i = 0; i < HISTORY_LIMIT + 50; i++) s = reduce(s, { type: 'step' });
    expect(s.history).toHaveLength(HISTORY_LIMIT);
    expect(current(s).cycles).toBe(HISTORY_LIMIT + 50);
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) s = reduce(s, { type: 'stepBack' });
    expect(current(s).cycles).toBe(51);
  });

  it('runState and statusText describe the machine', () => {
    let s = doubler();
    expect(runState(s)).toBe('paused');
    expect(statusText(s)).toBe('Paused');
    s = reduce(s, { type: 'run' });
    expect(runState(s)).toBe('running');
    expect(statusText(s)).toBe('Running');
    for (let i = 0; i < 20; i++) s = reduce(s, { type: 'tick' });
    expect(runState(s)).toBe('halted');
    expect(statusText(s)).toBe('Passes example: now run without debugger');
  });

  it('a halted wrong answer says what went wrong', () => {
    let s = apply(createSession(EMPTY, TEST), insert('IN'), insert('OUT'), insert('JMP'));
    for (let i = 0; i < 20; i++) s = reduce(s, { type: 'step' });
    expect(statusText(s)).toBe('Halted: output 1 should be 6, got 3');
  });

  it('loading a new example resets to it', () => {
    const s = reduce(apply(doubler(), { type: 'step' }), { type: 'loadExample', test: { input: [1], expected: [2] } });
    expect(current(s).input).toEqual([1]);
    expect(current(s).cycles).toBe(0);
    expect(s.expected).toEqual([2]);
  });
});

describe('done-when: level 1 from an empty program, with clicks only', () => {
  it('solves the campaign level 1 puzzle and passes its example', () => {
    const puzzle = generatePuzzle({ level: 1 });
    expect(puzzle.recipe.maps[0]).toEqual({ kind: 'add', k: 8 });
    let s = createSession(EMPTY, puzzle.example);
    // Palette: IN, ADD, OUT, JMP (JMP defaults to line 1).
    s = apply(s, insert('IN'), insert('ADD'), insert('OUT'), insert('JMP'));
    // ADD A, [A] -> click the source field until number entry opens, then +10 -1 -1.
    while (s.entry === null) s = reduce(s, { type: 'cycleOperand', line: 1, slot: 1 });
    s = apply(
      s,
      { type: 'entryText', text: '0' },
      { type: 'entryAdjust', delta: 10 },
      { type: 'entryAdjust', delta: -1 },
      { type: 'entryAdjust', delta: -1 },
      { type: 'entryConfirm' },
    );
    expect(text(s)).toBe('L1: IN A\n    ADD A, 8\n    OUT A\n    JMP L1\n');
    s = reduce(s, { type: 'run' });
    while (s.running) s = reduce(s, { type: 'tick' });
    expect(current(s).output).toEqual(puzzle.example.expected);
    expect(statusText(s)).toBe('Passes example: now run without debugger');
  });
});

describe('failed submission', () => {
  const failing = { input: [5], expected: [10] };

  it('loads the failing test as the example and explains why in the status', () => {
    let s = apply(doubler(), { type: 'step' });
    s = reduce(s, { type: 'submitFailed', test: failing, notice: 'Failed test 7/21: output 1 should be 10, got 5' });
    expect(current(s).input).toEqual([5]);
    expect(current(s).cycles).toBe(0);
    expect(s.expected).toEqual([10]);
    expect(statusText(s)).toBe('Failed test 7/21: output 1 should be 10, got 5');
  });

  it('the notice gives way to the normal status once the machine moves, and returns on reset', () => {
    let s = reduce(doubler(), { type: 'submitFailed', test: failing, notice: 'Failed' });
    s = reduce(s, { type: 'step' });
    expect(statusText(s)).toBe('Paused');
    s = reduce(s, { type: 'reset' });
    expect(statusText(s)).toBe('Failed');
  });

  it('an edit clears the notice', () => {
    let s = reduce(doubler(), { type: 'submitFailed', test: failing, notice: 'Failed' });
    s = reduce(s, { type: 'cycleOperand', line: 1, slot: 1 });
    expect(s.notice).toBeNull();
    expect(statusText(s)).toBe('Paused');
  });
});

describe('text view', () => {
  it('replacing the program resets the machine, keeps breakpoints that still exist, and clears selection', () => {
    let s = apply(doubler(), { type: 'toggleBreakpoint', line: 1 }, { type: 'toggleBreakpoint', line: 3 }, { type: 'step' });
    const short: Program = { instructions: doubler().program.instructions.slice(0, 2), labels: {} };
    s = reduce(s, { type: 'setProgram', program: short });
    expect(s.program).toEqual(short);
    expect(s.breakpoints).toEqual([1]);
    expect(s.selected).toBeNull();
    expect(current(s).cycles).toBe(0);
  });
});

describe('source fields always reach the registers', () => {
  /** Click a field until it shows `want`, closing number entry with Cancel. Fails after 20 clicks. */
  function clickUntil(s: Session, line: number, slot: number, want: string): Session {
    for (let i = 0; i < 20; i++) {
      if (text(s).split('\n')[line]?.includes(want)) return s;
      s = reduce(s, { type: 'cycleOperand', line, slot });
      if (s.entry) s = reduce(s, { type: 'entryCancel' });
    }
    throw new Error(`never reached ${want}: ${text(s)}`);
  }

  it('SUB starts at a number, and clicking alone reaches SUB A, B', () => {
    let s = apply(createSession(EMPTY, TEST), insert('SUB'));
    expect(text(s)).toBe('SUB A, 1\n');
    s = clickUntil(s, 0, 1, 'SUB A, B');
    expect(text(s)).toBe('SUB A, B\n');
  });

  it('after number entry closes, the next click on that field wraps to A', () => {
    let s = apply(createSession(EMPTY, TEST), insert('MOV'));
    s = apply(s, { type: 'openEntry', line: 0, slot: 1 }, { type: 'entryText', text: '-1' }, { type: 'entryConfirm' });
    s = reduce(s, { type: 'cycleOperand', line: 0, slot: 1 });
    expect(s.entry).toBeNull();
    expect(text(s)).toBe('MOV A, A\n');
  });

  it('the number box can set a register directly', () => {
    let s = apply(createSession(EMPTY, TEST), insert('SUB'), { type: 'openEntry', line: 0, slot: 1 });
    s = reduce(s, { type: 'entryRegister', reg: 'B' });
    expect(s.entry).toBeNull();
    expect(text(s)).toBe('SUB A, B\n');
  });
});

describe('opening notice', () => {
  it('a session can start with a notice, shown until the machine moves or the program changes', () => {
    let s = createSession(doubler().program, TEST, 'Loaded your best program');
    expect(statusText(s)).toBe('Loaded your best program');
    s = reduce(s, { type: 'select', line: 0 });
    expect(statusText(s)).toBe('Loaded your best program');
    s = reduce(s, { type: 'delete' });
    expect(statusText(s)).toBe('Paused');
  });
});

