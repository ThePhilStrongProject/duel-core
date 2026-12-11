import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { type AssembleError, assemble, disassemble } from './assembler.ts';
import type { Program } from './isa.ts';
import {
  arbFullyLabelledProgram,
  arbPartlyLabelledProgram,
  arbProgram,
  targetIndices,
} from './testing/arbitraries.ts';

const A = { kind: 'reg', reg: 'A' } as const;
const B = { kind: 'reg', reg: 'B' } as const;
const imm = (value: number) => ({ kind: 'imm', value }) as const;
const tgt = (index: number) => ({ kind: 'target', index }) as const;

function ok(text: string): Program {
  const r = assemble(text);
  if ('errors' in r) throw new Error(`unexpected errors: ${JSON.stringify(r.errors)}`);
  return r.program;
}

function errs(text: string): AssembleError[] {
  const r = assemble(text);
  if (!('errors' in r)) throw new Error('expected errors');
  return r.errors;
}

const WORKED = `
loop: IN  A
      ADD A, A
      OUT A
      JMP loop
`;

describe('assemble', () => {
  it('assembles the worked example', () => {
    expect(ok(WORKED)).toEqual({
      instructions: [
        { op: 'IN', args: [A] },
        { op: 'ADD', args: [A, A] },
        { op: 'OUT', args: [A] },
        { op: 'JMP', args: [tgt(0)] },
      ],
      labels: { 0: 'loop' },
    });
  });

  it('assembles every op', () => {
    const p = ok(`
      top: IN B
      OUT -5
      MOV A, 32767
      ADD B, -32768
      SUB A, B
      JZ A, top
      JNZ B, top
      JMP top
      HALT
    `);
    expect(p.instructions).toEqual([
      { op: 'IN', args: [B] },
      { op: 'OUT', args: [imm(-5)] },
      { op: 'MOV', args: [A, imm(32767)] },
      { op: 'ADD', args: [B, imm(-32768)] },
      { op: 'SUB', args: [A, B] },
      { op: 'JZ', args: [A, tgt(0)] },
      { op: 'JNZ', args: [B, tgt(0)] },
      { op: 'JMP', args: [tgt(0)] },
      { op: 'HALT', args: [] },
    ]);
  });

  it('ignores case for ops and registers, not labels', () => {
    const p = ok('Loop: in a\n mov B, a\n jmp Loop');
    expect(p.instructions[0]).toEqual({ op: 'IN', args: [A] });
    expect(p.instructions[1]).toEqual({ op: 'MOV', args: [B, A] });
    expect(p.labels).toEqual({ 0: 'Loop' });
    expect(errs('Loop: IN A\nJMP loop')[0]?.message).toMatch(/unknown label/i);
  });

  it('allows free whitespace, blank lines and comments', () => {
    const p = ok('; header\n\n  ADD\tA ,  B   ; add them\n;\nOUT A;x');
    expect(p.instructions).toEqual([
      { op: 'ADD', args: [A, B] },
      { op: 'OUT', args: [A] },
    ]);
  });

  it('a standalone label refers to the next instruction', () => {
    const p = ok('IN A\nnext:\n\n; comment\nOUT A\nJMP next');
    expect(p.labels).toEqual({ 1: 'next' });
    expect(p.instructions[2]).toEqual({ op: 'JMP', args: [tgt(1)] });
  });

  it('a label at the end refers to END', () => {
    const p = ok('JZ A, done\nOUT A\ndone:');
    expect(p.labels).toEqual({ 2: 'done' });
    expect(p.instructions[0]).toEqual({ op: 'JZ', args: [A, tgt(2)] });
  });

  it('allows forward references', () => {
    expect(ok('JMP end\nHALT\nend: OUT 1').instructions[0]).toEqual({ op: 'JMP', args: [tgt(2)] });
  });

  it('accepts the empty text', () => {
    expect(ok('')).toEqual({ instructions: [], labels: {} });
  });

  it('accepts Windows line endings', () => {
    expect(ok('IN A\r\nOUT A\r\n').instructions.length).toBe(2);
  });

  describe('errors carry line and column', () => {
    it.each<[string, string, number, number, RegExp]>([
      ['unknown op', 'IN A\n  NOP', 2, 3, /unknown op/i],
      ['too few operands', 'ADD A', 1, 1, /operand/i],
      ['too many operands', 'HALT A', 1, 1, /operand/i],
      ['missing operand between commas', 'ADD A,,B', 1, 7, /missing operand/i],
      ['immediate as destination', 'MOV 1, A', 1, 5, /register/i],
      ['label as source', 'x: OUT x', 1, 8, /register or number/i],
      ['register as jump target', 'JMP A', 1, 5, /unknown label/i],
      ['number as jump target', 'JMP 0', 1, 5, /label/i],
      ['immediate above range', 'OUT 32768', 1, 5, /range/i],
      ['immediate below range', 'OUT -32769', 1, 5, /range/i],
      ['unknown label', 'JMP nowhere', 1, 5, /unknown label/i],
      ['duplicate label', 'x: IN A\nx: OUT A', 2, 1, /duplicate label/i],
      ['two labels on one line', 'a: b: IN A', 1, 4, /already has a label/i],
      ['two labels for one instruction', 'a:\nb: IN A', 2, 1, /already has a label/i],
      ['two labels at END', 'IN A\na:\nb:', 3, 1, /already has a label/i],
      ['operands without a comma', 'ADD A B', 1, 5, /operand/i],
      ['bad label syntax', '1x: IN A', 1, 1, /unknown op|invalid/i],
    ])('%s', (_name, text, line, col, message) => {
      const [e] = errs(text);
      expect(e).toBeDefined();
      expect(e?.message).toMatch(message);
      expect({ line: e?.line, col: e?.col }).toEqual({ line, col });
    });

    it('reports every bad line, not just the first', () => {
      expect(errs('NOP\nIN A\nFOO\nJMP x').map((e) => e.line)).toEqual([1, 3, 4]);
    });
  });
});

describe('disassemble', () => {
  it('prints the worked example', () => {
    const p = ok(WORKED);
    expect(disassemble(p)).toBe('loop: IN A\n      ADD A, A\n      OUT A\n      JMP loop\n');
  });

  it('prints with no labels and no indent when nothing is a target', () => {
    const p: Program = { instructions: [{ op: 'OUT', args: [imm(-3)] }, { op: 'HALT', args: [] }], labels: {} };
    expect(disassemble(p)).toBe('OUT -3\nHALT\n');
  });

  it('prints the empty program as the empty string', () => {
    expect(disassemble({ instructions: [], labels: {} })).toBe('');
  });

  it('generates L1, L2, ... in program order for unnamed targets', () => {
    const p: Program = {
      instructions: [
        { op: 'JMP', args: [tgt(2)] },
        { op: 'JZ', args: [A, tgt(0)] },
        { op: 'JNZ', args: [B, tgt(3)] },
      ],
      labels: {},
    };
    expect(disassemble(p)).toBe('L1: JMP L2\n    JZ A, L1\nL2: JNZ B, L3\nL3:\n');
  });

  it('skips generated names already in use', () => {
    const p: Program = {
      instructions: [
        { op: 'JMP', args: [tgt(1)] },
        { op: 'JMP', args: [tgt(0)] },
      ],
      labels: { 1: 'L1' },
    };
    expect(disassemble(p)).toBe('L2: JMP L1\nL1: JMP L2\n');
  });

  it('keeps names on lines that are not targets', () => {
    const p: Program = { instructions: [{ op: 'HALT', args: [] }], labels: { 0: 'start' } };
    expect(disassemble(p)).toBe('start: HALT\n');
  });
});

describe('round trip (properties)', () => {
  it('assemble(disassemble(p)) equals p when every target is named', () => {
    fc.assert(
      fc.property(arbFullyLabelledProgram(), (p) => {
        expect(assemble(disassemble(p))).toEqual({ program: p });
      }),
      { numRuns: 1000 },
    );
  });

  it('assemble(disassemble(p)) keeps the instructions and names of any program', () => {
    fc.assert(
      fc.property(arbPartlyLabelledProgram(), (p) => {
        const back = ok(disassemble(p));
        expect(back.instructions).toEqual(p.instructions);
        for (const [k, name] of Object.entries(p.labels)) expect(back.labels[Number(k)]).toBe(name);
        const named = new Set([...Object.keys(p.labels).map(Number), ...targetIndices(p.instructions)]);
        expect(new Set(Object.keys(back.labels).map(Number))).toEqual(named);
      }),
      { numRuns: 1000 },
    );
  });

  it('disassembly is stable after one round trip', () => {
    fc.assert(
      fc.property(arbProgram(), (p) => {
        const text = disassemble(p);
        expect(disassemble(ok(text))).toBe(text);
      }),
      { numRuns: 500 },
    );
  });
});
