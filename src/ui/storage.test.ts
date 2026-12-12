import { describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS, recordFailure, recordPass } from './progress.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { STORAGE_KEY, type StorageLike, load, save } from './storage.ts';
import { GENERATOR_VERSION } from '../core/generator/version.ts';

function memory(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

const throwing: StorageLike = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

const metrics = { cycles: 20, totalCycles: 420, testCount: 21, size: 4, cost: 4 };

describe('storage', () => {
  it('uses the duelcore.v1 key', () => {
    expect(STORAGE_KEY).toBe('duelcore.v1');
  });

  it('nothing saved gives defaults', () => {
    expect(load(memory())).toEqual({ progress: EMPTY_PROGRESS, settings: DEFAULT_SETTINGS });
  });

  it('round-trips progress and settings', () => {
    const s = memory();
    const progress = recordFailure(recordPass(EMPTY_PROGRESS, 1, metrics, 'L1: IN A\n    JMP L1\n'), 2);
    const settings = { effects: false, speed: 'turbo' as const, sound: true };
    expect(save(s, { progress, settings })).toBe(true);
    expect(load(s)).toEqual({ progress, settings });
  });

  it('a storage that throws falls back to defaults and reports the failed save', () => {
    expect(load(throwing)).toEqual({ progress: EMPTY_PROGRESS, settings: DEFAULT_SETTINGS });
    expect(save(throwing, { progress: EMPTY_PROGRESS, settings: DEFAULT_SETTINGS })).toBe(false);
    expect(load(null)).toEqual({ progress: EMPTY_PROGRESS, settings: DEFAULT_SETTINGS });
  });

  it('corrupt or foreign data gives defaults', () => {
    for (const raw of ['{', 'null', '[]', '42', '{"version":2}', '{"version":1,"progress":7}']) {
      const s = memory();
      s.data.set(STORAGE_KEY, raw);
      expect(load(s)).toEqual({ progress: EMPTY_PROGRESS, settings: DEFAULT_SETTINGS });
    }
  });

  it('progress from an older generator version keeps passes but drops best scores', () => {
    const s = memory();
    s.data.set(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        settings: { effects: false, speed: 'fast', sound: true },
        progress: { levels: { 1: { passed: true, best: metrics, bestProgram: 'IN A\n', failedSubmissions: 2 } } },
      }),
    );
    expect(load(s)).toEqual({
      settings: { effects: false, speed: 'fast', sound: true },
      progress: { levels: { 1: { passed: true, best: null, bestProgram: null, failedSubmissions: 2 } } },
    });
  });

  it('saves record the generator version', () => {
    const s = memory();
    save(s, { progress: EMPTY_PROGRESS, settings: DEFAULT_SETTINGS });
    expect(JSON.parse(s.data.get(STORAGE_KEY) ?? '{}').generatorVersion).toBe(GENERATOR_VERSION);
  });

  it('keeps the good parts of partly bad data', () => {
    const s = memory();
    s.data.set(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        generatorVersion: GENERATOR_VERSION,
        settings: { effects: false, speed: 'warp', sound: 'loud' },
        progress: {
          levels: {
            1: { passed: true, best: metrics, bestProgram: 'IN A\n', failedSubmissions: 1 },
            2: { passed: 'yes' },
            3: { passed: true, best: { cycles: 'x' }, bestProgram: 5, failedSubmissions: -4 },
            99: { passed: true, best: null, bestProgram: null, failedSubmissions: 0 },
          },
        },
      }),
    );
    expect(load(s)).toEqual({
      settings: { effects: false, speed: 'normal', sound: false },
      progress: {
        levels: {
          1: { passed: true, best: metrics, bestProgram: 'IN A\n', failedSubmissions: 1 },
          3: { passed: true, best: null, bestProgram: null, failedSubmissions: 0 },
        },
      },
    });
  });
});
