import { tapeRows } from './machineArt.ts';
import { type Session, current } from './session.ts';

export function TapesPane({ session: s }: { session: Session }) {
  return (
    <section className="pane pane--tapes" aria-label="Tapes">
      <h2 className="inverse">Tapes</h2>
      <pre className="pre">{'   IN   OUT  WANT'}</pre>
      <div className="tape-rows pre">
        {tapeRows(current(s), s.expected).map((r, i) => (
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
  );
}
