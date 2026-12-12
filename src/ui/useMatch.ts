import { useCallback, useEffect, useState } from 'react';
import { ApiError, type MatchView, getMatch } from './api.ts';

/** How often an open match refreshes, so the rival's lock-ins show up. */
export const MATCH_POLL_MS = 10_000;

export type MatchLoad =
  | { kind: 'loading' }
  | { kind: 'ready'; view: MatchView }
  | { kind: 'gone' }
  | { kind: 'signed-out' }
  | { kind: 'offline'; last: MatchView | null };

/**
 * A match from the server, refreshed every 10 s and whenever the tab regains
 * focus. `replace` takes a fresher view (from a lock-in) without waiting.
 */
export function useMatch(id: string): { load: MatchLoad; replace: (v: MatchView) => void } {
  const [load, setLoad] = useState<MatchLoad>({ kind: 'loading' });

  const refresh = useCallback(() => {
    getMatch(id)
      .then((view) => setLoad({ kind: 'ready', view }))
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 401) setLoad({ kind: 'signed-out' });
        else if (e instanceof ApiError && e.status === 404) setLoad({ kind: 'gone' });
        else setLoad((l) => ({ kind: 'offline', last: l.kind === 'ready' ? l.view : l.kind === 'offline' ? l.last : null }));
      });
  }, [id]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, MATCH_POLL_MS);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  const replace = useCallback((view: MatchView) => setLoad({ kind: 'ready', view }), []);
  return { load, replace };
}

/** The view to show: the latest one, kept on screen while the line is down. */
export function shownView(load: MatchLoad): MatchView | null {
  if (load.kind === 'ready') return load.view;
  if (load.kind === 'offline') return load.last;
  return null;
}
