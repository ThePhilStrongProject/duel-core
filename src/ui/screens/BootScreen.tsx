import { useEffect, useState } from 'react';

const LINES = [
  'Duel Core sys rev 0',
  '',
  'CPU ............. bare metal',
  'Registers ....... A B ok',
  'Memory check .... none fitted',
  'Stack ........... none fitted',
  'Clock ........... ok',
  'Instruction set . 9 ops',
  '',
  'Ready',
];

const BOOT_MS = 2000;

/** About two seconds of boot text, then the level list. Any click skips. */
export function BootScreen({ onDone, reducedMotion }: { onDone: () => void; reducedMotion: boolean }) {
  const [shown, setShown] = useState(reducedMotion ? LINES.length : 1);

  useEffect(() => {
    const timers: number[] = [];
    if (!reducedMotion) {
      const step = (BOOT_MS * 0.8) / LINES.length;
      for (let i = 2; i <= LINES.length; i++) timers.push(window.setTimeout(() => setShown(i), step * (i - 1)));
    }
    timers.push(window.setTimeout(onDone, BOOT_MS));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [onDone, reducedMotion]);

  return (
    <button type="button" className="boot" onClick={onDone} aria-label="Skip start-up">
      {LINES.slice(0, shown).map((line, i) => (
        <span key={i} className={i === shown - 1 ? 'cursor' : undefined}>
          {line || ' '}
        </span>
      ))}
      <span className="muted spacer-bottom">Click to skip</span>
    </button>
  );
}
