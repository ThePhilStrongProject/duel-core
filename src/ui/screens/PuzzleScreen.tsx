import { useMemo } from 'react';
import {
  OPS,
  OP_SPEC,
  type Operand,
  type Program,
  assemble,
  generatePuzzle,
  initialMachine,
} from '../../core/index.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { formatCycles, lineNumber, ticketLine } from '../format.ts';
import { machineArt, tapeRows } from '../puzzle/machineArt.ts';
import type { PuzzleRef } from '../screens.ts';

interface Props {
  puzzle: PuzzleRef;
  onLevels: () => void;
  onSettings: () => void;
}

/** M4: layout only. M5 makes the program editable and the debugger live. */
const LAYOUT_PROGRAM: Program = (() => {
  const r = assemble('loop: IN A\nADD A, A\nOUT A\nJMP loop');
  if ('errors' in r) throw new Error('bad layout program');
  return r.program;
})();

function fieldText(a: Operand): string {
  switch (a.kind) {
    case 'reg':
      return a.reg;
    case 'imm':
      return String(a.value);
    case 'target':
      return `@${lineNumber(a.index)}`;
  }
}

const LOCKED_OPS = 'CMP rev 1 · LOAD rev 2';

export function PuzzleScreen({ puzzle: ref, onLevels, onSettings }: Props) {
  const puzzle = useMemo(() => generatePuzzle(ref), [ref]);
  const program = LAYOUT_PROGRAM;
  const machine = initialMachine(puzzle.example.input);
  const selected = 3;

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
        <section className="pane pane--program" aria-label="Program">
          <h2 className="inverse">Program.asm</h2>
          <div className="program-lines">
            {program.instructions.map((ins, i) => (
              <div key={i} className={`program-line${i === selected ? ' program-line--selected' : ''}`}>
                <Button variant="token" aria-label={`Toggle breakpoint on line ${i + 1}`}>
                  .
                </Button>
                <Button variant="token">
                  {machine.pc === i ? '>' : ' '}
                  {lineNumber(i)} {ins.op.padEnd(4)}
                </Button>
                {ins.args.map((a, j) => (
                  <Button key={j} variant="token">
                    [{fieldText(a)}]
                  </Button>
                ))}
              </div>
            ))}
          </div>
          <p className="muted hint">
            Select a line, then click a key below to insert after it. Click a [field] to change it. Click . for a
            breakpoint.
          </p>
        </section>

        <section className="pane pane--machine" aria-label="Machine">
          <h2 className="inverse">Machine</h2>
          <pre className="pre">{machineArt(machine, program, 'paused')}</pre>
          <p className="muted">[Memory: locked until rev 2] [Stack: locked until rev 3]</p>
        </section>

        <section className="pane pane--tapes" aria-label="Tapes">
          <h2 className="inverse">Tapes</h2>
          <pre className="pre">{'   IN   OUT  WANT'}</pre>
          <div className="tape-rows pre">
            {tapeRows(machine, puzzle.example.expected).map((r, i) => (
              <div key={i} className={r.firstMismatch ? 'tape-row--mismatch' : undefined}>
                {r.consumed ? '*' : ' '}
                {(r.input === null ? '' : String(r.input)).padStart(4)}
                {(r.out === null ? '--' : String(r.out)).padStart(6)}
                {(r.want === null ? '' : String(r.want)).padStart(6)}
                {r.mark === 'ok' ? ' OK' : r.mark === 'bad' ? ' !!' : ''}
              </div>
            ))}
          </div>
          <p className="muted">* = consumed</p>
        </section>
      </div>

      <div className="row">
        <span>Insert:</span>
        {OPS.filter((op) => OP_SPEC[op].tier <= 0).map((op) => (
          <Button key={op} variant="key">
            {op}
          </Button>
        ))}
        <span className="muted">{LOCKED_OPS}</span>
        <span className="spacer" />
        <Button variant="key" aria-label="Move line up">
          Move ^
        </Button>
        <Button variant="key" aria-label="Move line down">
          Move v
        </Button>
        <Button variant="key">Delete</Button>
      </div>

      <div className="status-bar rule">
        <span className="pre">
          {`Cycle ${String(machine.cycles).padStart(4, '0')}   PC ${lineNumber(machine.pc)}   Size ${program.instructions.length}   Paused`}
        </span>
        <div className="row">
          <Button>[Step]</Button>
          <Button>[Step back]</Button>
          <Button>[Run]</Button>
          <Button>[Reset]</Button>
          <Button variant="inverse">[Run without debugger]</Button>
        </div>
      </div>
    </>
  );
}
