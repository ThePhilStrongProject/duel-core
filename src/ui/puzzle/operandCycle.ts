/** What clicking an operand field does (docs/UI.md "Editor behaviour"). */
import type { Operand, OperandKind } from '../../core/isa.ts';

export const SOURCE_CYCLE: readonly Operand[] = [
  { kind: 'reg', reg: 'A' },
  { kind: 'reg', reg: 'B' },
  { kind: 'imm', value: 0 },
  { kind: 'imm', value: 1 },
  { kind: 'imm', value: 2 },
  { kind: 'imm', value: -1 },
];

const same = (a: Operand, b: Operand) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The next value for an operand field, or 'entry' when the click should
 * open number entry. Registers: A, B. Sources: A, B, 0, 1, 2, -1, then
 * number entry. Targets: each line in turn, then END.
 */
export function nextOperand(kind: OperandKind, current: Operand, length: number): Operand | 'entry' {
  switch (kind) {
    case 'r':
      return { kind: 'reg', reg: current.kind === 'reg' && current.reg === 'A' ? 'B' : 'A' };
    case 'v': {
      const i = SOURCE_CYCLE.findIndex((o) => same(o, current));
      if (i === -1) return SOURCE_CYCLE[0] as Operand;
      if (i === SOURCE_CYCLE.length - 1) return 'entry';
      return SOURCE_CYCLE[i + 1] as Operand;
    }
    case 'target': {
      const index = current.kind === 'target' ? current.index : 0;
      return { kind: 'target', index: (index + 1) % (length + 1) };
    }
  }
}
