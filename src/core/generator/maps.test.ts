import { describe, expect, it } from 'vitest';
import { assemble } from '../assembler.ts';
import { run } from '../machine.ts';
import { MAP_KINDS, type MapStep, composeMaps, emitMaps, inputBound, mapsWording } from './maps.ts';

const SAMPLE_MAPS: MapStep[] = [
  { kind: 'double' },
  { kind: 'triple' },
  { kind: 'quadruple' },
  { kind: 'add', k: 1 },
  { kind: 'add', k: 20 },
  { kind: 'subtract', k: 7 },
  { kind: 'negate' },
];

/** Run the emitted template on x through the real interpreter. */
function viaMachine(maps: MapStep[], x: number, t: 'A' | 'B', s: 'A' | 'B'): number {
  const text = `IN ${t}\n${emitMaps(maps, t, s).join('\n')}\nOUT ${t}`;
  const r = assemble(text);
  if ('errors' in r) throw new Error(JSON.stringify(r.errors));
  const out = run(r.program, [x]).machine.output;
  return out[0] as number;
}

describe('maps', () => {
  it('lists all six map kinds', () => {
    expect(MAP_KINDS).toEqual(['double', 'triple', 'quadruple', 'add', 'subtract', 'negate']);
  });

  it.each([
    [[{ kind: 'double' }], 2, 0],
    [[{ kind: 'triple' }], 3, 0],
    [[{ kind: 'quadruple' }], 4, 0],
    [[{ kind: 'add', k: 5 }], 1, 5],
    [[{ kind: 'subtract', k: 5 }], 1, -5],
    [[{ kind: 'negate' }], -1, 0],
    [[], 1, 0],
    [[{ kind: 'double' }, { kind: 'add', k: 3 }], 2, 3],
    [[{ kind: 'add', k: 3 }, { kind: 'double' }], 2, 6],
    [[{ kind: 'subtract', k: 4 }, { kind: 'negate' }], -1, 4],
  ] as [MapStep[], number, number][])('compose %j = (%i, %i)', (maps, f, c) => {
    expect(composeMaps(maps)).toEqual({ f, c });
  });

  it.each([
    [[], 999],
    [[{ kind: 'double' }], 499],
    [[{ kind: 'add', k: 20 }], 979],
    [[{ kind: 'quadruple' }, { kind: 'subtract', k: 20 }], 244],
    [[{ kind: 'negate' }], 999],
  ] as [MapStep[], number][])('input bound for %j is %i', (maps, b) => {
    expect(inputBound(maps)).toBe(b);
  });

  it('words a chain with ", then "', () => {
    expect(mapsWording([{ kind: 'double' }, { kind: 'add', k: 3 }])).toBe('doubled, then plus 3');
    expect(mapsWording([{ kind: 'quadruple' }])).toBe('multiplied by 4');
    expect(mapsWording([{ kind: 'subtract', k: 2 }, { kind: 'negate' }, { kind: 'triple' }])).toBe(
      'minus 2, then negated, then tripled',
    );
    expect(mapsWording([])).toBe('');
  });

  it('emits the templates from GENERATOR.md', () => {
    expect(emitMaps([{ kind: 'triple' }], 'A', 'B')).toEqual(['MOV B, A', 'ADD A, A', 'ADD A, B']);
    expect(emitMaps([{ kind: 'negate' }], 'B', 'A')).toEqual(['MOV A, 0', 'SUB A, B', 'MOV B, A']);
    expect(emitMaps([{ kind: 'quadruple' }, { kind: 'add', k: 9 }], 'A', 'B')).toEqual([
      'ADD A, A',
      'ADD A, A',
      'ADD A, 9',
    ]);
  });

  it('each template computes f·x + c on the machine, for both register roles', () => {
    for (const m of SAMPLE_MAPS) {
      const { f, c } = composeMaps([m]);
      for (const x of [-200, -1, 0, 1, 37, 200]) {
        expect(viaMachine([m], x, 'A', 'B')).toBe(f * x + c);
        expect(viaMachine([m], x, 'B', 'A')).toBe(f * x + c);
      }
    }
  });

  it('chains compute the composed map on the machine', () => {
    const chain: MapStep[] = [{ kind: 'add', k: 4 }, { kind: 'triple' }, { kind: 'negate' }];
    const { f, c } = composeMaps(chain);
    for (const x of [-50, 0, 50]) expect(viaMachine(chain, x, 'A', 'B')).toBe(f * x + c);
  });
});
