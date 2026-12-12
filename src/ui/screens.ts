/** In-app screen state (no router library). */
import type { Program } from '../core/isa.ts';
import type { Mode } from '../core/match.ts';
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

/** The match a puzzle belongs to, when it is played in one. */
export interface MatchContext {
  id: string;
  tier: number;
  mode: Mode;
  rival: string;
}

export type Screen =
  | { name: 'boot' }
  | { name: 'menu' }
  | { name: 'signin'; outcome: SignInOutcome | null }
  | { name: 'matches' }
  | { name: 'match'; id: string; notice: string | null }
  | { name: 'reveal'; id: string; tier: number; level: number }
  | { name: 'standings'; id: string }
  | { name: 'invite'; token: string }
  | { name: 'intro'; then: Screen | null }
  | { name: 'levels' }
  | { name: 'puzzle'; puzzle: PuzzleRef; program: Program; notice: string | null; match: MatchContext | null }
  | { name: 'result'; puzzle: PuzzleRef; metrics: Metrics; programText: string; match: MatchContext | null }
  | { name: 'settings'; back: Screen };

export const SCREEN_NAMES = ['boot', 'menu', 'signin', 'matches', 'intro', 'levels', 'puzzle', 'result', 'settings'] as const;
