/**
 * Puzzle generation (docs/GENERATOR.md). Expected outputs come from
 * running the reference program, never from separate logic.
 */
import { assemble } from '../assembler.ts';
import type { Program } from '../isa.ts';
import { run } from '../machine.ts';
import { cyrb128, createRng, type Rng } from '../rng.ts';
import { metrics } from '../score.ts';
import { LEVELS, type LevelDef } from './levels.ts';
import { composeMaps, drawMap, inputBound } from './maps.ts';
import { STRUCTURES } from './structures.ts';
import type { MapStep, Puzzle, Recipe, StructureKind, Test } from './types.ts';
import { GENERATOR_VERSION } from './version.ts';

export const DEFAULT_CAMPAIGN_SEED = 'campaign';
const HIDDEN_RANDOM_TESTS = 16;
const MAX_ATTEMPTS = 10_000;

export function seedString(tier: number, level: number, campaignSeed: string): string {
  return `${GENERATOR_VERSION}|t${tier}|l${level}|${campaignSeed}`;
}

export function buildReference(recipe: Recipe): Program {
  const text = STRUCTURES[recipe.structure].template(recipe.maps);
  const r = assemble(text);
  if ('errors' in r) throw new Error(`bad template for ${recipe.structure}: ${JSON.stringify(r.errors)}`);
  return r.program;
}

export function specFor(recipe: Recipe): string {
  return STRUCTURES[recipe.structure].spec(recipe.maps);
}

export function titleFor(recipe: Recipe): string {
  return STRUCTURES[recipe.structure].title(recipe.maps);
}

/** Draw a map chain for the level, rejecting unusable chains (docs + plan defaults). */
function drawChain(rng: Rng, def: LevelDef, structure: StructureKind): MapStep[] {
  const count = rng.pick(def.mapCounts);
  if (count === 0) return [];
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const maps = Array.from({ length: count }, () => drawMap(rng, def.mapPool));
    const { f, c } = composeMaps(maps);
    if (new Set(maps.map((m) => m.kind)).size !== maps.length) continue; // no repeated kind
    if (f === 1 && c === 0) continue; // chain cancels out
    if (inputBound(maps) < 5) continue;
    if (structure === 'GROUP_COUNT' && (Math.abs(5 * f + c) > 999 || Math.abs(c) > 999)) continue;
    return maps;
  }
  throw new Error('could not draw a map chain');
}

/** Build a test by running the reference; also returns its cycle count for par. */
function testFor(reference: Program, items: number[][]): { test: Test; cycles: number } {
  const input = items.flat();
  const r = run(reference, input);
  if (r.outcome !== 'halted') throw new Error('reference program did not halt');
  return { test: { input, expected: [...r.machine.output] }, cycles: r.machine.cycles };
}

export interface GenerateOptions {
  tier?: number;
  level: number;
  campaignSeed?: string;
}

export function generatePuzzle({ tier = 0, level, campaignSeed = DEFAULT_CAMPAIGN_SEED }: GenerateOptions): Puzzle {
  if (tier !== 0) throw new RangeError(`tier ${tier} does not exist yet`);
  const def = LEVELS[level - 1];
  if (!Number.isInteger(level) || def === undefined) throw new RangeError(`no level ${level} in tier ${tier}`);

  const seed = seedString(tier, level, campaignSeed);
  const rng = createRng(seed);

  const structure = rng.pick(def.structures);
  const maps = drawChain(rng, def, structure);
  const recipe: Recipe = { structure, maps };
  const s = STRUCTURES[structure];
  const reference = buildReference(recipe);

  // Draw order is part of the generated puzzle: changing it needs a version bump.
  const built = [
    testFor(reference, s.example(rng, maps)),
    testFor(reference, []),
    testFor(reference, [s.item(rng, maps)]),
    testFor(reference, s.edge(rng, maps)),
    testFor(reference, s.structureEdge(rng, maps)),
  ];
  for (let i = 0; i < HIDDEN_RANDOM_TESTS; i++) {
    const n = rng.int(5, 30);
    built.push(testFor(reference, Array.from({ length: n }, () => s.item(rng, maps))));
  }
  const [example, ...hidden] = built.map((b) => b.test) as [Test, ...Test[]];
  const m = metrics(
    reference,
    built.map((b) => b.cycles),
  );

  return {
    generatorVersion: GENERATOR_VERSION,
    seed,
    tier,
    level,
    ticket: String(cyrb128(seed)[0] % 10000).padStart(4, '0'),
    title: s.title(maps),
    spec: s.spec(maps),
    recipe,
    example,
    hidden,
    reference,
    par: { cycles: m.cycles, totalCycles: m.totalCycles, size: m.size, cost: m.cost },
  };
}
