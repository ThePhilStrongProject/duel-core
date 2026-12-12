/**
 * Head-to-head match logic (Phase 2): per-level scoring modes, result
 * comparison and match points. Integer-only and deterministic.
 */
import { GENERATOR_VERSION } from './generator/version.ts';
import { LEVELS } from './generator/levels.ts';
import { createRng } from './rng.ts';
import type { Metrics } from './score.ts';

/** Race: fewest total cycles. Golf: fewest instructions. Budget: lowest cost. */
export type Mode = 'race' | 'golf' | 'budget';

export const MODES: readonly Mode[] = ['race', 'golf', 'budget'];

export type Outcome = 'a' | 'b' | 'draw';

type MetricKey = 'totalCycles' | 'size' | 'cost';

const MODE_METRIC: Record<Mode, MetricKey> = { race: 'totalCycles', golf: 'size', budget: 'cost' };

/** Tie-break order after the mode's own metric. */
const TIE_BREAK_ORDER: readonly MetricKey[] = ['totalCycles', 'size', 'cost'];

function levelDefs(tier: number): typeof LEVELS {
  if (tier !== 0) throw new RangeError(`tier ${tier} does not exist yet`);
  return LEVELS;
}

/** Levels of a tier, in play order. */
export function levelSequence(tier: number): number[] {
  return levelDefs(tier).map((def) => def.level);
}

/** Points a level is worth: 2 for the tier's certification level, otherwise 1. */
export function levelPoints(tier: number, level: number): number {
  const def = levelDefs(tier).find((d) => d.level === level);
  if (def === undefined) throw new RangeError(`no level ${level} in tier ${tier}`);
  return def.certification ? 2 : 1;
}

/**
 * The RNG seed for a level's mode. Prefixed with "mode" so it differs from
 * the puzzle seed (`seedString` in generator/puzzle.ts) for the same level.
 */
export function modeSeedString(matchSeed: string, tier: number, level: number): string {
  return `mode|${GENERATOR_VERSION}|t${tier}|l${level}|${matchSeed}`;
}

/** The scoring mode for one level of a match, drawn from the match seed. */
export function levelMode(matchSeed: string, tier: number, level: number): Mode {
  return createRng(modeSeedString(matchSeed, tier, level)).pick(MODES);
}

/**
 * Compare two passing results under a mode. The mode's metric first, then
 * the rest in the order cycles, size, cost. Uses integer fields only.
 */
export function compareResults(mode: Mode, a: Metrics, b: Metrics): Outcome {
  const first = MODE_METRIC[mode];
  const order = [first, ...TIE_BREAK_ORDER.filter((k) => k !== first)];
  for (const key of order) {
    if (a[key] < b[key]) return 'a';
    if (a[key] > b[key]) return 'b';
  }
  return 'draw';
}

export interface LevelResult {
  tier: number;
  level: number;
  outcome: Outcome;
}

/** Match score in half-points (integers): divide by 2 for display. */
export interface MatchScore {
  aHalfPoints: number;
  bHalfPoints: number;
}

/** Sum the points from revealed level results. A draw gives each player half the level's points. */
export function matchScore(results: readonly LevelResult[]): MatchScore {
  let aHalfPoints = 0;
  let bHalfPoints = 0;
  for (const { tier, level, outcome } of results) {
    const halves = 2 * levelPoints(tier, level);
    if (outcome === 'a') aHalfPoints += halves;
    else if (outcome === 'b') bHalfPoints += halves;
    else {
      aHalfPoints += halves / 2;
      bHalfPoints += halves / 2;
    }
  }
  return { aHalfPoints, bHalfPoints };
}
