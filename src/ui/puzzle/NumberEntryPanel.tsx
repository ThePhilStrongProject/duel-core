import { useEffect, useRef } from 'react';
import { Button } from '../components/Button.tsx';
import { lineNumber } from '../format.ts';
import type { Action, NumberEntry } from './session.ts';

/** Click-to-type number entry, with on-screen +/- buttons so the mouse alone can set any value. */
export function NumberEntryPanel({ entry, dispatch }: { entry: NumberEntry; dispatch: (a: Action) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const valid = /^\s*-?\d+\s*$/.test(entry.text);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }, [entry.line, entry.slot]);

  return (
    <div className="number-entry" role="group" aria-label={`Number for line ${entry.line + 1}`}>
      <label className="row">
        <span>Line {lineNumber(entry.line)} value</span>
        <input
          ref={input}
          className="field number-field"
          inputMode="numeric"
          value={entry.text}
          aria-invalid={!valid}
          onChange={(e) => dispatch({ type: 'entryText', text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') dispatch({ type: 'entryConfirm' });
            if (e.key === 'Escape') dispatch({ type: 'entryCancel' });
          }}
        />
      </label>
      <div className="row">
        {[-10, -1, 1, 10].map((d) => (
          <Button key={d} variant="key" onClick={() => dispatch({ type: 'entryAdjust', delta: d })}>
            {d > 0 ? `+${d}` : String(d)}
          </Button>
        ))}
      </div>
      <div className="row">
        <span>Or use</span>
        {(['A', 'B'] as const).map((reg) => (
          <Button
            key={reg}
            variant="key"
            aria-label={`Use register ${reg}`}
            onClick={() => dispatch({ type: 'entryRegister', reg })}
          >
            {reg}
          </Button>
        ))}
      </div>
      <div className="row">
        <Button variant="inverse" disabled={!valid} onClick={() => dispatch({ type: 'entryConfirm' })}>
          OK
        </Button>
        <Button variant="key" onClick={() => dispatch({ type: 'entryCancel' })}>
          Cancel
        </Button>
        {valid ? null : <span className="muted">Whole numbers only</span>}
      </div>
    </div>
  );
}
