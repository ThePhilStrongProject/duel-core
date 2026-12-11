/**
 * fast-check arbitraries shared by core tests. Not part of the engine;
 * only test files import this.
 */
import fc from 'fast-check';
import { OPS, OP_SPEC, type Instruction, type Operand, type OperandKind, type Program, REGISTERS } from '../isa.ts';
import { WORD_MAX, WORD_MIN } from '../word.ts';

export const arbReg = (): fc.Arbitrary<Operand> => fc.constantFrom(...REGISTERS).map((reg) => ({ kind: 'reg', reg }));

/** Immediates biased towards small values and the word edges. */
export const arbImmValue = (): fc.Arbitrary<number> =>
  fc.oneof(
    fc.integer({ min: -3, max: 3 }),
    fc.constantFrom(WORD_MIN, WORD_MIN + 1, WORD_MAX - 1, WORD_MAX),
    fc.integer({ min: WORD_MIN, max: WORD_MAX }),
  );

export const arbOperand = (kind: OperandKind, length: number): fc.Arbitrary<Operand> => {
  switch (kind) {
    case 'r':
      return arbReg();
    case 'v':
      return fc.oneof(arbReg(), arbImmValue().map((value): Operand => ({ kind: 'imm', value })));
    case 'target':
      return fc.integer({ min: 0, max: length }).map((index): Operand => ({ kind: 'target', index }));
  }
};

export const arbInstruction = (length: number): fc.Arbitrary<Instruction> =>
  fc.constantFrom(...OPS).chain((op) =>
    fc.tuple(...OP_SPEC[op].signature.map((k) => arbOperand(k, length))).map((args) => ({ op, args })),
  );

export const arbInstructions = (maxLength = 10): fc.Arbitrary<Instruction[]> =>
  fc
    .integer({ min: 0, max: maxLength })
    .chain((n) => fc.array(arbInstruction(n), { minLength: n, maxLength: n }));

/** A valid program with no label names. */
export const arbProgram = (maxLength = 10): fc.Arbitrary<Program> =>
  arbInstructions(maxLength).map((instructions) => ({ instructions, labels: {} }));

export const arbLabelName = (): fc.Arbitrary<string> => fc.stringMatching(/^[A-Za-z_][A-Za-z0-9_]{0,7}$/);

/** Indices (0..length inclusive) that some instruction jumps to. */
export function targetIndices(instructions: readonly Instruction[]): Set<number> {
  const out = new Set<number>();
  for (const ins of instructions) for (const a of ins.args) if (a.kind === 'target') out.add(a.index);
  return out;
}

/**
 * A valid program whose labels cover every jump target, plus some
 * extra labelled lines. `assemble(disassemble(p))` must equal it exactly.
 */
export const arbFullyLabelledProgram = (maxLength = 10): fc.Arbitrary<Program> =>
  arbInstructions(maxLength).chain((instructions) => {
    const n = instructions.length;
    const required = targetIndices(instructions);
    return fc
      .tuple(
        fc.uniqueArray(arbLabelName(), { minLength: n + 1, maxLength: n + 1 }),
        fc.array(fc.boolean(), { minLength: n + 1, maxLength: n + 1 }),
      )
      .map(([names, extra]) => {
        const labels: Record<number, string> = {};
        for (let i = 0; i <= n; i++) {
          if (required.has(i) || extra[i]) labels[i] = names[i] as string;
        }
        return { instructions, labels };
      });
  });

/** A valid program with some (not necessarily all) targets named. */
export const arbPartlyLabelledProgram = (maxLength = 10): fc.Arbitrary<Program> =>
  arbInstructions(maxLength).chain((instructions) => {
    const n = instructions.length;
    return fc
      .tuple(
        fc.uniqueArray(arbLabelName(), { minLength: n + 1, maxLength: n + 1 }),
        fc.array(fc.boolean(), { minLength: n + 1, maxLength: n + 1 }),
      )
      .map(([names, keep]) => {
        const labels: Record<number, string> = {};
        for (let i = 0; i <= n; i++) if (keep[i]) labels[i] = names[i] as string;
        return { instructions, labels };
      });
  });
