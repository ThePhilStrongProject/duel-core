import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, STEPS_PER_SECOND, nextSpeed } from './settings.ts';

describe('settings', () => {
  it('effects default on, speed normal, sound off', () => {
    expect(DEFAULT_SETTINGS).toEqual({ effects: true, speed: 'normal', sound: false });
  });

  it('cycles run speeds in order and wraps', () => {
    expect(nextSpeed('slow')).toBe('normal');
    expect(nextSpeed('normal')).toBe('fast');
    expect(nextSpeed('fast')).toBe('turbo');
    expect(nextSpeed('turbo')).toBe('slow');
  });

  it('speeds get faster', () => {
    expect(STEPS_PER_SECOND.slow).toBeLessThan(STEPS_PER_SECOND.normal);
    expect(STEPS_PER_SECOND.normal).toBeLessThan(STEPS_PER_SECOND.fast);
    expect(STEPS_PER_SECOND.fast).toBeLessThan(STEPS_PER_SECOND.turbo);
  });
});

