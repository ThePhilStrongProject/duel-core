/**
 * Saved state under one localStorage key (docs/UI.md "Persistence").
 * Every read and write is wrapped in try/catch; anything missing or
 * malformed falls back to defaults, keeping whatever parts are valid.
 */
import type { Metrics } from '../core/score.ts';
import { LEVELS } from '../core/index.ts';
import { GENERATOR_VERSION } from '../core/generator/version.ts';
import { EMPTY_PROGRESS, type LevelProgress, type Progress } from './progress.ts';
import { DEFAULT_SETTINGS, RUN_SPEEDS, type RunSpeed, type Settings } from './settings.ts';

export const STORAGE_KEY = 'duelcore.v1';
const VERSION = 1;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export interface Saved {
  progress: Progress;
  settings: Settings;
}

/** window.localStorage, or null when the browser refuses access. */
export function browserStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function readMetrics(v: unknown): Metrics | null {
  if (!isObject(v)) return null;
  const { cycles, totalCycles, testCount, size, cost } = v;
  if (typeof cycles !== 'number' || !Number.isFinite(cycles)) return null;
  if (!isCount(totalCycles) || !isCount(testCount) || !isCount(size) || !isCount(cost)) return null;
  return { cycles, totalCycles, testCount, size, cost };
}

function readLevel(v: unknown): LevelProgress | null {
  if (!isObject(v) || typeof v.passed !== 'boolean') return null;
  const best = readMetrics(v.best);
  const bestProgram = best !== null && typeof v.bestProgram === 'string' ? v.bestProgram : null;
  return {
    passed: v.passed,
    best: bestProgram === null ? null : best,
    bestProgram,
    failedSubmissions: isCount(v.failedSubmissions) ? v.failedSubmissions : 0,
  };
}

/**
 * Progress saved under an older generator version: the puzzles have since been
 * rerolled, so best scores and programs belong to puzzles that no longer exist.
 * Passed levels stay passed, so nothing already unlocked is lost.
 */
function forOtherPuzzles(progress: Progress): Progress {
  const levels: Record<number, LevelProgress> = {};
  for (const [level, l] of Object.entries(progress.levels)) levels[Number(level)] = { ...l, best: null, bestProgram: null };
  return { levels };
}

function readProgress(v: unknown): Progress {
  if (!isObject(v) || !isObject(v.levels)) return EMPTY_PROGRESS;
  const levels: Record<number, LevelProgress> = {};
  for (const [key, raw] of Object.entries(v.levels)) {
    const level = Number(key);
    if (!Number.isInteger(level) || level < 1 || level > LEVELS.length) continue;
    const l = readLevel(raw);
    if (l !== null) levels[level] = l;
  }
  return { levels };
}

function readSettings(v: unknown): Settings {
  if (!isObject(v)) return DEFAULT_SETTINGS;
  return {
    effects: typeof v.effects === 'boolean' ? v.effects : DEFAULT_SETTINGS.effects,
    speed: (RUN_SPEEDS as readonly unknown[]).includes(v.speed) ? (v.speed as RunSpeed) : DEFAULT_SETTINGS.speed,
    sound: typeof v.sound === 'boolean' ? v.sound : DEFAULT_SETTINGS.sound,
  };
}

export function load(storage: StorageLike | null): Saved {
  const defaults = { progress: EMPTY_PROGRESS, settings: DEFAULT_SETTINGS };
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (raw == null) return defaults;
    const data: unknown = JSON.parse(raw);
    if (!isObject(data) || data.version !== VERSION) return defaults;
    // Saves from before the generator version was recorded are version 1.
    const generatorVersion = data.generatorVersion ?? 1;
    const progress = readProgress(data.progress);
    return {
      progress: generatorVersion === GENERATOR_VERSION ? progress : forOtherPuzzles(progress),
      settings: readSettings(data.settings),
    };
  } catch {
    return defaults;
  }
}

/** Returns false when the save failed (private mode, quota); play continues in memory. */
export function save(storage: StorageLike | null, saved: Saved): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, generatorVersion: GENERATOR_VERSION, ...saved }));
    return true;
  } catch {
    return false;
  }
}
