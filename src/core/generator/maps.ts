/** Affine maps x -> f·x + c (docs/GENERATOR.md "Maps"). */
import type { Reg } from '../isa.ts';
import type { Rng } from '../rng.ts';
import type { MapKind, MapStep } from './types.ts';

export type { MapKind, MapStep } from './types.ts';

/** Every input and expected value stays within ±VALUE_LIMIT. */
export const VALUE_LIMIT = 999;

export const MAP_KINDS: readonly MapKind[] = ['double', 'triple', 'quadruple', 'add', 'subtract', 'negate'];

export function mapCoefficients(m: MapStep): { f: number; c: number } {
  switch (m.kind) {
    case 'double':
      return { f: 2, c: 0 };
    case 'triple':
      return { f: 3, c: 0 };
    case 'quadruple':
      return { f: 4, c: 0 };
    case 'add':
      return { f: 1, c: m.k };
    case 'subtract':
      return { f: 1, c: -m.k };
    case 'negate':
      return { f: -1, c: 0 };
  }
}

/** Compose a chain applied left to right into one (f, c). */
export function composeMaps(maps: readonly MapStep[]): { f: number; c: number } {
  let f = 1;
  let c = 0;
  for (const m of maps) {
    const step = mapCoefficients(m);
    f = step.f * f;
    c = step.f * c + step.c;
  }
  return { f, c: c === 0 ? 0 : c };
}

/** B = floor((999 - |c|) / |f|), integer only. Negative when no input is safe. */
export function inputBound(maps: readonly MapStep[]): number {
  const { f, c } = composeMaps(maps);
  const num = VALUE_LIMIT - Math.abs(c);
  if (num < 0) return -1;
  const den = Math.abs(f);
  return (num - (num % den)) / den;
}

function wording(m: MapStep): string {
  switch (m.kind) {
    case 'double':
      return 'doubled';
    case 'triple':
      return 'tripled';
    case 'quadruple':
      return 'multiplied by 4';
    case 'add':
      return `plus ${m.k}`;
    case 'subtract':
      return `minus ${m.k}`;
    case 'negate':
      return 'negated';
  }
}

/** "doubled, then plus 3". Empty for no maps. */
export function mapsWording(maps: readonly MapStep[]): string {
  return maps.map(wording).join(', then ');
}

/** Assembly lines for a chain, with target register t and scratch register s. */
export function emitMaps(maps: readonly MapStep[], t: Reg, s: Reg): string[] {
  return maps.flatMap((m): string[] => {
    switch (m.kind) {
      case 'double':
        return [`ADD ${t}, ${t}`];
      case 'triple':
        return [`MOV ${s}, ${t}`, `ADD ${t}, ${t}`, `ADD ${t}, ${s}`];
      case 'quadruple':
        return [`ADD ${t}, ${t}`, `ADD ${t}, ${t}`];
      case 'add':
        return [`ADD ${t}, ${m.k}`];
      case 'subtract':
        return [`SUB ${t}, ${m.k}`];
      case 'negate':
        return [`MOV ${s}, 0`, `SUB ${s}, ${t}`, `MOV ${t}, ${s}`];
    }
  });
}

export function drawMap(rng: Rng, pool: readonly MapKind[]): MapStep {
  const kind = rng.pick(pool);
  if (kind === 'add' || kind === 'subtract') return { kind, k: rng.int(1, 20) };
  return { kind };
}
