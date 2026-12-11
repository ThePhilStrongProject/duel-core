import { type PointerEvent, useRef, useState } from 'react';
import { Button } from '../components/Button.tsx';
import { lineNumber } from '../format.ts';
import { type HelpTarget, describeInstruction, describeTarget, fieldText } from './describe.ts';
import { NumberEntryPanel } from './NumberEntryPanel.tsx';
import { type Action, type Session, current } from './session.ts';

interface Props {
  session: Session;
  dispatch: (a: Action) => void;
  onTextView: () => void;
  /** Explanation of what the pointer or focus is on, if anything. */
  help: HelpTarget;
  onHelp: (target: HelpTarget) => void;
}

const DRAG_THRESHOLD = 8;

interface Drag {
  from: number;
  pointerId: number;
  startY: number;
  active: boolean;
  over: number;
}

/** The editor: click to select, click fields to change them, drag a line to move it. */
export function ProgramPane({ session: s, dispatch, onTextView, help, onHelp }: Props) {
  const m = current(s);
  const n = s.program.instructions.length;
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const suppressClick = useRef(false);

  /** The gap the pointer is nearest: 0 = above line 1, n = below the last line. */
  const gapAt = (clientY: number): number => {
    for (let i = 0; i < n; i++) {
      const r = rows.current[i]?.getBoundingClientRect();
      if (r && clientY < r.top + r.height / 2) return i;
    }
    return n;
  };

  const onPointerDown = (line: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from: line, pointerId: e.pointerId, startY: e.clientY, active: false, over: line });
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const active = drag.active || Math.abs(e.clientY - drag.startY) > DRAG_THRESHOLD;
    if (!active) return;
    const gap = gapAt(e.clientY);
    // The line's index once it is taken out and dropped into that gap.
    const over = gap > drag.from ? gap - 1 : gap;
    if (active !== drag.active || over !== drag.over) setDrag({ ...drag, active, over });
  };

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (drag.active) {
      suppressClick.current = true;
      if (drag.over !== drag.from) dispatch({ type: 'moveTo', from: drag.from, to: drag.over });
    }
    setDrag(null);
  };

  return (
    <section className="pane pane--program" aria-label="Program">
      <div className="pane-head">
        <h2 className="inverse">Program.asm</h2>
        <Button onClick={onTextView}>[Text]</Button>
      </div>
      <div className="program-lines" role="list">
        {n === 0 ? <p className="muted">Empty. Click a key below to add an instruction.</p> : null}
        {s.program.instructions.map((ins, i) => {
          const classes = ['program-line'];
          if (i === s.selected) classes.push('program-line--selected');
          if (drag?.active && drag.from === i) classes.push('program-line--dragging');
          if (drag?.active && drag.over === i && drag.from !== i) {
            classes.push(drag.over < drag.from ? 'program-line--drop-above' : 'program-line--drop-below');
          }
          const isNext = m.status !== 'halted' && m.pc === i;
          const bp = s.breakpoints.includes(i);
          return (
            <div
              key={i}
              role="listitem"
              ref={(el) => {
                rows.current[i] = el;
              }}
              className={classes.join(' ')}
              onPointerEnter={() => onHelp({ kind: 'line', index: i })}
              onPointerLeave={() => onHelp(null)}
              onFocus={() => onHelp({ kind: 'line', index: i })}
              onBlur={() => onHelp(null)}
            >
              <Button
                variant="token"
                aria-label={`${bp ? 'Remove' : 'Set'} breakpoint on line ${i + 1}`}
                aria-pressed={bp}
                onClick={() => dispatch({ type: 'toggleBreakpoint', line: i })}
              >
                {bp ? '*' : '.'}
              </Button>
              <Button
                variant="token"
                className="line-handle"
                aria-label={`Line ${i + 1}, ${ins.op}${isNext ? ', next to run' : ''}. Click to select, drag to move.`}
                aria-pressed={i === s.selected}
                onPointerDown={onPointerDown(i)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => setDrag(null)}
                onClick={() => {
                  if (suppressClick.current) {
                    suppressClick.current = false;
                    return;
                  }
                  dispatch({ type: 'select', line: i });
                }}
              >
                {isNext ? '>' : ' '}
                {lineNumber(i)} {ins.op.padEnd(4)}
              </Button>
              {ins.args.map((a, slot) => (
                <Button
                  key={slot}
                  variant="token"
                  aria-label={`Line ${i + 1} operand ${slot + 1}: ${fieldText(a, n)}. Click to change.`}
                  onClick={() => dispatch({ type: 'cycleOperand', line: i, slot })}
                >
                  [{fieldText(a, n)}]
                </Button>
              ))}
            </div>
          );
        })}
      </div>
      {s.entry ? (
        <NumberEntryPanel entry={s.entry} dispatch={dispatch} />
      ) : (
        <p className="hint" aria-live="polite">
          {describeTarget(s.program, help) ??
            (s.selected === null ? null : describeInstruction(s.program, s.selected)) ?? (
              <span className="muted">
                Select a line, then click a key below to insert after it. Click a [field] to change it. Click . for a
                breakpoint. Drag a line to move it. Point at anything to see what it does.
              </span>
            )}
        </p>
      )}
    </section>
  );
}
