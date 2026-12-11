import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { assemble, disassemble } from './assembler.ts';
import { defaultInstruction, insertAfter, insertAt, move, remove, setOperand } from './edit.ts';
import { OPS, OP_SPEC, type Op, type Operand, type Program, validateProgram } from './isa.ts';
import { arbFullyLabelledProgram, arbPartlyLabelledProgram } from './testing/arbitraries.ts';

/** Deep copy (structuredClone is not in the core lib). */
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function asm(text: string): Program {
  const r = assemble(text);
  if ('errors' in r) throw new Error(JSON.stringify(r.errors));
  return r.program;
}

const A = { kind: 'reg', reg: 'A' } as const;
const tgt = (index: number) => ({ kind: 'target', index }) as const;

describe('defaultInstruction', () => {
  it.each<[Op, string]>([
    ['IN', 'IN A'],
    ['OUT', 'OUT A'],
    ['MOV', 'MOV A, 1'],
    ['ADD', 'ADD A, A'],
    ['SUB', 'SUB A, 1'],
    ['JMP', 'JMP L1'],
    ['JZ', 'JZ A, L1'],
    ['JNZ', 'JNZ A, L1'],
    ['HALT', 'HALT'],
  ])('%s defaults to %s targeting the first line', (op, text) => {
    const p: Program = { instructions: [defaultInstruction(op)], labels: {} };
    const out = disassemble(p).trim();
    expect(out.endsWith(text)).toBe(true);
    expect(validateProgram(p)).toEqual([]);
  });

  it('returns a fresh object each time', () => {
    const a = defaultInstruction('MOV');
    a.args.pop();
    expect(defaultInstruction('MOV').args.length).toBe(2);
  });
});

describe('insert', () => {
  const p = asm('top: IN A\nJZ A, out\nOUT A\nJMP top\nout:');

  it('inserts after the given line and shifts later targets', () => {
    const q = insertAfter(p, 0, { op: 'ADD', args: [A, A] });
    expect(disassemble(q)).toBe(disassemble(asm('top: IN A\nADD A, A\nJZ A, out\nOUT A\nJMP top\nout:')));
  });

  it('appends at the end when nothing is selected; END stays END', () => {
    const q = insertAfter(p, null, { op: 'HALT', args: [] });
    expect(q.instructions.length).toBe(5);
    expect(q.instructions[1]?.args[1]).toEqual(tgt(5));
    expect(q.labels).toEqual({ 0: 'top', 5: 'out' });
  });

  it('a target at the insertion point keeps pointing at the same instruction', () => {
    const q = insertAt(p, 0, { op: 'HALT', args: [] });
    expect(q.instructions[4]).toEqual({ op: 'JMP', args: [tgt(1)] });
    expect(q.labels).toEqual({ 1: 'top', 5: 'out' });
  });

  it("does not remap the inserted instruction's own targets", () => {
    const q = insertAfter(p, 3, { op: 'JMP', args: [tgt(0)] });
    expect(q.instructions[4]).toEqual({ op: 'JMP', args: [tgt(0)] });
  });

  it('rejects an out-of-range position or an invalid instruction', () => {
    expect(() => insertAt(p, 5, { op: 'HALT', args: [] })).toThrow(RangeError);
    expect(() => insertAt(p, -1, { op: 'HALT', args: [] })).toThrow(RangeError);
    expect(() => insertAt(p, 0, { op: 'JMP', args: [tgt(9)] })).toThrow(RangeError);
  });

  it('does not modify its input', () => {
    const before = clone(p);
    insertAt(p, 0, { op: 'HALT', args: [] });
    expect(p).toEqual(before);
  });
});

describe('remove', () => {
  it('shifts later targets down', () => {
    const p = asm('IN A\nOUT A\nx: JMP x');
    expect(remove(p, 0)).toEqual(asm('OUT A\nx: JMP x'));
  });

  it('retargets jumps to the deleted line onto the line that took its place', () => {
    const p = asm('JMP x\nx: OUT 1\nOUT 2');
    const q = remove(p, 1);
    expect(q.instructions[0]).toEqual({ op: 'JMP', args: [tgt(1)] });
    expect(q.labels).toEqual({ 1: 'x' });
  });

  it('deleting the last line retargets to END', () => {
    const p = asm('JMP x\nx: OUT 1');
    const q = remove(p, 1);
    expect(q).toEqual({ instructions: [{ op: 'JMP', args: [tgt(1)] }], labels: { 1: 'x' } });
  });

  it("the deleted line's name gives way to the next line's own name", () => {
    const p = asm('JMP x\nx: OUT 1\ny: OUT 2\nJMP y');
    const q = remove(p, 1);
    expect(q.labels).toEqual({ 1: 'y' });
    expect(q.instructions[0]).toEqual({ op: 'JMP', args: [tgt(1)] });
    expect(validateProgram(q)).toEqual([]);
  });

  it('can delete the only line', () => {
    expect(remove(asm('x: JMP x'), 0)).toEqual({ instructions: [], labels: { 0: 'x' } });
  });

  it('rejects an out-of-range index', () => {
    expect(() => remove(asm('HALT'), 1)).toThrow(RangeError);
  });
});

describe('move', () => {
  const p = asm('a: IN A\nb: OUT A\nc: JMP a\nJZ A, b');

  it('moving a line down carries its targets with it', () => {
    const q = move(p, 0, 1);
    expect(disassemble(q)).toBe(disassemble(asm('b: OUT A\na: IN A\nc: JMP a\nJZ A, b')));
  });

  it('moving a line up', () => {
    const q = move(p, 3, 0);
    expect(disassemble(q)).toBe(disassemble(asm('JZ A, b\na: IN A\nb: OUT A\nc: JMP a')));
  });

  it('moving to the same place is a no-op', () => {
    expect(move(p, 2, 2)).toEqual(p);
  });

  it('END stays END', () => {
    const q = move(asm('JMP end\nHALT\nend:'), 0, 1);
    expect(q).toEqual(asm('HALT\nJMP end\nend:'));
  });

  it('rejects out-of-range indices', () => {
    expect(() => move(p, 0, 4)).toThrow(RangeError);
    expect(() => move(p, -1, 0)).toThrow(RangeError);
  });
});

describe('setOperand', () => {
  const p = asm('MOV A, 1\nL: JMP L');
  const withEnd: Program = { ...p, labels: {} };

  it('replaces one operand', () => {
    expect(setOperand(p, 0, 1, { kind: 'imm', value: -7 }).instructions[0]).toEqual({
      op: 'MOV',
      args: [A, { kind: 'imm', value: -7 }],
    });
  });

  it('accepts a jump to END', () => {
    expect(setOperand(withEnd, 1, 0, tgt(2)).instructions[1]).toEqual({ op: 'JMP', args: [tgt(2)] });
  });

  it.each<[string, number, number, Operand]>([
    ['immediate as destination', 0, 0, { kind: 'imm', value: 1 }],
    ['target as source', 0, 1, tgt(0)],
    ['out-of-range immediate', 0, 1, { kind: 'imm', value: 40000 }],
    ['target past END', 1, 0, tgt(3)],
    ['missing slot', 0, 2, A],
    ['missing line', 2, 0, A],
  ])('rejects %s', (_name, index, slot, operand) => {
    expect(() => setOperand(p, index, slot, operand)).toThrow(RangeError);
  });
});

// ---------------------------------------------------------------------------
// Property: random edit sequences never leave an invalid program, and every
// jump and every name stays on the same instruction (by identity).

type EditStep =
  | { kind: 'insert'; at: number; op: Op; target: number }
  | { kind: 'remove'; at: number }
  | { kind: 'move'; from: number; to: number }
  | { kind: 'set'; at: number; slot: number; pick: number };

const arbStep: fc.Arbitrary<EditStep> = fc.oneof(
  fc.record({
    kind: fc.constant('insert' as const),
    at: fc.nat(),
    op: fc.constantFrom(...OPS),
    target: fc.nat(),
  }),
  fc.record({ kind: fc.constant('remove' as const), at: fc.nat() }),
  fc.record({ kind: fc.constant('move' as const), from: fc.nat(), to: fc.nat() }),
  fc.record({ kind: fc.constant('set' as const), at: fc.nat(), slot: fc.nat(), pick: fc.nat() }),
);

const END = 'END';

/** Identity of the instruction a target points at. */
const idAt = (ids: readonly number[], t: number): number | typeof END => (t === ids.length ? END : (ids[t] as number));

function snapshot(p: Program, ids: readonly number[]) {
  const jumps = new Map<string, number | typeof END>();
  p.instructions.forEach((ins, i) =>
    ins.args.forEach((a, s) => {
      if (a.kind === 'target') jumps.set(`${ids[i]}/${s}`, idAt(ids, a.index));
    }),
  );
  const names = new Map<string, number | typeof END>();
  for (const [k, name] of Object.entries(p.labels)) names.set(name, idAt(ids, Number(k)));
  return { jumps, names };
}

function check(start: Program, steps: EditStep[]): void {
  let p = start;
  let ids = p.instructions.map((_, i) => i);
  let nextId = ids.length;
  for (const s of steps) {
    const n = p.instructions.length;
    const before = snapshot(p, ids);
    let expectRedirect: { from: number; to: number | typeof END } | null = null;
    switch (s.kind) {
      case 'insert': {
        const at = s.at % (n + 1);
        const ins = defaultInstruction(s.op);
        ins.args = ins.args.map((a) => (a.kind === 'target' ? tgt(s.target % (n + 2)) : a));
        p = insertAt(p, at, ins);
        ids = [...ids.slice(0, at), nextId++, ...ids.slice(at)];
        break;
      }
      case 'remove': {
        if (n === 0) continue;
        const at = s.at % n;
        const gone = ids[at] as number;
        p = remove(p, at);
        ids = [...ids.slice(0, at), ...ids.slice(at + 1)];
        expectRedirect = { from: gone, to: idAt(ids, at) };
        break;
      }
      case 'move': {
        if (n === 0) continue;
        const from = s.from % n;
        const to = s.to % n;
        p = move(p, from, to);
        const moved = ids[from] as number;
        const rest = [...ids.slice(0, from), ...ids.slice(from + 1)];
        ids = [...rest.slice(0, to), moved, ...rest.slice(to)];
        break;
      }
      case 'set': {
        if (n === 0) continue;
        const at = s.at % n;
        const sig = OP_SPEC[(p.instructions[at] as { op: Op }).op].signature;
        if (sig.length === 0) continue;
        const slot = s.slot % sig.length;
        const kind = sig[slot];
        const operand: Operand =
          kind === 'target'
            ? tgt(s.pick % (n + 1))
            : kind === 'r'
              ? { kind: 'reg', reg: s.pick % 2 === 0 ? 'A' : 'B' }
              : { kind: 'imm', value: (s.pick % 2001) - 1000 };
        p = setOperand(p, at, slot, operand);
        // The edited operand legitimately changes; drop it from the comparison.
        before.jumps.delete(`${ids[at]}/${slot}`);
        break;
      }
    }

    expect(validateProgram(p)).toEqual([]);
    const after = snapshot(p, ids);
    const redirect = (id: number | typeof END) =>
      expectRedirect !== null && id === expectRedirect.from ? expectRedirect.to : id;

    for (const [key, id] of before.jumps) {
      if (after.jumps.has(key)) expect(after.jumps.get(key)).toBe(redirect(id));
    }
    for (const [name, id] of before.names) {
      const now = after.names.get(name);
      if (expectRedirect !== null && id === expectRedirect.from) {
        // The deleted line's name moves on unless the next line has its own.
        if (now !== undefined) expect(now).toBe(expectRedirect.to);
      } else {
        expect(now).toBe(id);
      }
    }
  }
}

describe('edit sequences (properties)', () => {
  it('keep programs valid and jumps and names on the same instruction', () => {
    fc.assert(
      fc.property(arbFullyLabelledProgram(8), fc.array(arbStep, { maxLength: 30 }), (p, steps) => check(p, steps)),
      { numRuns: 1000 },
    );
  });

  it('also hold for partly labelled programs', () => {
    fc.assert(
      fc.property(arbPartlyLabelledProgram(8), fc.array(arbStep, { maxLength: 30 }), (p, steps) => check(p, steps)),
      { numRuns: 500 },
    );
  });
});
