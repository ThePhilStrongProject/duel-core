/**
 * Inspect generated puzzles, or write the golden snapshot.
 *
 *   pnpm gen --level 3 --seed foo      print one puzzle
 *   pnpm gen --level 3 --json          print it as JSON
 *   pnpm gen --golden                  write golden/v{GENERATOR_VERSION}.json
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  DEFAULT_CAMPAIGN_SEED,
  GENERATOR_VERSION,
  GOLDEN_CASES,
  type Puzzle,
  type Test,
  disassemble,
  generatePuzzle,
} from '../src/core/index.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const goldenPath = (version: number) => resolve(root, `src/core/generator/golden/v${version}.json`);

const { values } = parseArgs({
  options: {
    level: { type: 'string', default: '1' },
    seed: { type: 'string', default: DEFAULT_CAMPAIGN_SEED },
    tier: { type: 'string', default: '0' },
    json: { type: 'boolean', default: false },
    golden: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
  },
});

const fmtTest = (t: Test) => `  in:   ${JSON.stringify(t.input)}\n  want: ${JSON.stringify(t.expected)}`;

function describePuzzle(p: Puzzle): string {
  const maps = p.recipe.maps.map((m) => ('k' in m ? `${m.kind} ${m.k}` : m.kind)).join(', ') || 'none';
  return [
    `TICKET ${p.ticket}: ${p.title}`,
    `seed:      ${p.seed}`,
    `spec:      ${p.spec}`,
    `recipe:    ${p.recipe.structure}; maps: ${maps}`,
    `par:       cycles ${p.par.cycles.toFixed(1)} (total ${p.par.totalCycles}), size ${p.par.size}, cost ${p.par.cost}`,
    '',
    'reference:',
    ...disassemble(p.reference)
      .trimEnd()
      .split('\n')
      .map((l) => `  ${l}`),
    '',
    'example:',
    fmtTest(p.example),
    '',
    ...p.hidden.map((t, i) => `hidden ${String(i + 1).padStart(2)}:\n${fmtTest(t)}`),
  ].join('\n');
}

if (values.golden) {
  const path = goldenPath(GENERATOR_VERSION);
  if (existsSync(path) && !values.force) {
    console.error(
      `${path} already exists. Golden puzzles for a released version must not change: ` +
        'bump GENERATOR_VERSION instead (or pass --force if this version is unreleased).',
    );
    process.exit(1);
  }
  const puzzles = GOLDEN_CASES.map((c) => generatePuzzle({ level: c.level, campaignSeed: c.campaignSeed }));
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify({ generatorVersion: GENERATOR_VERSION, puzzles }, null, 1)}\n`);
  console.log(`wrote ${puzzles.length} puzzles to ${path}`);
} else {
  const p = generatePuzzle({ tier: Number(values.tier), level: Number(values.level), campaignSeed: values.seed });
  console.log(values.json ? JSON.stringify(p, null, 2) : describePuzzle(p));
}
