import { describe, expect, it } from 'vitest';
import { CUES, createSound } from './sound.ts';

describe('sound', () => {
  it('has a soft step click, a low failure beep, and a rising pass chime', () => {
    expect(CUES.step).toHaveLength(1);
    expect(CUES.fail[0]?.freq).toBeLessThan(300);
    const pass = CUES.pass.map((t) => t.freq);
    expect(pass.length).toBeGreaterThan(1);
    expect([...pass].sort((a, b) => a - b)).toEqual(pass);
    for (const tones of Object.values(CUES)) {
      for (const t of tones) expect(t.gain).toBeLessThanOrEqual(0.1);
    }
  });

  it('does nothing, without throwing, where Web Audio is missing', () => {
    const sound = createSound(() => null);
    expect(() => sound.play('pass')).not.toThrow();
  });

  it('does nothing when creating the audio context throws', () => {
    const sound = createSound(() => {
      throw new Error('NotAllowedError');
    });
    expect(() => sound.play('step')).not.toThrow();
  });
});
