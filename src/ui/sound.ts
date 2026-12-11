/**
 * Optional sound (docs/UI.md "Sound"): generated Web Audio tones, no audio
 * files. Everything here fails quietly: no Web Audio, or a browser that
 * refuses to start it, just means silence.
 */

export type Cue = 'step' | 'fail' | 'pass';

export interface Tone {
  freq: number;
  /** Seconds after the cue starts. */
  at: number;
  /** Seconds. */
  dur: number;
  type: OscillatorType;
  /** Peak gain, kept low: the sound should be soft. */
  gain: number;
}

export const CUES: Readonly<Record<Cue, readonly Tone[]>> = {
  // A soft relay click: a very short, quiet square-wave tick.
  step: [{ freq: 1400, at: 0, dur: 0.012, type: 'square', gain: 0.025 }],
  // A low beep.
  fail: [{ freq: 160, at: 0, dur: 0.28, type: 'square', gain: 0.05 }],
  // A short rising chime.
  pass: [
    { freq: 660, at: 0, dur: 0.14, type: 'sine', gain: 0.08 },
    { freq: 880, at: 0.1, dur: 0.14, type: 'sine', gain: 0.08 },
    { freq: 1320, at: 0.2, dur: 0.22, type: 'sine', gain: 0.07 },
  ],
};

export interface Sound {
  play(cue: Cue): void;
}

function browserAudio(): AudioContext | null {
  const Ctor = globalThis.AudioContext as typeof AudioContext | undefined;
  return Ctor ? new Ctor() : null;
}

/** The audio context is created on first play, which always follows a click. */
export function createSound(makeContext: () => AudioContext | null = browserAudio): Sound {
  let ctx: AudioContext | null | undefined;
  return {
    play(cue) {
      try {
        if (ctx === undefined) ctx = makeContext();
        if (ctx === null) return;
        if (ctx.state === 'suspended') void ctx.resume();
        const start = ctx.currentTime;
        for (const t of CUES[cue]) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = t.type;
          osc.frequency.value = t.freq;
          // Quick attack and decay so tones never click harshly.
          gain.gain.setValueAtTime(0, start + t.at);
          gain.gain.linearRampToValueAtTime(t.gain, start + t.at + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + t.at + t.dur);
          osc.connect(gain).connect(ctx.destination);
          osc.start(start + t.at);
          osc.stop(start + t.at + t.dur + 0.02);
        }
      } catch {
        ctx = null;
      }
    },
  };
}

/** One shared player for the app. */
export const sound = createSound();
