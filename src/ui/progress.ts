/** Campaign progress. Saved to localStorage by storage.ts. */
import type { Metrics } from '../core/score.ts';

export interface LevelProgress {
  passed: boolean;
  /** The best passing submission: fewest cycles, then smallest size, then lowest cost. */
  best: Metrics | null;
  /** Assembly text of the best submission. */
  bestProgram: string | null;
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

const NEW_LEVEL: LevelProgress = { passed: false, best: null, bestProgram: null, failedSubmissions: 0 };

/** True when `a` beats `b`: fewer cycles, then smaller size, then lower cost. */
export function isBetter(a: Metrics, b: Metrics | null): boolean {
  if (b === null) return true;
  if (a.totalCycles !== b.totalCycles) return a.totalCycles < b.totalCycles;
  if (a.size !== b.size) return a.size < b.size;
  return a.cost < b.cost;
}

function withLevel(progress: Progress, level: number, f: (l: LevelProgress) => LevelProgress): Progress {
  return { levels: { ...progress.levels, [level]: f(progress.levels[level] ?? NEW_LEVEL) } };
}

export function recordPass(progress: Progress, level: number, metrics: Metrics, programText: string): Progress {
  return withLevel(progress, level, (l) =>
    isBetter(metrics, l.best)
      ? { ...l, passed: true, best: metrics, bestProgram: programText }
      : { ...l, passed: true },
  );
}

export function recordFailure(progress: Progress, level: number): Progress {
  return withLevel(progress, level, (l) => ({ ...l, failedSubmissions: l.failedSubmissions + 1 }));
}
