import { describe, expect, it } from 'vitest';
import { assemble } from '../../core/assembler.ts';
import type { Program } from '../../core/isa.ts';
import { initialMachine, step } from '../../core/machine.ts';
import { formatWord, machineArt, tapeRows } from './machineArt.ts';

function asm(text: string): Program {
  const r = assemble(text);
  if ('errors' in r) throw new Error(JSON.stringify(r.errors));
  return r.program;
}

const DOUBLE = asm('loop: IN A\nADD A, A\nOUT A\nJMP loop');

describe('formatWord', () => {
  it.each([
    [0, ' 00000'],
    [3, ' 00003'],
    [-14, '-00014'],
    [32767, ' 32767'],
    [-32768, '-32768'],
  ])('%i -> %j', (v, s) => expect(formatWord(v)).toBe(s));
});

describe('machineArt', () => {
  it('draws the block diagram with IN active before the first step', () => {
    const art = machineArt(initialMachine([3]), DOUBLE, 'paused');
    expect(art).toBe(
      [
        '  CLOCK [0000]   PAUSED',
        '',
        '  +------+      +----------+      +---------+      +------+',
        '  |  IN  |=====>| A  00000 |----->|   ALU   |----->| OUT  |',
        '  +------+      +----------+      |   ---   |      +------+',
        '                | B  00000 |      +---------+',
        '                +----------+',
        '',
        '  NEXT: IN A',
      ].join('\n'),
    );
  });

  it('highlights the ALU path and shows the operation', () => {
    const m = step(initialMachine([3]), DOUBLE);
    const lines = machineArt(m, DOUBLE, 'running').split('\n');
    expect(lines[0]).toBe('  CLOCK [0001]   RUNNING');
    expect(lines[3]).toBe('  |  IN  |----->| A  00003 |=====>|   ALU   |----->| OUT  |');
    expect(lines[4]).toBe('  +------+      +----------+      | ADD A,A |      +------+');
    expect(lines[8]).toBe('  NEXT: ADD A, A');
  });

  it('highlights the OUT path', () => {
    const m = step(step(initialMachine([3]), DOUBLE), DOUBLE);
    expect(machineArt(m, DOUBLE, 'paused').split('\n')[3]).toBe(
      '  |  IN  |----->| A  00006 |----->|   ALU   |=====>| OUT  |',
    );
  });

  it('keeps every line the same width for long operations and extreme values', () => {
    const p = asm('MOV B, -32768\nSUB A, -32768');
    const m = step(step(initialMachine([]), p), p);
    const art = machineArt({ ...m, pc: 1, status: 'running', haltReason: null }, p, 'paused').split('\n');
    expect(art[4]).toBe('  +------+      +----------+      |SUB A,-32|      +------+');
    expect(art[5]).toBe('                | B -32768 |      +---------+');
  });

  it('shows END and HALTED once halted', () => {
    let m = initialMachine([]);
    m = step(m, DOUBLE);
    const lines = machineArt(m, DOUBLE, 'halted').split('\n');
    expect(lines[0]).toBe('  CLOCK [0001]   HALTED');
    expect(lines[3]).toBe('  |  IN  |----->| A  00000 |----->|   ALU   |----->| OUT  |');
    expect(lines[8]).toBe('  NEXT: END');
  });

  it('shows END for an empty program', () => {
    expect(machineArt(initialMachine([]), { instructions: [], labels: {} }, 'paused')).toContain('NEXT: END');
  });
});

describe('tapeRows', () => {
  it('lines up IN, OUT and WANT by index and marks consumed inputs', () => {
    let m = initialMachine([3, -7]);
    for (let i = 0; i < 4; i++) m = step(m, DOUBLE);
    expect(tapeRows(m, [6, -14])).toEqual([
      { input: 3, consumed: true, out: 6, want: 6, mark: 'ok', firstMismatch: false },
      { input: -7, consumed: false, out: null, want: -14, mark: null, firstMismatch: false },
    ]);
  });

  it('marks mismatches and highlights only the first', () => {
    const m = { ...initialMachine([1, 2, 3]), inPos: 3, output: [1, 9, 8, 7] };
    const rows = tapeRows(m, [1, 2, 3]);
    expect(rows.map((r) => r.mark)).toEqual(['ok', 'bad', 'bad', 'bad']);
    expect(rows.map((r) => r.firstMismatch)).toEqual([false, true, false, false]);
    expect(rows[3]).toMatchObject({ input: null, want: null, out: 7 });
  });

  it('covers the longest of the three columns', () => {
    const m = initialMachine([1, 2, 3, 0]);
    expect(tapeRows(m, [6])).toHaveLength(4);
    expect(tapeRows(initialMachine([]), [1, 2])).toHaveLength(2);
  });
});
