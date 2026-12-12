/** In-app screen state (no router library). */
import type { Program } from '../core/isa.ts';
import type { Metrics } from '../core/score.ts';

export interface PuzzleRef {
  level: number;
  campaignSeed: string;
}

export const CAMPAIGN_SEED = 'campaign';

/**
 * Only campaign puzzles count towards progress. Any other seed gives a fresh
 * puzzle that is not saved: free play used this, and multiplayer matches will.
 */
export const isCampaign = (ref: PuzzleRef) => ref.campaignSeed === CAMPAIGN_SEED;

export const puzzleKey = (ref: PuzzleRef) => `${ref.level}|${ref.campaignSeed}`;

export type Screen =
  | { name: 'boot' }
  | { name: 'menu' }
  | { name: 'intro' }
  | { name: 'levels' }
  | { name: 'puzzle'; puzzle: PuzzleRef; program: Program; notice: string | null }
  | { name: 'result'; puzzle: PuzzleRef; metrics: Metrics; newBest: boolean }
  | { name: 'settings'; back: Screen };

export const SCREEN_NAMES = ['boot', 'menu', 'intro', 'levels', 'puzzle', 'result', 'settings'] as const;
