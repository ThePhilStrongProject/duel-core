import { useMemo } from 'react';
import { LEVELS, type Metrics, type Mode, generatePuzzle } from '../../core/index.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { MODE_NAME, MODE_RULE, formatCycles, formatRatio } from '../format.ts';
import { type PuzzleRef, isCampaign } from '../screens.ts';

interface Props {
  puzzle: PuzzleRef;
  metrics: Metrics;
  onRetry: () => void;
  /** Null when there is no next level to go to. */
  onNext: (() => void) | null;
  onLevels: () => void;
  /** In a match: the practice run passed, and the player may lock the program in. */
  match: {
    mode: Mode;
    onLockIn: () => void;
    locking: boolean;
    /** Why the server refused the last lock-in, if it did. */
    error: string | null;
  } | null;
}

/** After a passing submission: each metric with par and ratio (lower is better). */
export function ResultScreen({ puzzle: ref, metrics, onRetry, onNext, onLevels, match }: Props) {
  const puzzle = useMemo(() => generatePuzzle(ref), [ref]);
  const { par } = puzzle;
  const certification = isCampaign(ref) && LEVELS[ref.level - 1]?.certification;
  const rows = [
    { name: 'Cycles', you: formatCycles(metrics.cycles), par: formatCycles(par.cycles), ratio: formatRatio(metrics.totalCycles, par.totalCycles) },
    { name: 'Size', you: String(metrics.size), par: String(par.size), ratio: formatRatio(metrics.size, par.size) },
    { name: 'Cost', you: String(metrics.cost), par: String(par.cost), ratio: formatRatio(metrics.cost, par.cost) },
  ];

  return (
    <>
      <Header />
      <p>
        Ticket {puzzle.ticket}: {puzzle.title}
      </p>
      <h2 className="inverse">
        All {metrics.testCount} tests passed{match ? ' (practice run)' : ''}
      </h2>
      {match ? (
        <p role="status">
          {match.error ??
            `${MODE_NAME[match.mode]}: ${MODE_RULE[match.mode]}. Lock in to send this program to the server. It is final: one lock-in per level.`}
        </p>
      ) : null}
      <div className="scroll">
        <table className="score-table">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col" className="num">
                You
              </th>
              <th scope="col" className="num">
                Par
              </th>
              <th scope="col" className="num">
                Ratio
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td className="num">{r.you}</td>
                <td className="num">{r.par}</td>
                <td className="num">{r.ratio} par</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">Lower is better. Under 1.00× par beats the reference program.</p>
        {certification ? (
          <p className="stamp" role="status">
            Certified
          </p>
        ) : null}
      </div>
      {match ? (
        <div className="row rule">
          <Button variant="key" disabled={match.locking} onClick={match.onLockIn}>
            {match.locking ? 'Locking in…' : 'Lock in'}
          </Button>
          <Button variant="key" disabled={match.locking} onClick={onRetry}>
            Keep improving
          </Button>
          <span className="spacer" />
          <Button disabled={match.locking} onClick={onLevels}>
            [Match]
          </Button>
        </div>
      ) : (
      <div className="row rule">
        <Button variant="key" onClick={onRetry}>
          Retry for a better score
        </Button>
        {onNext ? (
          <Button variant="key" onClick={onNext}>
            Next level
          </Button>
        ) : null}
        <Button variant="key" onClick={onLevels}>
          Level list
        </Button>
      </div>
      )}
    </>
  );
}
