# Puzzle generator: tier 0 (authoritative)

The generator builds each puzzle from a **structure** (how input becomes output) plus an optional chain of **maps** (per-value transforms). Each piece has a known instruction template, so every puzzle comes with a correct reference program. Expected outputs are produced by running the reference program through the interpreter, never by separate logic.

## Determinism

- `GENERATOR_VERSION = 2` in `src/core/generator/version.ts`.
- RNG: `sfc32` seeded by hashing a seed string with `cyrb128`. Integer-only API: `nextU32()`, `int(lo, hi)` (inclusive, rejection sampling, no floats), `pick(array)`, `shuffle(array)`.
- Seed string for a level: `` `${GENERATOR_VERSION}|t${tier}|l${level}|${campaignSeed}` ``. The default `campaignSeed` is `"campaign"`. Free play uses any other string.
- Same seed string → deep-equal puzzle, always. Golden tests snapshot the puzzles for a fixed list of seeds; changing them requires bumping `GENERATOR_VERSION`.
- Version history: 1 was the first release. 2 reworded the SKIP_ZEROS spec, because "every other value" could be read as "every second value". Because the version is part of every seed string, version 2 also rerolls every puzzle.

## Value limits

The machine is 16-bit, but every input and expected output value in a generated puzzle stays within **-999 to 999**, so values are easy to read on the tapes.

## Maps

Every map is affine (x → f·x + c), so a chain composes to one `(f, c)` pair. That pair sets the safe input range. Each map is emitted for a target register `t` and a scratch register `s`.

| Map | Template (t = target, s = scratch) | f, c | Spec wording |
| --- | --- | --- | --- |
| double | `ADD t, t` | 2, 0 | doubled |
| triple | `MOV s, t` / `ADD t, t` / `ADD t, s` | 3, 0 | tripled |
| quadruple | `ADD t, t` / `ADD t, t` | 4, 0 | multiplied by 4 |
| add k (k = 1 to 20) | `ADD t, k` | 1, k | plus k |
| subtract k (k = 1 to 20) | `SUB t, k` | 1, -k | minus k |
| negate | `MOV s, 0` / `SUB s, t` / `MOV t, s` | -1, 0 | negated |

A chain's spec wording joins with ", then ": "doubled, then plus 3".

Input bound for a chain: `B = floor((999 - |c|) / |f|)`. If `B < 5`, discard the chain and draw again.

## Structures

Reference templates, with `<maps t s>` marking where the map chain is emitted.

### EACH

```
loop: IN  A
      <maps A B>
      OUT A
      JMP loop
```
Spec: "Output every value {maps}." Items are single values in `[-B, B]`.

### PAIRS (sum or difference)

```
loop: IN  A
      IN  B
      ADD A, B        ; SUB A, B for difference
      <maps A B>
      OUT A
      JMP loop
```
Spec: "Inputs arrive in pairs. Output the sum of each pair {maps}." Difference: "...output the first value minus the second {maps}." Items are pairs, each value in `[-floor(B/2), floor(B/2)]`. Input length is always even.

### SKIP_ZEROS

```
loop: IN  A
      JZ  A, loop
      <maps A B>
      OUT A
      JMP loop
```
Spec: "Zeros produce no output. Output each non-zero value {maps}." Items are values in `[-B, B]`, with about 30% zeros.

### RUNNING_TOTAL (no maps)

```
loop: IN  A
      ADD B, A
      OUT B
      JMP loop
```
Spec: "Output the running total." Values in `[-30, 30]`, at most 30 items, so totals stay within ±900.

### COUNTDOWN (no maps)

```
loop: IN  A
next: JZ  A, loop
      OUT A
      SUB A, 1
      JMP next
```
Spec: "For each value n, output n, n - 1, and so on down to 1. Output nothing for 0." Values in `[0, 9]`.

### GROUP_SUM

```
loop: MOV B, 0
next: IN  A
      JZ  A, done
      ADD B, A
      JMP next
done: <maps B A>
      OUT B
      JMP loop
```
Spec: "Values arrive in groups, each ending with 0. Output the sum of each group {maps}." Each group has 0 to 5 non-zero values in `[-floor(B/5), floor(B/5)]`, then a 0. An empty group outputs the mapped value of 0.

### GROUP_COUNT

Same as GROUP_SUM with `ADD B, 1` instead of `ADD B, A`.
Spec: "Values arrive in groups, each ending with 0. Output how many values are in each group {maps}." Group values are any non-zero values in `[-99, 99]`. Reject a map chain if `|f·5 + c|` or `|c|` exceeds 999.

## Levels (tier 0)

| Level | Structure | Maps |
| --- | --- | --- |
| 1 | EACH | 1 map from double, add k, subtract k |
| 2 | EACH | 2 maps from all |
| 3 | PAIRS (sum or difference) | none |
| 4 | SKIP_ZEROS | 1 map |
| 5 | RUNNING_TOTAL | none |
| 6 | COUNTDOWN | none |
| 7 | GROUP_SUM | 0 or 1 map |
| 8 | GROUP_SUM or GROUP_COUNT | 1 or 2 maps |
| 9 | **Certification** (fixed structure: TRIANGLE) | none |

### Certification: TRIANGLE

Hand-written structure; inputs still come from the seed.

```
loop: IN  A
      MOV B, 0
next: JZ  A, done
      ADD B, A
      SUB A, 1
      JMP next
done: OUT B
      JMP loop
```
Spec: "For each value n, output 1 + 2 + ... + n (0 for 0)." Values in `[0, 40]`.

## Tests

Each puzzle has 1 visible example and 20 hidden tests. An **item** is one unit of input: a value, a pair, or a group (including its terminating 0).

| Test | Content |
| --- | --- |
| Example | 5 to 8 items, chosen to show the rule clearly (for groups: 3 groups, at least one with 2+ values) |
| Hidden 1 | Empty input |
| Hidden 2 | Exactly 1 item |
| Hidden 3 | Edge values: the input range's minimum and maximum, and 0 where the structure allows it |
| Hidden 4 | Structure edge case: all zeros (SKIP_ZEROS), empty groups (GROUP_*), 0 values (COUNTDOWN, TRIANGLE); otherwise all negative values |
| Hidden 5 to 20 | 5 to 30 random items |

Submission runs all 21 tests (example plus hidden).

## Puzzle object

```ts
interface Test { input: number[]; expected: number[] }

interface Puzzle {
  generatorVersion: number;
  seed: string;
  tier: number;
  level: number;
  ticket: string;      // 4 digits from the seed hash, for flavour: "TICKET 0042"
  title: string;       // short, e.g. "DOUBLE EVERY VALUE", "SUM EACH GROUP"
  spec: string;        // full one-line rule from the templates above
  recipe: {            // what the puzzle was built from; used by the future hint system
    structure: 'EACH' | 'PAIRS_SUM' | 'PAIRS_DIFF' | 'SKIP_ZEROS' | 'RUNNING_TOTAL'
             | 'COUNTDOWN' | 'GROUP_SUM' | 'GROUP_COUNT' | 'TRIANGLE';
    maps: { kind: 'double' | 'triple' | 'quadruple' | 'add' | 'subtract' | 'negate'; k?: number }[];
  };
  example: Test;
  hidden: Test[];      // 20
  reference: Program;
  par: { cycles: number; size: number; cost: number };
}
```

## Required tests

- Determinism: generating the same seed twice gives deep-equal puzzles.
- Golden: snapshot of puzzles for seeds `campaign` levels 1 to 9 plus 10 fixed free-play seeds.
- Property (fast-check, 500+ seeds per level): the reference passes all 21 tests; every input and expected value is within ±999; no test reaches the cycle cap; hidden tests 1 to 4 match the table above.
- Hint readiness: `recipe` must always match how the reference program was built, so the future pseudocode hint can be generated from it.
