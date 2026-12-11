import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GENERATOR_VERSION, GOLDEN_CASES, type Puzzle, generatePuzzle } from '../src/core/index.ts';

/**
 * Golden puzzles (docs/GENERATOR.md). If this fails because puzzles changed,
 * the change alters existing seeds: bump GENERATOR_VERSION and run
 * `pnpm gen --golden` to write the new version's snapshot.
 */
const path = resolve(import.meta.dirname, `../src/core/generator/golden/v${GENERATOR_VERSION}.json`);

describe(`golden puzzles (generator v${GENERATOR_VERSION})`, () => {
  it('a snapshot exists for the current generator version', () => {
    expect(existsSync(path), `missing ${path}: run \`pnpm gen --golden\``).toBe(true);
  });

  const golden: { generatorVersion: number; puzzles: Puzzle[] } = existsSync(path)
    ? (JSON.parse(readFileSync(path, 'utf8')) as { generatorVersion: number; puzzles: Puzzle[] })
    : { generatorVersion: -1, puzzles: [] };

  it('the snapshot is for this version and covers every golden case', () => {
    expect(golden.generatorVersion).toBe(GENERATOR_VERSION);
    expect(golden.puzzles.map((p) => p.seed)).toEqual(
      GOLDEN_CASES.map((c) => `${GENERATOR_VERSION}|t0|l${c.level}|${c.campaignSeed}`),
    );
  });

  it.each(GOLDEN_CASES.map((c, i) => [c.level, c.campaignSeed, i] as const))(
    'level %i, seed %j is unchanged',
    (level, campaignSeed, i) => {
      expect(
        generatePuzzle({ level, campaignSeed }),
        'generated puzzle changed: bump GENERATOR_VERSION and run `pnpm gen --golden`',
      ).toEqual(golden.puzzles[i]);
    },
  );
});
