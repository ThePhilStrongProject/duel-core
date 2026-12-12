import { useCallback, useEffect, useState } from 'react';
import { ApiError, type MatchSummary, createMatch, listMatches, withdrawInvite } from '../api.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { lineNumber } from '../format.ts';

interface Props {
  onMenu: () => void;
  /** Open an active or finished match. Null until match play exists (P6). */
  onOpen: ((match: MatchSummary) => void) | null;
  /** The session ended (signed out elsewhere, or expired): back to the logon. */
  onSignedOut: () => void;
}

/** How often the list refreshes while open, so an accepted invite shows up. */
export const POLL_MS = 10_000;

const STATE_TEXT = { invited: 'Waiting', active: 'Active', finished: 'Finished' } as const;
const RESULT_TEXT = { won: 'Won', lost: 'Lost', draw: 'Draw' } as const;

/**
 * The player's matches, newest first. A new match makes a one-time invite
 * link to send to a rival however you like; the match starts when they
 * accept. The list refreshes every 10 s and when the tab regains focus.
 */
export function MatchesScreen({ onMenu, onOpen, onSignedOut }: Props) {
  const [matches, setMatches] = useState<MatchSummary[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fail = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onSignedOut();
      else setNote('Line noise: the server did not answer. Retrying.');
    },
    [onSignedOut],
  );

  const refresh = useCallback(() => {
    listMatches()
      .then((list) => {
        setMatches(list);
        setNote((n) => (n?.startsWith('Line noise') ? null : n));
      })
      .catch(fail);
  }, [fail]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  const open = matches?.find((m) => m.id === selected && m.inviteUrl) ?? null;

  const copy = (url: string) => {
    navigator.clipboard
      .writeText(url)
      .then(() => setNote('Invite link copied. Send it to your rival.'))
      .catch(() => setNote('Could not copy: select the link and copy it by hand.'));
  };

  const newMatch = () => {
    setBusy(true);
    createMatch()
      .then((m) => {
        setMatches((list) => [m, ...(list ?? [])]);
        setSelected(m.id);
        setNote('Match created. Send the invite link to your rival: it works once.');
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.code === 'too_many_invites') setNote('Too many open invites. Withdraw one first.');
        else fail(e);
      })
      .finally(() => setBusy(false));
  };

  const withdraw = (id: string) => {
    withdrawInvite(id)
      .then(() => {
        setMatches((list) => (list ?? []).filter((m) => m.id !== id));
        setSelected(null);
        setNote('Invite withdrawn.');
      })
      .catch(fail);
  };

  return (
    <>
      <Header />
      <p>Your matches. A match is a whole campaign against one rival, level by level, in your own time.</p>

      {open?.inviteUrl ? (
        <div className="invite-box">
          <span>Invite link (works once):</span>
          <span className="invite-link">{open.inviteUrl}</span>
          <div className="row">
            <Button variant="key" onClick={() => copy(open.inviteUrl as string)}>
              Copy link
            </Button>
            <Button variant="key" onClick={() => withdraw(open.id)}>
              Withdraw
            </Button>
          </div>
        </div>
      ) : null}

      <div className="scroll">
        {matches === null ? (
          <p className="muted">Contacting server…</p>
        ) : matches.length === 0 ? (
          <p className="muted">No matches yet. Start one with New match.</p>
        ) : (
          <div className="level-list" role="list">
            {matches.map((m, i) => (
              <div role="listitem" key={m.id}>
                <Button
                  variant="row"
                  className="level-row"
                  aria-current={m.id === selected ? 'true' : undefined}
                  onClick={() => {
                    setSelected(m.id);
                    if (m.state === 'invited') {
                      setNote(m.mine ? null : 'Waiting for the match to start.');
                    } else if (onOpen) {
                      onOpen(m);
                    } else {
                      setNote('Match play arrives with the next upgrade.');
                    }
                  }}
                >
                  <span className="col-num">{lineNumber(i)}</span>
                  <span className="col-title">{m.opponent ? `vs ${m.opponent}` : 'Invite open: no rival yet'}</span>
                  <span className="col-status">{m.result ? RESULT_TEXT[m.result] : STATE_TEXT[m.state]}</span>
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="muted" role="status">
        {note ?? '\u00a0'}
      </p>
      <div className="row rule">
        <Button variant="key" disabled={busy} onClick={newMatch}>
          New match
        </Button>
        <span className="spacer" />
        <Button onClick={onMenu}>[Menu]</Button>
      </div>
    </>
  );
}
