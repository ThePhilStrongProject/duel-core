/**
 * A short random puzzle seed. UI only: the core never uses unseeded
 * randomness. Not used in Phase 1 since free play was removed; kept for
 * multiplayer, where a match needs a fresh seed both players share.
 */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomSeed(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}
