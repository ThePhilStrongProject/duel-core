import { OPS, OP_SPEC } from '../../core/isa.ts';
import { Button } from '../components/Button.tsx';
import type { HelpTarget } from './describe.ts';
import type { Action, Session } from './session.ts';

const TIER = 0;
const LOCKED_OPS = 'CMP rev 1 · LOAD rev 2';

/** One key per unlocked instruction, then the locked ones in muted text, then line actions. */
interface Props {
  session: Session;
  dispatch: (a: Action) => void;
  onHelp: (target: HelpTarget) => void;
}

export function Palette({ session: s, dispatch, onHelp }: Props) {
  const sel = s.selected;
  const n = s.program.instructions.length;
  return (
    <div className="row">
      <span>Insert:</span>
      {OPS.filter((op) => OP_SPEC[op].tier <= TIER).map((op) => (
        <Button
          key={op}
          variant="key"
          aria-label={`Insert ${op} ${sel === null ? 'at the end' : `after line ${sel + 1}`}`}
          onClick={() => dispatch({ type: 'insert', op })}
          onPointerEnter={() => onHelp({ kind: 'op', op })}
          onPointerLeave={() => onHelp(null)}
          onFocus={() => onHelp({ kind: 'op', op })}
          onBlur={() => onHelp(null)}
        >
          {op}
        </Button>
      ))}
      <span className="muted">{LOCKED_OPS}</span>
      <span className="spacer" />
      <Button
        variant="key"
        aria-label="Move line up"
        disabled={sel === null || sel === 0}
        onClick={() => dispatch({ type: 'moveUp' })}
      >
        Move ^
      </Button>
      <Button
        variant="key"
        aria-label="Move line down"
        disabled={sel === null || sel === n - 1}
        onClick={() => dispatch({ type: 'moveDown' })}
      >
        Move v
      </Button>
      <Button variant="key" disabled={sel === null} onClick={() => dispatch({ type: 'delete' })}>
        Delete
      </Button>
    </div>
  );
}
