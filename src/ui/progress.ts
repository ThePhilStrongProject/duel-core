/** Campaign progress. Held in memory for now; saved to localStorage in M6. */
import type { Metrics } from '../core/score.ts';

export interface LevelProgress {
  passed: boolean;
  best: Metrics | null;
  failedSubmissions: number;
}

export interface Progress {
  levels: Record<number, LevelProgress>;
}

export const EMPTY_PROGRESS: Progress = { levels: {} };

export type LevelStatus = 'locked' | 'open' | 'passed';

/** Levels unlock in order: level n opens once level n - 1 is passed. */
export function levelStatus(progress: Progress, level: number): LevelStatus {
  if (progress.levels[level]?.passed) return 'passed';
  if (level === 1 || progress.levels[level - 1]?.passed) return 'open';
  return 'locked';
}

export function unlockedLevels(progress: Progress, count: number): number[] {
  return Array.from({ length: count }, (_, i) => i + 1).filter((l) => levelStatus(progress, l) !== 'locked');
}
