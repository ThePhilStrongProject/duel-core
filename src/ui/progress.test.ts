import { describe, expect, it } from 'vitest';
import type { Metrics } from '../core/score.ts';
import { EMPTY_PROGRESS, type Progress, isBetter, levelStatus, recordFailure, recordPass, unlockedLevels } from './progress.ts';

const passed = { passed: true, best: null, bestProgram: null, failedSubmissions: 0 };

describe('progress', () => {
  it('only level 1 is open at the start', () => {
    expect([1, 2, 9].map((l) => levelStatus(EMPTY_PROGRESS, l))).toEqual(['open', 'locked', 'locked']);
    expect(unlockedLevels(EMPTY_PROGRESS, 9)).toEqual([1]);
  });

  it('passing a level opens the next', () => {
    const p: Progress = { levels: { 1: passed, 2: passed } };
    expect([1, 2, 3, 4].map((l) => levelStatus(p, l))).toEqual(['passed', 'passed', 'open', 'locked']);
    expect(unlockedLevels(p, 9)).toEqual([1, 2, 3]);
  });

  it('a failed attempt does not open the next level', () => {
    const p: Progress = { levels: { 1: { passed: false, best: null, bestProgram: null, failedSubmissions: 3 } } };
    expect(levelStatus(p, 2)).toBe('locked');
  });
});

const m = (totalCycles: number, size = 4, cost = 4): Metrics => ({
  cycles: totalCycles / 21,
  totalCycles,
  testCount: 21,
  size,
  cost,
});

describe('recording submissions', () => {
  it('a pass marks the level passed and stores the score and program', () => {
    const p = recordPass(EMPTY_PROGRESS, 1, m(400), 'IN A\n');
    expect(p.levels[1]).toEqual({ passed: true, best: m(400), bestProgram: 'IN A\n', failedSubmissions: 0 });
    expect(levelStatus(p, 2)).toBe('open');
    expect(EMPTY_PROGRESS.levels).toEqual({});
  });

  it('keeps the best: fewer cycles, then smaller size, then lower cost', () => {
    let p = recordPass(EMPTY_PROGRESS, 1, m(400), 'a');
    p = recordPass(p, 1, m(500), 'worse');
    expect(p.levels[1]?.bestProgram).toBe('a');
    p = recordPass(p, 1, m(400, 3), 'smaller');
    expect(p.levels[1]?.bestProgram).toBe('smaller');
    p = recordPass(p, 1, m(400, 3, 2), 'cheaper');
    expect(p.levels[1]?.bestProgram).toBe('cheaper');
    p = recordPass(p, 1, m(399, 9, 9), 'faster');
    expect(p.levels[1]?.best).toEqual(m(399, 9, 9));
  });

  it('isBetter is strict', () => {
    expect(isBetter(m(400), m(400))).toBe(false);
    expect(isBetter(m(400), null)).toBe(true);
  });

  it('failures are counted and do not pass the level', () => {
    let p = recordFailure(EMPTY_PROGRESS, 3);
    p = recordFailure(p, 3);
    expect(p.levels[3]).toEqual({ passed: false, best: null, bestProgram: null, failedSubmissions: 2 });
    p = recordPass(p, 3, m(10), 'x');
    expect(p.levels[3]?.failedSubmissions).toBe(2);
    expect(p.levels[3]?.passed).toBe(true);
  });
});
