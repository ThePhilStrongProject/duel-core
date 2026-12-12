/**
 * The offline tutorial (docs/PLAN.md, Phase 2, P1): three tier 0 levels with
 * the fixed campaign seed, each a different shape of puzzle. Multiplayer
 * matches are the main game; this teaches the editor first.
 */
import type { LevelStatus, Progress } from './progress.ts';

/** Double every value (EACH), subtract each pair (PAIRS), skip the zeros (SKIP_ZEROS). */
export const TUTORIAL_LEVELS: readonly number[] = [1, 3, 4];

/** Tutorial levels open in order: each once the one before it in the tutorial is passed. */
export function tutorialStatus(progress: Progress, level: number): LevelStatus {
  if (progress.levels[level]?.passed) return 'passed';
  const i = TUTORIAL_LEVELS.indexOf(level);
  if (i < 0) return 'locked';
  if (i === 0) return 'open';
  const before = TUTORIAL_LEVELS[i - 1] as number;
  return progress.levels[before]?.passed ? 'open' : 'locked';
}

/** The tutorial level after this one, or null at the end (or for a level not in the tutorial). */
export function nextTutorialLevel(level: number): number | null {
  const i = TUTORIAL_LEVELS.indexOf(level);
  return i < 0 ? null : (TUTORIAL_LEVELS[i + 1] ?? null);
}
