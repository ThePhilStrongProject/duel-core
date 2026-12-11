import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

/**
 * Start-up screen: a 2000s PC BIOS power-on self test, then the words
 * "Duel Core" lift out of the processor line and grow to fill the screen in
 * the terminal's colour before the game starts. Shown once a session; any
 * click skips ahead. With reduced motion the lines appear at once and the
 * big title appears without growing.
 */

type Phase = 'post' | 'lift' | 'grow' | 'fade';

interface Point {
  x: number;
  y: number;
}

const LINE_MS = 260;
const LINES = 8;
const LIFT_AT = LINES * LINE_MS + 700;
const GROW_MS = 1400;
const HOLD_MS = 2000;
const FADE_MS = 300;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="bios-row">
      <span className="bios-label">{label}</span>
      {children}
    </span>
  );
}

/** A spoof power-saving badge: a star that has nodded off. */
function Badge() {
  return (
    <svg className="bios-badge" viewBox="0 0 200 104" role="img" aria-label="Energy Indifferent badge">
      <rect x="1.5" y="1.5" width="197" height="101" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M14 86 Q92 34 186 60" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(150 30) rotate(24)">
        <path
          d="M0 -15 L4.4 -6 L14.3 -4.6 L7.1 2.3 L8.8 12.1 L0 7.5 L-8.8 12.1 L-7.1 2.3 L-14.3 -4.6 L-4.4 -6 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M-5 -1 h3 M2 -1 h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </g>
      <text className="bios-badge-dim" x="168" y="18" fontSize="16">
        z
      </text>
      <text className="bios-badge-dim" x="180" y="12" fontSize="12">
        z
      </text>
      <text className="bios-badge-bright" x="22" y="58" fontSize="32" transform="skewX(-12)">
        energy
      </text>
      <text x="100" y="96" fontSize="16" textAnchor="middle">
        INDIFFERENT
      </text>
    </svg>
  );
}

export function BootScreen({ onDone, reducedMotion }: { onDone: () => void; reducedMotion: boolean }) {
  const [shown, setShown] = useState(reducedMotion ? LINES : 0);
  const [memDone, setMemDone] = useState(reducedMotion);
  const [phase, setPhase] = useState<Phase>('post');
  const [start, setStart] = useState<Point | null>(null);
  const cpuRef = useRef<HTMLSpanElement>(null);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const after = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const lift = useCallback(() => {
    clear();
    const r = cpuRef.current?.getBoundingClientRect();
    setStart(r ? { x: r.left, y: r.top } : { x: 0, y: 0 });
    if (reducedMotion) {
      setPhase('grow');
      after(HOLD_MS, onDone);
      return;
    }
    setPhase('lift');
    // A short beat so the title is drawn in place before it starts to grow.
    after(50, () => setPhase('grow'));
    after(GROW_MS + HOLD_MS, () => setPhase('fade'));
    after(GROW_MS + HOLD_MS + FADE_MS, onDone);
  }, [onDone, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) {
      after(1000, lift);
    } else {
      for (let i = 1; i <= LINES; i++) after(i * LINE_MS, () => setShown(i));
      after(3 * LINE_MS + 250, () => setMemDone(true));
      after(LIFT_AT, lift);
    }
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once; lift is stable for the screen's life.
  }, []);

  const skip = () => {
    if (phase === 'post') {
      setShown(LINES);
      setMemDone(true);
      // Let the full list render so the processor line is in place to measure.
      clear();
      after(60, lift);
    } else {
      clear();
      onDone();
    }
  };

  const lifted = phase !== 'post';
  const titleStyle = lifted && phase === 'lift' && start ? { left: start.x, top: start.y } : undefined;

  return (
    <button type="button" className="bios" data-phase={phase} onClick={skip} aria-label="Skip start-up">
      <span className="bios-post">
        <span className="bios-head">
          <span className="bios-col">
            <span className="bios-bright">Duel Core Modular BIOS v2.06, An Energy-Indifferent Ally</span>
            <span>Copyright (C) 2003, Duel Core Systems, Inc.</span>
          </span>
          <Badge />
        </span>
        <span className="bios-gap" />
        <span className="bios-cyan">DCB-2003 Puzzle Board, Rev 0</span>
        <span className="bios-gap" />
        {shown >= 1 ? (
          <Row label="Main Processor">
            <span>: </span>
            <span ref={cpuRef} className="bios-bright" style={{ visibility: lifted ? 'hidden' : 'visible' }}>
              Duel Core
            </span>
            <span>&nbsp;rev 0, 1 MHz</span>
          </Row>
        ) : null}
        {shown >= 2 ? <Row label="Registers">: A, B ........ OK</Row> : null}
        {shown >= 3 ? (
          <Row label="Memory Testing">: 0000K{memDone ? " OK  (none fitted, can't afford it)" : ''}</Row>
        ) : null}
        {shown >= 4 ? <Row label="Stack">: none fitted</Row> : null}
        <span className="bios-gap" />
        {shown >= 5 ? <Row label="Detecting Primary Master">&nbsp;... Puzzle Generator v1</Row> : null}
        {shown >= 6 ? <Row label="Detecting Primary Slave">&nbsp;... Assembler</Row> : null}
        {shown >= 7 ? (
          <Row label="Detecting Secondary Master">
            &nbsp;... <span className="bios-yellow">Rival (not connected)</span>
          </Row>
        ) : null}
        {shown >= 8 ? (
          <span className="bios-row">
            Verifying tickets ......... 9 found<span className="bios-cursor">_</span>
          </span>
        ) : null}
        <span className="bios-fill" />
        <span>Click anywhere to skip</span>
        <span className="bios-small">12/11/2026-DCB2003-REV0-00</span>
      </span>
      {lifted ? (
        <span className="bios-title" style={titleStyle} aria-hidden="true">
          Duel Core
        </span>
      ) : null}
    </button>
  );
}
