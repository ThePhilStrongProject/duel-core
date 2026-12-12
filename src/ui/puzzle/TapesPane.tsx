import { tapeRows } from './machineArt.ts';
import { type Session, current } from './session.ts';

/**
 * Two separate lists: IN, read in order, and OUT checked against WANT line by
 * line. They sit in separate boxes so an input never looks paired with the
 * output beside it, since many puzzles give more or fewer outputs than inputs.
 */
export function TapesPane({ session: s }: { session: Session }) {
  const rows = tapeRows(current(s), s.expected);
  const inputs = rows.filter((r) => r.input !== null);
  const outputs = rows.filter((r) => r.out !== null || r.want !== null);

  return (
    <section className="pane pane--tapes" aria-label="Tapes">
      <h2 className="inverse">Tapes</h2>
      <div className="tapes">
        <div className="tape" aria-label="Input tape">
          <pre className="pre tape-head">{'  IN'}</pre>
          <div className="tape-rows pre">
            {inputs.map((r, i) => (
              <div key={i}>
                {r.consumed ? '*' : ' '}
                {String(r.input).padStart(4)}
              </div>
            ))}
          </div>
        </div>
        <div className="tape" aria-label="Output compared with wanted output">
          <pre className="pre tape-head">{'  OUT  WANT'}</pre>
          <div className="tape-rows pre">
            {outputs.map((r, i) => (
              <div key={i} className={r.firstMismatch ? 'tape-row--mismatch' : undefined}>
                {(r.out === null ? '--' : String(r.out)).padStart(5)}
                {(r.want === null ? '' : String(r.want)).padStart(6)}
                {r.mark === 'ok' ? ' OK' : r.mark === 'bad' ? ' !!' : ''}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="muted hint">* = consumed. OUT is checked against WANT line by line.</p>
    </section>
  );
}
