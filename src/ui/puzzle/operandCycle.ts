/** What clicking an operand field does (docs/UI.md "Editor behaviour"). */
import type { Operand, OperandKind } from '../../core/isa.ts';

/**
 * The next value for an operand field, or 'entry' when the click should open
 * number entry. Registers toggle A, B. Sources open number entry at once,
 * where the +/- buttons and the A and B buttons set any value. Targets step
 * through each line in turn, then END.
 */
export function nextOperand(kind: OperandKind, current: Operand, length: number): Operand | 'entry' {
  switch (kind) {
    case 'r':
      return { kind: 'reg', reg: current.kind === 'reg' && current.reg === 'A' ? 'B' : 'A' };
    case 'v':
      return 'entry';
    case 'target': {
      const index = current.kind === 'target' ? current.index : 0;
      return { kind: 'target', index: (index + 1) % (length + 1) };
    }
  }
}
