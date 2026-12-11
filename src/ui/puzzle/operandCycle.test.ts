import { describe, expect, it } from 'vitest';
import type { Operand } from '../../core/isa.ts';
import { SOURCE_CYCLE, nextOperand } from './operandCycle.ts';

const A: Operand = { kind: 'reg', reg: 'A' };
const B: Operand = { kind: 'reg', reg: 'B' };
const imm = (value: number): Operand => ({ kind: 'imm', value });
const tgt = (index: number): Operand => ({ kind: 'target', index });

describe('nextOperand', () => {
  it('registers cycle A, B', () => {
    expect(nextOperand('r', A, 3)).toEqual(B);
    expect(nextOperand('r', B, 3)).toEqual(A);
  });

  it('sources cycle A, B, 0, 1, 2, -1, then open number entry', () => {
    expect(SOURCE_CYCLE).toEqual([A, B, imm(0), imm(1), imm(2), imm(-1)]);
    const seen: (Operand | 'entry')[] = [];
    let cur: Operand = A;
    for (let i = 0; i < 6; i++) {
      const n = nextOperand('v', cur, 3);
      seen.push(n);
      if (n !== 'entry') cur = n;
    }
    expect(seen).toEqual([B, imm(0), imm(1), imm(2), imm(-1), 'entry']);
  });

  it('a custom number goes back to A', () => {
    expect(nextOperand('v', imm(8), 3)).toEqual(A);
  });

  it('targets cycle through each line, then END, then wrap', () => {
    expect(nextOperand('target', tgt(0), 3)).toEqual(tgt(1));
    expect(nextOperand('target', tgt(2), 3)).toEqual(tgt(3));
    expect(nextOperand('target', tgt(3), 3)).toEqual(tgt(0));
  });
});
