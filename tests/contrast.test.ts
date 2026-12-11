import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** WCAG 2.1 contrast checks on the rev0 tokens (PLAN.md M7 accessibility pass). */
const css = readFileSync(new URL('../src/ui/themes/rev0.css', import.meta.url), 'utf8');

function token(name: string): string {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css);
  if (!m?.[1]) throw new Error(`token --${name} is not a hex colour`);
  return m[1];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// The screen background is a radial gradient; its lightest stop is the worst case for light text.
const SCREEN_LIGHTEST = '#0a120d';

describe('rev0 contrast', () => {
  it('the contrast helper matches known values', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it('body text and muted text reach 4.5:1 on the screen', () => {
    expect(contrast(token('fg'), SCREEN_LIGHTEST)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('muted'), SCREEN_LIGHTEST)).toBeGreaterThanOrEqual(4.5);
  });

  it('inverse video reaches 4.5:1', () => {
    expect(contrast(token('fg-inverse'), token('fg'))).toBeGreaterThanOrEqual(4.5);
  });

  it('control borders (fields, keys) reach 3:1 on the screen', () => {
    expect(contrast(token('line'), SCREEN_LIGHTEST)).toBeGreaterThanOrEqual(3);
  });
});
