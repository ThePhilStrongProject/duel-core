# Instruction set: tier 0 (authoritative)

## Machine model

| Item | Tier 0 value |
| --- | --- |
| Registers | `A`, `B`. Both start at 0. |
| Word | 16-bit signed integer, range -32768 to 32767. Arithmetic wraps on overflow (two's complement). |
| Input | A read-only queue of words. `IN` takes the next value. |
| Output | An append-only list of words. |
| Program counter | Index into the instruction list, starting at 0. |
| Memory, stack | None at tier 0. |

Wrap function: `wrap(v) = ((v + 32768) mod 65536) - 32768`, using a non-negative modulo.

## Operands

| Kind | Written as | Allowed where |
| --- | --- | --- |
| Register | `A` or `B` | Any operand marked `r` or `v` |
| Immediate | Integer literal, `-32768` to `32767` | Operands marked `v` only |
| Label | Identifier, `[A-Za-z_][A-Za-z0-9_]*` | Jump targets only |

`r` = register only (a destination). `v` = register or immediate (a source).

## Instructions

| Instruction | Effect | Cycles | Cost |
| --- | --- | --- | --- |
| `IN r` | If the input queue is empty, **halt**. Otherwise r = next input value. | 1 | 1 |
| `OUT v` | Append v to the output. | 1 | 1 |
| `MOV r, v` | r = v | 1 | 1 |
| `ADD r, v` | r = wrap(r + v) | 1 | 1 |
| `SUB r, v` | r = wrap(r - v) | 1 | 1 |
| `JMP label` | pc = target | 1 | 1 |
| `JZ r, label` | If r = 0, pc = target, else pc + 1 | 1 | 1 |
| `JNZ r, label` | If r ≠ 0, pc = target, else pc + 1 | 1 | 1 |
| `HALT` | Halt. | 1 | 1 |

### Halting and cycle counting

- Every executed instruction costs its cycles, **including** the `IN` that halts on empty input and `HALT` itself.
- Running past the last instruction halts **without** costing a cycle.
- A run that reaches the cycle cap (100,000 cycles) is stopped and counts as a failure (`timeout`).

Worked example, "output every value doubled", input `[3, -7, 12, 0, 5]`:

```
loop: IN  A
      ADD A, A
      OUT A
      JMP loop
```

Five values × 4 cycles + 1 cycle for the final `IN` that halts = **21 cycles**. Size 4, cost 4.

## Program data model

The editor is mouse-first, so the canonical form is structured, not text.

```ts
type Reg = 'A' | 'B';
type Operand =
  | { kind: 'reg'; reg: Reg }
  | { kind: 'imm'; value: number }      // already in 16-bit range
  | { kind: 'target'; index: number };  // instruction index, 0-based

type Op = 'IN' | 'OUT' | 'MOV' | 'ADD' | 'SUB' | 'JMP' | 'JZ' | 'JNZ' | 'HALT';

interface Instruction { op: Op; args: Operand[] }

interface Program {
  instructions: Instruction[];
  labels: Record<number, string>;  // optional names for jump targets, by instruction index
}
```

- An `OP_SPEC` table in `src/core/isa.ts` defines, per op: operand signature (`r`, `v`, `target`), cycles, cost, and tier. Validation, the editor, and the interpreter all read this table. Adding a tier later means adding rows, not new code paths.
- A jump target may equal `instructions.length` (jump to end, which halts). Any other out-of-range target is invalid.
- When instructions are inserted, deleted, or moved, every target is remapped so it still points at the same instruction. Moving the targeted instruction itself carries the target with it. Deleting a targeted instruction retargets to the instruction that took its place.

## Text syntax

Used for the optional text view, reference programs, tests, and saving.

- One instruction per line. Blank lines allowed.
- Optional label before an instruction: `name:`. A label may also stand alone on a line and refers to the next instruction.
- Comments start with `;` and run to the end of the line.
- Op names and registers are case-insensitive. Operands are separated by commas; whitespace is free.
- Labels are case-sensitive and must be unique.

The **assembler** converts text to `Program` and reports errors with line and column: unknown op, wrong operand count or kind, immediate out of range, unknown or duplicate label.

The **disassembler** converts `Program` to text. Targets without a name in `labels` get generated names `L1`, `L2`, ... in program order. `assemble(disassemble(p))` must equal `p` (property test).

## Scoring

For a submission that passes every test:

- **Cycles** = mean of cycles across all tests, shown to 1 decimal place.
- **Size** = `instructions.length`.
- **Cost** = sum of each instruction's cost weight.
- **Par** for each metric = the same calculation on the reference program.
- Ratio = player ÷ par, shown to 2 decimal places (for example `0.86× par`). Lower is better.

## Test outcome

A test passes when the program halts (not by timeout) and the output list exactly equals the expected list. Report the first failure as one of: `wrong-value` (index, expected, actual), `missing-output` (expected count, actual count), `extra-output`, or `timeout`.
