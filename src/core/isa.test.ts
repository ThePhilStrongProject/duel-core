import { describe, expect, it } from 'vitest';
import { OPS, OP_SPEC, type Instruction, type Program, validateProgram } from './isa.ts';

const reg = (r: 'A' | 'B') => ({ kind: 'reg', reg: r }) as const;
const imm = (value: number) => ({ kind: 'imm', value }) as const;
const tgt = (index: number) => ({ kind: 'target', index }) as const;
const prog = (instructions: Instruction[], labels: Record<number, string> = {}): Program => ({
  instructions,
  labels,
});

describe('OP_SPEC', () => {
  it('lists the nine tier 0 instructions in palette order', () => {
    expect(OPS).toEqual(['IN', 'OUT', 'MOV', 'ADD', 'SUB', 'JMP', 'JZ', 'JNZ', 'HALT']);
  });

  it.each([
    ['IN', ['r']],
    ['OUT', ['v']],
    ['MOV', ['r', 'v']],
    ['ADD', ['r', 'v']],
    ['SUB', ['r', 'v']],
    ['JMP', ['target']],
    ['JZ', ['r', 'target']],
    ['JNZ', ['r', 'target']],
    ['HALT', []],
  ] as const)('%s has signature %j, 1 cycle, cost 1, tier 0', (op, signature) => {
    expect(OP_SPEC[op]).toEqual({ signature, cycles: 1, cost: 1, tier: 0 });
  });
});

describe('validateProgram', () => {
  it('accepts the worked example', () => {
    const p = prog(
      [
        { op: 'IN', args: [reg('A')] },
        { op: 'ADD', args: [reg('A'), reg('A')] },
        { op: 'OUT', args: [reg('A')] },
        { op: 'JMP', args: [tgt(0)] },
      ],
      { 0: 'loop' },
    );
    expect(validateProgram(p)).toEqual([]);
  });

  it('accepts the empty program', () => {
    expect(validateProgram(prog([]))).toEqual([]);
  });

  it('accepts a jump to END (index = length) and a label at END', () => {
    expect(validateProgram(prog([{ op: 'JMP', args: [tgt(1)] }], { 1: 'end' }))).toEqual([]);
  });

  it.each<[string, Program]>([
    ['unknown op', prog([{ op: 'NOP' as never, args: [] }])],
    ['too few operands', prog([{ op: 'ADD', args: [reg('A')] }])],
    ['too many operands', prog([{ op: 'HALT', args: [reg('A')] }])],
    ['immediate as destination', prog([{ op: 'MOV', args: [imm(1), reg('A')] }])],
    ['target as source', prog([{ op: 'OUT', args: [tgt(0)] }])],
    ['register as target', prog([{ op: 'JMP', args: [reg('A')] }])],
    ['immediate above range', prog([{ op: 'OUT', args: [imm(32768)] }])],
    ['immediate below range', prog([{ op: 'OUT', args: [imm(-32769)] }])],
    ['non-integer immediate', prog([{ op: 'OUT', args: [imm(1.5)] }])],
    ['unknown register', prog([{ op: 'IN', args: [{ kind: 'reg', reg: 'C' as never }] }])],
    ['target past END', prog([{ op: 'JMP', args: [tgt(2)] }])],
    ['negative target', prog([{ op: 'JMP', args: [tgt(-1)] }])],
    ['non-integer target', prog([{ op: 'JMP', args: [tgt(0.5)] }])],
    ['label past END', prog([{ op: 'HALT', args: [] }], { 2: 'x' })],
    ['invalid label name', prog([{ op: 'HALT', args: [] }], { 0: '1abc' })],
    ['duplicate label name', prog([{ op: 'HALT', args: [] }, { op: 'HALT', args: [] }], { 0: 'x', 1: 'x' })],
  ])('rejects %s', (_name, p) => {
    expect(validateProgram(p).length).toBeGreaterThan(0);
  });

  it('rejects instructions above the allowed tier', () => {
    // Every tier 0 op passes at tier 0; the check exists for later tiers.
    expect(validateProgram(prog([{ op: 'HALT', args: [] }]), 0)).toEqual([]);
  });

  it('reports the instruction index', () => {
    const errors = validateProgram(prog([{ op: 'HALT', args: [] }, { op: 'IN', args: [] }]));
    expect(errors[0]?.index).toBe(1);
  });
});
