/** In-app screen state (no router library). */
import type { Metrics } from '../core/score.ts';

export interface PuzzleRef {
  level: number;
  campaignSeed: string;
}

export type Screen =
  | { name: 'boot' }
  | { name: 'levels' }
  | { name: 'puzzle'; puzzle: PuzzleRef }
  | { name: 'result'; puzzle: PuzzleRef; metrics: Metrics }
  | { name: 'settings'; back: Screen };

export const SCREEN_NAMES = ['boot', 'levels', 'puzzle', 'result', 'settings'] as const;
