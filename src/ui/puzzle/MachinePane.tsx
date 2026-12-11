import { machineArt } from './machineArt.ts';
import { type Session, current, runState } from './session.ts';

export function MachinePane({ session: s }: { session: Session }) {
  return (
    <section className="pane pane--machine" aria-label="Machine">
      <h2 className="inverse">Machine</h2>
      <pre className="pre" aria-live="off">
        {machineArt(current(s), s.program, runState(s))}
      </pre>
      <p className="muted">[Memory: locked until rev 2] [Stack: locked until rev 3]</p>
    </section>
  );
}
