/**
 * Seeds whose puzzles are snapshotted in golden/v{GENERATOR_VERSION}.json
 * (docs/GENERATOR.md "Required tests"): campaign levels 1 to 9, plus 10
 * fixed free-play seeds spread across the levels.
 */
import { DEFAULT_CAMPAIGN_SEED } from './puzzle.ts';

export interface GoldenCase {
  level: number;
  campaignSeed: string;
}

const FREE_PLAY_SEEDS = [
  'golden-01',
  'golden-02',
  'golden-03',
  'golden-04',
  'golden-05',
  'golden-06',
  'golden-07',
  'golden-08',
  'golden-09',
  'Golden Seed 10 / ünïcödé',
];

export const GOLDEN_CASES: readonly GoldenCase[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => ({ level, campaignSeed: DEFAULT_CAMPAIGN_SEED })),
  ...FREE_PLAY_SEEDS.map((campaignSeed, i) => ({ level: (i % 9) + 1, campaignSeed })),
];
