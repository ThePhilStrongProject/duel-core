import { useEffect, useMemo } from 'react';
import { type Metrics, generatePuzzle } from '../../core/index.ts';
import type { LevelView, MatchView } from '../api.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { MODE_NAME, MODE_RULE, formatCycles, formatPoints } from '../format.ts';
import { shownView, useMatch } from '../useMatch.ts';

interface Props {
  id: string;
  tier: number;
  level: number;
  onNext: (view: MatchView, level: LevelView) => void;
  onMatch: () => void;
  onSignedOut: () => void;
}

const ROWS: { name: string; key: keyof Metrics; show: (m: Metrics) => string; mode: LevelView['mode'] }[] = [
  { name: 'Cycles', key: 'totalCycles', show: (m) => formatCycles(m.cycles), mode: 'race' },
  { name: 'Size', key: 'size', show: (m) => String(m.size), mode: 'golf' },
  { name: 'Cost', key: 'cost', show: (m) => String(m.cost), mode: 'budget' },
];

/** A level both players have locked in: both scores, who won, and both programs. */
export function RevealScreen({ id, tier, level, onNext, onMatch, onSignedOut }: Props) {
  const { load } = useMatch(id);
  const view = shownView(load);
  const l = view?.levels.find((x) => x.tier === tier && x.level === level);
  const puzzle = useMemo(() => (view ? generatePuzzle({ level, campaignSeed: view.seed }) : null), [view?.seed, level]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (load.kind === 'signed-out') onSignedOut();
  }, [load.kind, onSignedOut]);

  if (!view || !l || !puzzle || !l.outcome || !l.you.metrics || !l.rival.metrics) {
    return (
      <>
        <Header />
        <p className="muted">{load.kind === 'loading' ? 'Contacting server…' : 'This result is not ready yet.'}</p>
        <span className="spacer-bottom" />
        <div className="row rule">
          <span className="spacer" />
          <Button onClick={onMatch}>[Match]</Button>
        </div>
      </>
    );
  }

  const rival = view.rival ?? 'Rival';
  const you = l.you.metrics;
  const them = l.rival.metrics;
  const headline = l.outcome === 'you' ? 'You win this level' : l.outcome === 'rival' ? `${rival} wins this level` : 'A draw';
  const next = view.state === 'active' ? view.levels.find((x) => view.next?.tier === x.tier && view.next.level === x.level) : undefined;
  const points = l.outcome === 'draw' ? `${formatPoints(l.points)} each` : `${l.points} point${l.points > 1 ? 's' : ''}`;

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
        Ticket {puzzle.ticket}: {puzzle.title}. {MODE_NAME[l.mode]}: {MODE_RULE[l.mode]}.
      </p>
      <h2 className="inverse">
        {headline} ({points})
      </h2>
      <div className="scroll">
        <table className="score-table">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col" className="num">
                You
              </th>
              <th scope="col" className="num">
                {rival}
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.name} className={r.mode === l.mode ? 'score-row--mode' : undefined}>
                <th scope="row">
                  {r.name}
                  {r.mode === l.mode ? ' ◄' : ''}
                </th>
                <td className="num">{r.show(you)}</td>
                <td className="num">{r.show(them)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">The mode's metric decides; a tie goes to cycles, then size, then cost.</p>
        <div className="reveal-programs">
          <div>
            <span>Your program</span>
            <pre className="reveal-program">{l.you.program}</pre>
          </div>
          <div>
            <span>{rival}&apos;s program</span>
            <pre className="reveal-program">{l.rival.program}</pre>
          </div>
        </div>
      </div>
      <div className="row rule">
        {next ? (
          <Button variant="key" onClick={() => onNext(view, next)}>
            Next level
          </Button>
        ) : null}
        <span className="spacer" />
        <Button onClick={onMatch}>[Match]</Button>
      </div>
    </>
  );
}
