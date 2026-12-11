import { describe, expect, it } from 'vitest';
import { assemble } from '../../core/assembler.ts';
import { OPS, type Program } from '../../core/isa.ts';
import { describeInstruction, describeOp, describeTarget } from './describe.ts';

function program(text: string): Program {
  const r = assemble(text);
  if (!('program' in r)) throw new Error(JSON.stringify(r.errors));
  return r.program;
}

describe('describeInstruction', () => {
  const p = program('top: IN A\nSUB A, B\nADD B, -3\nMOV A, 0\nOUT A\nJZ B, top\nJNZ A, end\nJMP top\nHALT\nend:');
  const d = (i: number) => describeInstruction(p, i);

  it('says what each line does with its own operands', () => {
    expect(d(0)).toBe('IN A: read the next input into A. Halts if there is no input left.');
    expect(d(1)).toBe('SUB A, B: subtract B from A. A = A - B.');
    expect(d(2)).toBe('ADD B, -3: add -3 to B. B = B + -3.');
    expect(d(3)).toBe('MOV A, 0: copy 0 into A.');
    expect(d(4)).toBe('OUT A: write A to the output.');
    expect(d(5)).toBe('JZ B, @01: if B is 0, jump to line 01. Otherwise go on to the next line.');
    expect(d(6)).toBe('JNZ A, END: if A is not 0, jump to END (stop). Otherwise go on to the next line.');
    expect(d(7)).toBe('JMP @01: jump to line 01.');
    expect(d(8)).toBe('HALT: stop the program.');
  });

  it('an index off the end describes nothing', () => {
    expect(describeInstruction(p, 99)).toBeNull();
  });
});

describe('describeOp', () => {
  it('explains every op in general terms for the palette', () => {
    for (const op of OPS) expect(describeOp(op)).toMatch(new RegExp(`^${op}\\b`));
    expect(describeOp('SUB')).toBe('SUB X, Y: subtract Y from register X. Y can be A, B or a number.');
    expect(describeOp('JZ')).toBe('JZ X, line: if register X is 0, jump to that line.');
  });
});

describe('describeTarget', () => {
  it('describes a line from the program as it is now, so edits under the pointer show at once', () => {
    const before = program('SUB A, 1');
    const after = program('SUB A, B');
    const target = { kind: 'line', index: 0 } as const;
    expect(describeTarget(before, target)).toBe('SUB A, 1: subtract 1 from A. A = A - 1.');
    expect(describeTarget(after, target)).toBe('SUB A, B: subtract B from A. A = A - B.');
    expect(describeTarget(after, { kind: 'op', op: 'HALT' })).toBe('HALT: stop the program.');
    expect(describeTarget(after, null)).toBeNull();
  });
});
