import { useMemo, useState } from 'react';
import { LEVELS, generatePuzzle } from '../../core/index.ts';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { formatCycles, lineNumber } from '../format.ts';
import { type Progress, levelStatus, unlockedLevels } from '../progress.ts';
import { randomSeed } from '../randomSeed.ts';
import type { PuzzleRef } from '../screens.ts';

interface Props {
  progress: Progress;
  onPlay: (ref: PuzzleRef) => void;
  /** Back to the setup menu, where the settings are. */
  onMenu: () => void;
}

const STATUS_TEXT = { locked: 'Locked', open: 'Open', passed: 'Passed' } as const;

export function LevelListScreen({ progress, onPlay, onMenu }: Props) {
  const campaign = useMemo(() => LEVELS.map((d) => generatePuzzle({ level: d.level })), []);
  const unlocked = unlockedLevels(progress, LEVELS.length);
  const [seed, setSeed] = useState('');
  const [freeLevel, setFreeLevel] = useState(unlocked[unlocked.length - 1] ?? 1);
  const cycleFreeLevel = () => setFreeLevel(unlocked[(unlocked.indexOf(freeLevel) + 1) % unlocked.length] ?? 1);

  return (
    <>
      <Header />
      <p>Select a ticket. Each level opens when the one before it passes.</p>
      <div className="scroll">
        <div className="level-list" role="list">
          {campaign.map((p) => {
            const status = levelStatus(progress, p.level);
            const best = progress.levels[p.level]?.best;
            const cert = LEVELS[p.level - 1]?.certification;
            return (
              <div role="listitem" key={p.level}>
                <Button
                  variant="row"
                  className="level-row"
                  disabled={status === 'locked'}
                  onClick={() => onPlay({ level: p.level, campaignSeed: 'campaign' })}
                >
                  <span className="col-num">{lineNumber(p.level - 1)}</span>
                  <span className="col-title">
                    {p.title}
                    {cert ? '  [certification]' : ''}
                  </span>
                  <span className="col-score">
                    Best {best ? formatCycles(best.cycles) : '--'} / par {formatCycles(p.par.cycles)}
                  </span>
                  <span className="col-status">{STATUS_TEXT[status]}</span>
                </Button>
              </div>
            );
          })}
        </div>
      </div>
      <div className="row rule">
        <span>Free play</span>
        <label className="row">
          <span>Seed</span>
          <input
            className="field seed-field"
            value={seed}
            maxLength={32}
            spellCheck={false}
            autoComplete="off"
            placeholder="type or roll"
            onChange={(e) => setSeed(e.target.value)}
          />
        </label>
        <Button variant="key" onClick={() => setSeed(randomSeed())}>
          Random
        </Button>
        <Button variant="token" onClick={cycleFreeLevel} aria-label={`Level ${freeLevel}, click to change`}>
          Level [{lineNumber(freeLevel - 1)}]
        </Button>
        <Button
          variant="key"
          disabled={seed.trim() === ''}
          onClick={() => onPlay({ level: freeLevel, campaignSeed: seed.trim() })}
        >
          Start
        </Button>
        <span className="spacer" />
        <Button onClick={onMenu}>[Menu]</Button>
      </div>
    </>
  );
}
