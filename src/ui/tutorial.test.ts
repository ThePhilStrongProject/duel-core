import { describe, expect, it } from 'vitest';
import { assemble, disassemble } from '../core/assembler.ts';
import { generatePuzzle } from '../core/generator/index.ts';
import { metrics, runTests } from '../core/score.ts';
import { EMPTY_PROGRESS, recordPass } from './progress.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { type StorageLike, load, save } from './storage.ts';
import { TUTORIAL_LEVELS, nextTutorialLevel, tutorialStatus } from './tutorial.ts';

describe('tutorial', () => {
  it('is levels 1, 3 and 4, in that order', () => {
    expect(TUTORIAL_LEVELS).toEqual([1, 3, 4]);
    expect(nextTutorialLevel(1)).toBe(3);
    expect(nextTutorialLevel(3)).toBe(4);
    expect(nextTutorialLevel(4)).toBeNull();
    expect(nextTutorialLevel(2)).toBeNull();
  });

  it('levels outside the tutorial are never open', () => {
    expect(tutorialStatus(EMPTY_PROGRESS, 2)).toBe('locked');
    expect(tutorialStatus(EMPTY_PROGRESS, 9)).toBe('locked');
  });

  it('done-when: the 3 levels play in order and survive a reload', () => {
    const data = new Map<string, string>();
    const storage: StorageLike = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
    let progress = EMPTY_PROGRESS;

    for (const level of TUTORIAL_LEVELS) {
      expect(tutorialStatus(progress, level)).toBe('open');
      const next = nextTutorialLevel(level);
      if (next !== null) expect(tutorialStatus(progress, next)).toBe('locked');

      const puzzle = generatePuzzle({ level });
      const text = disassemble(puzzle.reference);
      const result = runTests(puzzle.reference, [puzzle.example, ...puzzle.hidden]);
      expect(result.pass).toBe(true);
      if (!result.pass) return;
      progress = recordPass(progress, level, metrics(puzzle.reference, result.cycles), text);

      save(storage, { progress, settings: DEFAULT_SETTINGS });
      progress = load(storage).progress;
      expect(tutorialStatus(progress, level)).toBe('passed');
      expect('program' in assemble(progress.levels[level]?.bestProgram ?? '')).toBe(true);
    }
  });
});
