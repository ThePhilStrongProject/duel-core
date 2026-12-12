import { useEffect, useMemo, useState } from 'react';
import { LEVELS, generatePuzzle } from '../../core/index.ts';
import type { LevelView, MatchView } from '../api.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { MODE_NAME, formatPoints, lineNumber } from '../format.ts';
import { shownView, useMatch } from '../useMatch.ts';

interface Props {
  id: string;
  /** A line to show on arrival, such as "Locked in." */
  notice: string | null;
  onPlay: (view: MatchView, level: LevelView) => void;
  onReveal: (view: MatchView, level: LevelView) => void;
  onMatches: () => void;
  onSignedOut: () => void;
}

/** What a level's row says, from this player's side. */
function rowStatus(l: LevelView, next: MatchView['next']): string {
  if (l.outcome === 'you') return 'Won';
  if (l.outcome === 'rival') return 'Lost';
  if (l.outcome === 'draw') return 'Draw';
  if (l.you.locked) return 'Waiting';
  if (next?.tier === l.tier && next.level === l.level) return 'Play';
  return 'Locked';
}

/**
 * One match: every level in order with its mode, where each player is, and
 * the result of each level both have locked in. Refreshes every 10 s.
 */
export function MatchScreen({ id, notice, onPlay, onReveal, onMatches, onSignedOut }: Props) {
  const { load } = useMatch(id);
  const view = shownView(load);
  const [note, setNote] = useState<string | null>(notice);

  useEffect(() => {
    if (load.kind === 'signed-out') onSignedOut();
  }, [load.kind, onSignedOut]);

  const titles = useMemo(
    () => (view ? new Map(view.levels.map((l) => [l.level, generatePuzzle({ level: l.level, campaignSeed: view.seed }).title])) : null),
    // Titles depend only on the seed, which never changes for a match.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view?.seed],
  );

  if (!view) {
    const text =
      load.kind === 'gone' ? 'No such match.' : load.kind === 'offline' ? 'Network not responding. Retrying.' : 'Contacting server…';
    return (
      <>
        <Header />
        <p className="muted">{text}</p>
        <span className="spacer-bottom" />
        <div className="row rule">
          <span className="spacer" />
          <Button onClick={onMatches}>[Matches]</Button>
        </div>
      </>
    );
  }

  const rival = view.rival ?? 'your rival';
  const rivalDone = view.levels.filter((l) => l.rival.locked).length;
  const next = view.state === 'active' ? view.levels.find((l) => view.next?.tier === l.tier && view.next.level === l.level) : undefined;

  return (
    <>
      <Header
        right={
          <span>
            vs {rival}: {formatPoints(view.score.you)}–{formatPoints(view.score.rival)}
          </span>
        }
      />
      <p>
        {view.state === 'finished'
          ? `Match over. ${view.score.you > view.score.rival ? 'You win' : view.score.you < view.score.rival ? `${rival} wins` : 'A draw'}.`
          : `${rival} has locked in ${rivalDone} of ${view.levels.length} levels. Results show when you have both locked a level in.`}
      </p>
      <div className="scroll">
        <div className="level-list" role="list">
          {view.levels.map((l, i) => {
            const status = rowStatus(l, view.next);
            const cert = LEVELS[l.level - 1]?.certification;
            return (
              <div role="listitem" key={`${l.tier}-${l.level}`}>
                <Button
                  variant="row"
                  className="level-row"
                  disabled={status === 'Locked'}
                  onClick={() => {
                    if (l.outcome) onReveal(view, l);
                    else if (status === 'Play' && view.state === 'active') onPlay(view, l);
                    else if (status === 'Waiting') setNote(`Locked in. Waiting for ${rival} to lock in this level.`);
                  }}
                >
                  <span className="col-num">{lineNumber(i)}</span>
                  <span className="col-title">
                    {titles?.get(l.level)}
                    {cert ? '  [certification]' : ''}
                  </span>
                  <span className="col-mode">
                    {MODE_NAME[l.mode]}
                    {l.points > 1 ? ` ×${l.points}` : ''}
                  </span>
                  <span className="col-rival">{l.rival.locked && !l.outcome ? `${rival}: in` : ''}</span>
                  <span className="col-status">{status}</span>
                </Button>
              </div>
            );
          })}
        </div>
      </div>
      <p className="muted" role="status">
        {load.kind === 'offline' ? 'Network not responding. Retrying.' : (note ?? ' ')}
      </p>
      <div className="row rule">
        {next ? (
          <Button variant="key" onClick={() => onPlay(view, next)}>
            Play level {lineNumber(view.levels.indexOf(next))}
          </Button>
        ) : null}
        <span className="spacer" />
        <Button onClick={onMatches}>[Matches]</Button>
      </div>
    </>
  );
}
