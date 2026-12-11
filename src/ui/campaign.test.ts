import { describe, expect, it } from 'vitest';
import { assemble, disassemble } from '../core/assembler.ts';
import { LEVELS, generatePuzzle } from '../core/generator/index.ts';
import { metrics, runTests } from '../core/score.ts';
import { EMPTY_PROGRESS, levelStatus, recordPass } from './progress.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { type StorageLike, load, save } from './storage.ts';

describe('done-when: the 9 campaign levels play in order and survive a reload', () => {
  it('passing each level with its reference program opens the next, through save and load', () => {
    const data = new Map<string, string>();
    const storage: StorageLike = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
    let progress = EMPTY_PROGRESS;

    for (const { level } of LEVELS) {
      expect(levelStatus(progress, level)).toBe('open');
      if (level < LEVELS.length) expect(levelStatus(progress, level + 1)).toBe('locked');

      const puzzle = generatePuzzle({ level });
      const text = disassemble(puzzle.reference);
      const result = runTests(puzzle.reference, [puzzle.example, ...puzzle.hidden]);
      expect(result.pass).toBe(true);
      if (!result.pass) return;
      progress = recordPass(progress, level, metrics(puzzle.reference, result.cycles), text);

      // "Reload": save, then start again from what was saved.
      save(storage, { progress, settings: DEFAULT_SETTINGS });
      progress = load(storage).progress;
      expect(levelStatus(progress, level)).toBe('passed');
      const saved = progress.levels[level]?.bestProgram ?? '';
      const reassembled = assemble(saved);
      expect('program' in reassembled && reassembled.program.instructions).toEqual(puzzle.reference.instructions);
      expect(progress.levels[level]?.best?.totalCycles).toBe(puzzle.par.totalCycles);
    }
  });
});
