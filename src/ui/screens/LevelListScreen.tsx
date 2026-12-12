import { useMemo } from 'react';
import { LEVELS, generatePuzzle } from '../../core/index.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { formatCycles, lineNumber } from '../format.ts';
import type { Progress } from '../progress.ts';
import { CAMPAIGN_SEED, type PuzzleRef } from '../screens.ts';
import { TUTORIAL_LEVELS, tutorialStatus } from '../tutorial.ts';

interface Props {
  progress: Progress;
  onPlay: (ref: PuzzleRef) => void;
  /** Back to the setup menu, where the settings are. */
  onMenu: () => void;
}

const STATUS_TEXT = { locked: 'Locked', open: 'Open', passed: 'Passed' } as const;

/** The tutorial's tickets. Scores only mean something in a match, so each shows par alone. */
export function LevelListScreen({ progress, onPlay, onMenu }: Props) {
  const tutorial = useMemo(() => TUTORIAL_LEVELS.map((level) => generatePuzzle({ level })), []);

  return (
    <>
      <Header />
      <p>Tutorial: three practice tickets. Each opens when the one before it passes.</p>
      <div className="scroll">
        <div className="level-list" role="list">
          {tutorial.map((p, i) => {
            const status = tutorialStatus(progress, p.level);
            const cert = LEVELS[p.level - 1]?.certification;
            return (
              <div role="listitem" key={p.level}>
                <Button
                  variant="row"
                  className="level-row"
                  disabled={status === 'locked'}
                  onClick={() => onPlay({ level: p.level, campaignSeed: CAMPAIGN_SEED })}
                >
                  <span className="col-num">{lineNumber(i)}</span>
                  <span className="col-title">
                    {p.title}
                    {cert ? '  [certification]' : ''}
                  </span>
                  <span className="col-score">Par {formatCycles(p.par.cycles)} cycles</span>
                  <span className="col-status">{STATUS_TEXT[status]}</span>
                </Button>
              </div>
            );
          })}
        </div>
      </div>
      <div className="row rule">
        <span className="spacer" />
        <Button onClick={onMenu}>[Menu]</Button>
      </div>
    </>
  );
}
