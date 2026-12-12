import { useEffect, useState } from 'react';
import { ApiError, type Player, acceptInvite, fetchMe, inviteInfo } from '../api.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';

interface Props {
  token: string;
  /** Accepted: the match has started. */
  onAccepted: () => void;
  /** Signed out: log on first, then come back here. */
  onSignIn: () => void;
  onMenu: () => void;
}

type View =
  | { kind: 'loading' }
  | { kind: 'gone' }
  | { kind: 'offline' }
  | { kind: 'ready'; from: string; own: boolean; me: Player | null };

/** Opened from an invite link (`/?invite=…`): who is challenging you, and accept. */
export function InviteScreen({ token, onAccepted, onSignIn, onMenu }: Props) {
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([inviteInfo(token), fetchMe()])
      .then(([info, me]) => live && setView({ kind: 'ready', from: info.from, own: info.own, me }))
      .catch((e: unknown) => {
        if (!live) return;
        setView(e instanceof ApiError && e.status === 404 ? { kind: 'gone' } : { kind: 'offline' });
      });
    return () => {
      live = false;
    };
  }, [token]);

  const accept = () => {
    setBusy(true);
    acceptInvite(token)
      .then(onAccepted)
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 404) setView({ kind: 'gone' });
        else if (e instanceof ApiError && e.status === 401) onSignIn();
        else setNote('The server did not answer. Try again.');
      })
      .finally(() => setBusy(false));
  };

  let body: React.ReactNode;
  let action: React.ReactNode = null;
  if (view.kind === 'loading') body = <p className="muted">Contacting server…</p>;
  else if (view.kind === 'gone') body = <p>This invitation has been used or withdrawn. Ask your rival for a new link.</p>;
  else if (view.kind === 'offline') body = <p>Network not responding. Check the link, or try again later.</p>;
  else if (view.own) body = <p>This is your own invitation. Send the link to your rival: it works once.</p>;
  else {
    body = (
      <>
        <h2 className="inverse">Incoming challenge</h2>
        <p>{view.from} challenges you to a match: a whole campaign on Rev 0 hardware, level by level, in your own time.</p>
        {view.me ? <p className="muted">You are logged on as {view.me.displayName}.</p> : <p>Log on to accept.</p>}
      </>
    );
    action = view.me ? (
      <Button variant="key" disabled={busy} onClick={accept}>
        Accept challenge
      </Button>
    ) : (
      <Button variant="key" onClick={onSignIn}>
        Log on
      </Button>
    );
  }

  return (
    <>
      <Header />
      <div className="scroll">{body}</div>
      <p className="muted" role="status">
        {note ?? '\u00a0'}
      </p>
      <div className="row rule">
        {action}
        <span className="spacer" />
        <Button onClick={onMenu}>[Menu]</Button>
      </div>
    </>
  );
}
