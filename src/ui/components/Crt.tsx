import type { ReactNode } from 'react';

/** The terminal: bezel, screen and the scanline and vignette overlays. */
export function Crt({ children }: { children: ReactNode }) {
  return (
    <div className="bezel">
      <div className="crt">
        <div className="crt-content">{children}</div>
        <div className="crt-scanlines" aria-hidden="true" />
        <div className="crt-vignette" aria-hidden="true" />
      </div>
    </div>
  );
}
