import { Button } from '../components/Button.tsx';
import { lineNumber } from '../format.ts';
import { type Action, type Session, current, passesExample, statusText } from './session.ts';

interface Props {
  session: Session;
  dispatch: (a: Action) => void;
  onSubmit: () => void;
  /** Progress line while a submission runs, e.g. "Test 07/21 OK"; null otherwise. */
  submitting: string | null;
  onCancel: () => void;
}

export function StatusBar({ session: s, dispatch, onSubmit, submitting, onCancel }: Props) {
  const m = current(s);
  const n = s.program.instructions.length;
  const halted = m.status === 'halted';
  const pc = m.pc >= n ? 'END' : lineNumber(m.pc);
  if (submitting !== null) {
    return (
      <div className="status-bar rule">
        <span className="pre" role="status">
          {`Running without debugger   ${submitting}`}
        </span>
        <div className="row">
          <Button variant="inverse" onClick={onCancel}>
            [Cancel]
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="status-bar rule">
      <span className="pre" role="status">
        {`Cycle ${String(m.cycles).padStart(4, '0')}   PC ${pc}   Size ${n}   ${statusText(s)}`}
      </span>
      <div className="row">
        <Button disabled={halted || s.running} onClick={() => dispatch({ type: 'step' })}>
          [Step]
        </Button>
        <Button disabled={s.history.length <= 1} onClick={() => dispatch({ type: 'stepBack' })}>
          [Step back]
        </Button>
        <Button
          disabled={halted && !s.running}
          onClick={() => dispatch({ type: s.running ? 'pause' : 'run' })}
        >
          {s.running ? '[Pause]' : '[Run]'}
        </Button>
        <Button disabled={m.cycles === 0 && !s.running} onClick={() => dispatch({ type: 'reset' })}>
          [Reset]
        </Button>
        <Button
          variant="inverse"
          className={passesExample(s) ? 'btn--ready' : undefined}
          disabled={n === 0}
          onClick={onSubmit}
        >
          [Run without debugger]
        </Button>
      </div>
    </div>
  );
}
