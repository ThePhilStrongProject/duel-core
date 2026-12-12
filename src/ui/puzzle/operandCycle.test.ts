import { describe, expect, it } from 'vitest';
import type { Operand } from '../../core/isa.ts';
import { nextOperand } from './operandCycle.ts';

const A: Operand = { kind: 'reg', reg: 'A' };
const B: Operand = { kind: 'reg', reg: 'B' };
const imm = (value: number): Operand => ({ kind: 'imm', value });
const tgt = (index: number): Operand => ({ kind: 'target', index });

describe('nextOperand', () => {
  it('registers cycle A, B', () => {
    expect(nextOperand('r', A, 3)).toEqual(B);
    expect(nextOperand('r', B, 3)).toEqual(A);
  });

  it('sources open number entry on the first click, whatever they hold', () => {
    for (const cur of [A, B, imm(0), imm(-1), imm(8)]) expect(nextOperand('v', cur, 3)).toBe('entry');
  });

  it('targets cycle through each line, then END, then wrap', () => {
    expect(nextOperand('target', tgt(0), 3)).toEqual(tgt(1));
    expect(nextOperand('target', tgt(2), 3)).toEqual(tgt(3));
    expect(nextOperand('target', tgt(3), 3)).toEqual(tgt(0));
  });
});
