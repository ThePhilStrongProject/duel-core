import { useEffect, useMemo, useReducer } from 'react';
import { type Program, generatePuzzle } from '../../core/index.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { formatCycles, ticketLine } from '../format.ts';
import { MachinePane } from '../puzzle/MachinePane.tsx';
import { Palette } from '../puzzle/Palette.tsx';
import { ProgramPane } from '../puzzle/ProgramPane.tsx';
import { StatusBar } from '../puzzle/StatusBar.tsx';
import { TapesPane } from '../puzzle/TapesPane.tsx';
import { createSession, reduce } from '../puzzle/session.ts';
import type { PuzzleRef } from '../screens.ts';
import { type RunSpeed, STEPS_PER_SECOND } from '../settings.ts';

interface Props {
  puzzle: PuzzleRef;
  speed: RunSpeed;
  onLevels: () => void;
  onSettings: () => void;
}

const EMPTY: Program = { instructions: [], labels: {} };

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

export function PuzzleScreen({ puzzle: ref, speed, onLevels, onSettings }: Props) {
  const puzzle = useMemo(() => generatePuzzle(ref), [ref]);
  const [s, dispatch] = useReducer(reduce, undefined, () => createSession(EMPTY, puzzle.example));

  // RUN: one step per tick at the chosen speed.
  useEffect(() => {
    if (!s.running) return;
    const id = window.setInterval(() => dispatch({ type: 'tick' }), 1000 / STEPS_PER_SECOND[speed]);
    return () => window.clearInterval(id);
  }, [s.running, speed]);

  // Optional keyboard shortcuts. Never required: every action has a button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = s.program.instructions.length;
      switch (e.key) {
        case 's':
        case 'S':
          dispatch({ type: 'step' });
          break;
        case 'r':
        case 'R':
          dispatch({ type: s.running ? 'pause' : 'run' });
          break;
        case 'Delete':
        case 'Backspace':
          dispatch({ type: 'delete' });
          break;
        case 'ArrowUp':
          if (n > 0) dispatch({ type: 'select', line: s.selected === null ? n - 1 : Math.max(0, s.selected - 1) });
          break;
        case 'ArrowDown':
          if (n > 0) dispatch({ type: 'select', line: s.selected === null ? 0 : Math.min(n - 1, s.selected + 1) });
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s.running, s.selected, s.program.instructions.length]);

  return (
    <>
      <Header
        right={
          <>
            <span>Single player</span>
            <Button onClick={onLevels}>[Levels]</Button>
            <Button onClick={onSettings}>[Settings]</Button>
          </>
        }
      />
      <div className="row">
        <span>{ticketLine(puzzle.ticket, puzzle.spec)}</span>
        <span className="spacer">Par: {formatCycles(puzzle.par.cycles)}</span>
      </div>
      <div className="panes">
        <ProgramPane session={s} dispatch={dispatch} />
        <MachinePane session={s} />
        <TapesPane session={s} />
      </div>
      <Palette session={s} dispatch={dispatch} />
      <StatusBar session={s} dispatch={dispatch} onSubmit={() => undefined} />
    </>
  );
}
