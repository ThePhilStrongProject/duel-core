/** Tier 0 level table (docs/GENERATOR.md "Levels"). */
import { MAP_KINDS } from './maps.ts';
import type { MapKind, StructureKind } from './types.ts';

export interface LevelDef {
  level: number;
  structures: readonly StructureKind[];
  mapPool: readonly MapKind[];
  /** Allowed chain lengths; one is picked uniformly. */
  mapCounts: readonly number[];
  certification: boolean;
}

const NONE: readonly MapKind[] = [];

export const LEVELS: readonly LevelDef[] = [
  { level: 1, structures: ['EACH'], mapPool: ['double', 'add', 'subtract'], mapCounts: [1], certification: false },
  { level: 2, structures: ['EACH'], mapPool: MAP_KINDS, mapCounts: [2], certification: false },
  { level: 3, structures: ['PAIRS_SUM', 'PAIRS_DIFF'], mapPool: NONE, mapCounts: [0], certification: false },
  { level: 4, structures: ['SKIP_ZEROS'], mapPool: MAP_KINDS, mapCounts: [1], certification: false },
  { level: 5, structures: ['RUNNING_TOTAL'], mapPool: NONE, mapCounts: [0], certification: false },
  { level: 6, structures: ['COUNTDOWN'], mapPool: NONE, mapCounts: [0], certification: false },
  { level: 7, structures: ['GROUP_SUM'], mapPool: MAP_KINDS, mapCounts: [0, 1], certification: false },
  { level: 8, structures: ['GROUP_SUM', 'GROUP_COUNT'], mapPool: MAP_KINDS, mapCounts: [1, 2], certification: false },
  { level: 9, structures: ['TRIANGLE'], mapPool: NONE, mapCounts: [0], certification: true },
];

export const TIER0_LEVEL_COUNT = LEVELS.length;
