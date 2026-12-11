import type { ReactNode } from 'react';

/** Game and tier title in inverse video; mode and navigation on the right. */
export function Header({ right }: { right?: ReactNode }) {
  return (
    <div className="header">
      <h1 className="inverse">Duel Core sys rev 0: bare metal</h1>
      <div className="header-right">{right}</div>
    </div>
  );
}
