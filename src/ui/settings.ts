/** Player settings (docs/UI.md "Settings"). Saved to localStorage by storage.ts. */

export type RunSpeed = 'slow' | 'normal' | 'fast' | 'turbo';

export const RUN_SPEEDS: readonly RunSpeed[] = ['slow', 'normal', 'fast', 'turbo'];

/** Debugger steps per second for each run speed. */
export const STEPS_PER_SECOND: Readonly<Record<RunSpeed, number>> = {
  slow: 1,
  normal: 3,
  fast: 10,
  turbo: 60,
};

export interface Settings {
  /** Scanlines, vignette and flicker. Always off under prefers-reduced-motion. */
  effects: boolean;
  speed: RunSpeed;
  /** Relay click, failure beep and pass chime. Off by default (docs/UI.md). */
  sound: boolean;
}

export const DEFAULT_SETTINGS: Settings = { effects: true, speed: 'normal', sound: false };

export function nextSpeed(speed: RunSpeed): RunSpeed {
  return RUN_SPEEDS[(RUN_SPEEDS.indexOf(speed) + 1) % RUN_SPEEDS.length] as RunSpeed;
}
