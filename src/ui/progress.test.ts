import { describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS, type Progress, levelStatus, unlockedLevels } from './progress.ts';

const passed = { passed: true, best: null, failedSubmissions: 0 };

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
    const p: Progress = { levels: { 1: { passed: false, best: null, failedSubmissions: 3 } } };
    expect(levelStatus(p, 2)).toBe('locked');
  });
});
