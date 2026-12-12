/** In-app screen state (no router library). */
import type { Program } from '../core/isa.ts';
import type { Metrics } from '../core/score.ts';
import type { SignInOutcome } from './screens/SignInScreen.tsx';

export interface PuzzleRef {
  level: number;
  campaignSeed: string;
}

export const CAMPAIGN_SEED = 'campaign';

/**
 * Only campaign-seed puzzles (the tutorial) count towards saved progress. Any
 * other seed gives a fresh puzzle that is not saved: multiplayer matches use this.
 */
export const isCampaign = (ref: PuzzleRef) => ref.campaignSeed === CAMPAIGN_SEED;

export const puzzleKey = (ref: PuzzleRef) => `${ref.level}|${ref.campaignSeed}`;

export type Screen =
  | { name: 'boot' }
  | { name: 'menu' }
  | { name: 'signin'; outcome: SignInOutcome | null }
  | { name: 'matches' }
  | { name: 'invite'; token: string }
  | { name: 'intro' }
  | { name: 'levels' }
  | { name: 'puzzle'; puzzle: PuzzleRef; program: Program; notice: string | null }
  | { name: 'result'; puzzle: PuzzleRef; metrics: Metrics }
  | { name: 'settings'; back: Screen };

export const SCREEN_NAMES = ['boot', 'menu', 'signin', 'matches', 'intro', 'levels', 'puzzle', 'result', 'settings'] as const;
