import { GENERATOR_VERSION } from '../core/index.ts';

export function App() {
  return (
    <main className="screen">
      <h1 className="inverse">Duel Core sys rev 0: bare metal</h1>
      <p>Scaffold ready. Generator version {GENERATOR_VERSION}.</p>
    </main>
  );
}
