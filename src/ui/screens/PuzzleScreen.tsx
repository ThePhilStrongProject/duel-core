import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { type Metrics, type Program, disassemble, generatePuzzle } from '../../core/index.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { MODE_NAME, MODE_RULE, describeFailure, formatCycles, lineNumber, ticketLine } from '../format.ts';
import { MachinePane } from '../puzzle/MachinePane.tsx';
import { Palette } from '../puzzle/Palette.tsx';
import { ProgramPane } from '../puzzle/ProgramPane.tsx';
import { StatusBar } from '../puzzle/StatusBar.tsx';
import { TapesPane } from '../puzzle/TapesPane.tsx';
import { TextPane } from '../puzzle/TextPane.tsx';
import type { HelpTarget } from '../puzzle/describe.ts';
import { createSession, current, reduce } from '../puzzle/session.ts';
import { SubmissionRunner } from '../runner.ts';
import type { MatchContext, PuzzleRef } from '../screens.ts';
import { type RunSpeed, STEPS_PER_SECOND } from '../settings.ts';
import { sound } from '../sound.ts';

interface Props {
  puzzle: PuzzleRef;
  initialProgram: Program;
  /** Shown in the status bar when the puzzle opens, e.g. that a saved program was loaded. */
  openingNotice: string | null;
  speed: RunSpeed;
  soundOn: boolean;
  onLevels: () => void;
  onSettings: () => void;
  /** Called whenever the program changes, so leaving and coming back keeps it. */
  onDraft: (program: Program) => void;
  onPass: (metrics: Metrics, programText: string) => void;
  onFail: () => void;
  /** Set when the puzzle is a level of a match: the header names the rival and the ticket the mode. */
  match: MatchContext | null;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

export function PuzzleScreen({ puzzle: ref, initialProgram, openingNotice, speed, soundOn, onLevels, onSettings, onDraft, onPass, onFail, match }: Props) {
  const puzzle = useMemo(() => generatePuzzle(ref), [ref]);
  const tests = useMemo(() => [puzzle.example, ...puzzle.hidden], [puzzle]);
  const [s, dispatch] = useReducer(reduce, undefined, () => createSession(initialProgram, puzzle.example, openingNotice));
  const [submitting, setSubmitting] = useState<string | null>(null);
  const runner = useRef<SubmissionRunner | null>(null);
  /** Text being edited in the text view, or null for the mouse editor. */
  const [textView, setTextView] = useState<string | null>(null);
  /** The instruction or key under the pointer, explained in the help line. */
  const [help, setHelp] = useState<HelpTarget>(null);
  const cycles = current(s).cycles;

  // A relay click for every cycle the debugger executes.
  useEffect(() => {
    if (soundOn && cycles > 0) sound.play('step');
  }, [soundOn, cycles]);

  useEffect(() => {
    const r = new SubmissionRunner();
    runner.current = r;
    return () => r.dispose();
  }, []);

  useEffect(() => {
    onDraft(s.program);
  }, [s.program, onDraft]);

  const submit = async () => {
    const r = runner.current;
    if (r === null || s.program.instructions.length === 0) return;
    const program = s.program;
    dispatch({ type: 'pause' });
    setSubmitting(`Test 00/${lineNumber(tests.length - 1)}`);
    try {
      const { result, metrics } = await r.submit(program, tests, {
        onProgress: (p) => setSubmitting(`Test ${lineNumber(p.index)}/${p.total} ${p.pass ? 'OK' : 'Fail'}`),
      });
      if (result.pass && metrics) {
        if (soundOn) sound.play('pass');
        onPass(metrics, disassemble(program));
        return;
      }
      if (!result.pass) {
        const test = tests[result.testIndex] ?? puzzle.example;
        const n = `${lineNumber(result.testIndex)}/${tests.length}`;
        dispatch({ type: 'submitFailed', test, notice: `Failed test ${n}: ${describeFailure(result.failure)}` });
        if (soundOn) sound.play('fail');
        onFail();
      }
    } catch (e) {
      if (!isAbort(e)) {
        dispatch({ type: 'submitFailed', test: puzzle.example, notice: 'Submission error: try again' });
      }
    } finally {
      setSubmitting(null);
    }
  };

  // RUN: one step per tick at the chosen speed.
  useEffect(() => {
    if (!s.running) return;
    const id = window.setInterval(() => dispatch({ type: 'tick' }), 1000 / STEPS_PER_SECOND[speed]);
    return () => window.clearInterval(id);
  }, [s.running, speed]);

  // Optional keyboard shortcuts. Never required: every action has a button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (submitting !== null || isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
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
  }, [submitting, s.running, s.selected, s.program.instructions.length]);

  return (
    <>
      <Header
        right={
          <>
            <span>{match ? `vs ${match.rival}` : 'Tutorial'}</span>
            <Button onClick={onLevels}>{match ? '[Match]' : '[Levels]'}</Button>
            <Button onClick={onSettings}>[Settings]</Button>
          </>
        }
      />
      <div className="row">
        <span>{ticketLine(puzzle.ticket, puzzle.spec)}</span>
        <span className="spacer">Par: {formatCycles(puzzle.par.cycles)}</span>
        {match ? (
          <span className="inverse">
            {MODE_NAME[match.mode]}: {MODE_RULE[match.mode]}
          </span>
        ) : null}
      </div>
      {/* A disabled fieldset disables every control inside while a submission runs. */}
      <fieldset className="contents" disabled={submitting !== null}>
        <div className="panes">
          {textView === null ? (
            <ProgramPane
              session={s}
              dispatch={dispatch}
              onTextView={() => setTextView(disassemble(s.program))}
              help={help}
              onHelp={setHelp}
            />
          ) : (
            <TextPane
              initialText={textView}
              onApply={(program) => {
                dispatch({ type: 'setProgram', program });
                setTextView(null);
              }}
            />
          )}
          <MachinePane session={s} />
          <TapesPane session={s} />
        </div>
        <fieldset className="contents" disabled={textView !== null}>
          <Palette session={s} dispatch={dispatch} onHelp={setHelp} />
        </fieldset>
      </fieldset>
      <StatusBar
        session={s}
        dispatch={dispatch}
        onSubmit={() => void submit()}
        submitting={submitting}
        onCancel={() => runner.current?.cancel()}
      />
    </>
  );
}
