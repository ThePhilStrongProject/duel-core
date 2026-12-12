import { useEffect, useState } from 'react';
import { type Player, type Providers, devSignInUrl, fetchMe, fetchProviders, signInUrl, signOut } from '../api.ts';

/** What the server said when sign-in sent the player back (`/?signin=…`). */
export type SignInOutcome = 'ok' | 'refused' | 'error';

const OUTCOME_TEXT: Record<SignInOutcome, string | null> = {
  ok: null,
  refused: 'Access denied. This preview is invite only: ask the owner to add your account to the list.',
  error: 'Sign-in failed. The line dropped before the handshake finished. Try again.',
};

const PROVIDER_NAMES: Record<string, string> = { github: 'GitHub', google: 'Google' };

interface Props {
  outcome: SignInOutcome | null;
  onBack: () => void;
  /** Signed in and ready: on to the player's matches. Null until the matches screen exists (P5). */
  onMatches: (() => void) | null;
}

type Item = string;

/**
 * The network logon for multiplayer, in the same BIOS style as the setup
 * menu. Signing in is a full-page trip to GitHub or Google and back.
 */
export function SignInScreen({ outcome, onBack, onMatches }: Props) {
  const [player, setPlayer] = useState<Player | null | 'loading'>('loading');
  const [providers, setProviders] = useState<Providers | null>(null);
  const [selected, setSelected] = useState<Item>('');
  const [note, setNote] = useState<string | null>(outcome ? OUTCOME_TEXT[outcome] : null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([fetchMe(), fetchProviders()])
      .then(([me, list]) => {
        if (!live) return;
        setPlayer(me);
        setProviders(list);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  const itemProps = (id: Item, help: string) => ({
    type: 'button' as const,
    className: id === selected ? 'setup-item setup-item--on' : 'setup-item',
    onMouseEnter: () => {
      setSelected(id);
      setNote(help);
    },
    onFocus: () => {
      setSelected(id);
      setNote(help);
    },
  });

  const go = (url: string) => {
    setNote('Dialling…');
    window.location.assign(url);
  };

  let body: React.ReactNode;
  if (failed) {
    body = <p className="setup-line">Network not responding. Check the server is running.</p>;
  } else if (player === 'loading' || providers === null) {
    body = <p className="setup-line">Contacting server…</p>;
  } else if (player) {
    body = (
      <>
        <p className="setup-line">
          Logged on as {player.displayName} ({PROVIDER_NAMES[player.provider] ?? player.provider})
        </p>
        <button {...itemProps('matches', 'Your matches, and new invitations to send.')} onClick={() => (onMatches ? onMatches() : setNote('Matches: arriving with the next upgrade.'))}>
          <span aria-hidden="true">►</span>
          <span>Matches</span>
        </button>
        <button
          {...itemProps('signout', 'Log off this machine. Your matches stay on the server.')}
          onClick={() => {
            signOut()
              .then(() => {
                setPlayer(null);
                setNote('Logged off.');
              })
              .catch(() => setNote('Could not log off. Try again.'));
          }}
        >
          <span aria-hidden="true">►</span>
          <span>Log Off</span>
        </button>
      </>
    );
  } else {
    const names = providers.providers;
    body = (
      <>
        <p className="setup-line">Log on to find a rival.</p>
        {names.length === 0 && !providers.devLogin ? (
          <p className="setup-line">No logon services are set up on this server.</p>
        ) : null}
        {names.map((p) => (
          <button
            key={p}
            {...itemProps(p, `Log on with your ${PROVIDER_NAMES[p] ?? p} account. Only your name and picture are kept.`)}
            onClick={() => go(signInUrl(p))}
          >
            <span aria-hidden="true">►</span>
            <span>Log On with {PROVIDER_NAMES[p] ?? p}</span>
          </button>
        ))}
        {providers.devLogin
          ? ['Alice', 'Bob'].map((name) => (
              <button
                key={name}
                {...itemProps(`dev-${name}`, 'Development only: a made-up player, for testing on this machine.')}
                onClick={() => go(devSignInUrl(name))}
              >
                <span aria-hidden="true">►</span>
                <span>Dev Logon: {name}</span>
              </button>
            ))
          : null}
      </>
    );
  }

  return (
    <div className="setup">
      <h1 className="setup-title">Duel Core Network Logon</h1>
      <span className="setup-copy">Copyright (C) 2003 Duel Core Systems, Inc.</span>

      <div className="setup-main setup-main--single">
        <div className="setup-col setup-col--left">
          {body}
          <button {...itemProps('back', 'Back to the setup menu.')} onClick={onBack}>
            <span aria-hidden="true">►</span>
            <span>Back</span>
          </button>
        </div>
      </div>

      <div className="setup-foot">
        <div className="setup-keys">
          <span>Click : Select Item</span>
        </div>
        <p className="setup-help" role="status">
          {note ?? 'Multiplayer: play a whole campaign against a rival, level by level.'}
        </p>
      </div>
    </div>
  );
}
