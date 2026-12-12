import { useEffect, useMemo } from 'react';
import { LEVELS, generatePuzzle } from '../../core/index.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { MODE_NAME, formatPoints, lineNumber, matchVerdict } from '../format.ts';
import { shownView, useMatch } from '../useMatch.ts';

interface Props {
  id: string;
  onMatch: () => void;
  onMatches: () => void;
  onSignedOut: () => void;
}

const OUTCOME_TEXT = { you: 'Won', rival: 'Lost', draw: 'Draw' } as const;

/** Final standings of a finished match: who won, and the points from every level. */
export function StandingsScreen({ id, onMatch, onMatches, onSignedOut }: Props) {
  const { load } = useMatch(id);
  const view = shownView(load);
  const titles = useMemo(
    () => (view ? new Map(view.levels.map((l) => [l.level, generatePuzzle({ level: l.level, campaignSeed: view.seed }).title])) : null),
    [view?.seed], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    if (load.kind === 'signed-out') onSignedOut();
  }, [load.kind, onSignedOut]);

  if (!view?.result) {
    return (
      <>
        <Header />
        <p className="muted">{load.kind === 'loading' ? 'Contacting server…' : 'This match is not over yet.'}</p>
        <span className="spacer-bottom" />
        <div className="row rule">
          <span className="spacer" />
          <Button onClick={onMatch}>[Match]</Button>
        </div>
      </>
    );
  }

  const rival = view.rival ?? 'Rival';
  const won = (side: 'you' | 'rival', l: (typeof view.levels)[number]) =>
    l.outcome === side ? l.points * 2 : l.outcome === 'draw' ? l.points : 0;

  return (
    <>
      <Header right={<span>Final standings</span>} />
      <h2 className="inverse">{matchVerdict(view.result, rival)}</h2>
      <p>
        You {formatPoints(view.score.you)}, {rival} {formatPoints(view.score.rival)}.
      </p>
      <div className="scroll">
        <table className="score-table standings">
          <thead>
            <tr>
              <th scope="col">Level</th>
              <th scope="col">Mode</th>
              <th scope="col">Result</th>
              <th scope="col" className="num">
                You
              </th>
              <th scope="col" className="num">
                {rival}
              </th>
            </tr>
          </thead>
          <tbody>
            {view.levels.map((l, i) => (
              <tr key={`${l.tier}-${l.level}`}>
                <th scope="row">
                  {lineNumber(i)} {titles?.get(l.level)}
                  {LEVELS[l.level - 1]?.certification ? ' [cert]' : ''}
                </th>
                <td>
                  {MODE_NAME[l.mode]}
                  {l.points > 1 ? ` ×${l.points}` : ''}
                </td>
                <td>{l.outcome ? OUTCOME_TEXT[l.outcome] : 'Not played'}</td>
                <td className="num">{l.outcome ? formatPoints(won('you', l)) : '-'}</td>
                <td className="num">{l.outcome ? formatPoints(won('rival', l)) : '-'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3}>
                Total
              </th>
              <td className="num">{formatPoints(view.score.you)}</td>
              <td className="num">{formatPoints(view.score.rival)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="row rule">
        <Button variant="key" onClick={onMatch}>
          Level by level
        </Button>
        <span className="spacer" />
        <Button onClick={onMatches}>[Matches]</Button>
      </div>
    </>
  );
}
