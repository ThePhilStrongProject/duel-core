import { useState } from 'react';
import { type AssembleError, type Program, assemble } from '../../core/index.ts';
import { Button } from '../components/Button.tsx';

interface Props {
  initialText: string;
  /** Called with the parsed program when the player switches back to the editor. */
  onApply: (program: Program) => void;
}

/**
 * Text view (docs/UI.md, stretch goal): the program as ISA.md text.
 * Switching back re-parses; on error the view stays open with the errors listed.
 */
export function TextPane({ initialText, onApply }: Props) {
  const [text, setText] = useState(initialText);
  const [errors, setErrors] = useState<AssembleError[]>([]);

  const apply = () => {
    const r = assemble(text);
    if ('program' in r) onApply(r.program);
    else setErrors(r.errors);
  };

  return (
    <section className="pane pane--program" aria-label="Program text">
      <div className="pane-head">
        <h2 className="inverse">Program.asm</h2>
        <Button onClick={apply}>[Editor]</Button>
      </div>
      <textarea
        className="field program-text"
        value={text}
        spellCheck={false}
        autoComplete="off"
        aria-label="Program text"
        aria-invalid={errors.length > 0}
        aria-describedby="program-text-errors"
        onChange={(e) => {
          setText(e.target.value);
          setErrors([]);
        }}
      />
      <div id="program-text-errors" role="alert" className="text-errors">
        {errors.length > 0 ? (
          <ul>
            {errors.map((e, i) => (
              <li key={i}>
                Line {e.line}, col {e.col}: {e.message}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted hint">One instruction per line, e.g. ADD A, 8. Click [Editor] to go back.</p>
        )}
      </div>
    </section>
  );
}
