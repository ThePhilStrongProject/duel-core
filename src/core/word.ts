/** 16-bit signed machine word (docs/ISA.md). Integer arithmetic only. */
export const WORD_MIN = -32768;
export const WORD_MAX = 32767;
const WORD_SPAN = 65536;

/** wrap(v) = ((v + 32768) mod 65536) - 32768, with a non-negative modulo. */
export function wrap(v: number): number {
  const m = (((v - WORD_MIN) % WORD_SPAN) + WORD_SPAN) % WORD_SPAN;
  return m + WORD_MIN;
}

export function isWord(v: number): boolean {
  return Number.isInteger(v) && v >= WORD_MIN && v <= WORD_MAX;
}
