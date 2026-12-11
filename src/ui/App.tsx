import { useCallback, useEffect, useState } from 'react';
import { LEVELS, generatePuzzle } from '../core/index.ts';
import { Crt } from './components/Crt.tsx';
import { EMPTY_PROGRESS, type Progress } from './progress.ts';
import { BootScreen } from './screens/BootScreen.tsx';
import { LevelListScreen } from './screens/LevelListScreen.tsx';
import { PuzzleScreen } from './screens/PuzzleScreen.tsx';
import { ResultScreen } from './screens/ResultScreen.tsx';
import { SettingsScreen } from './screens/SettingsScreen.tsx';
import { SCREEN_NAMES, type Screen } from './screens.ts';
import { DEFAULT_SETTINGS, type Settings } from './settings.ts';
import { usePrefersReducedMotion } from './useReducedMotion.ts';

const BOOT_KEY = 'duelcore.booted';

function bootSeen(): boolean {
  try {
    return sessionStorage.getItem(BOOT_KEY) === '1';
  } catch {
    return false;
  }
}

function markBootSeen(): void {
  try {
    sessionStorage.setItem(BOOT_KEY, '1');
  } catch {
    // Storage unavailable: the boot text shows again next load. Harmless.
  }
}

/** Dev only: `?screen=result&level=9` opens a screen directly, for layout work. */
function devScreen(): Screen | null {
  if (!import.meta.env.DEV) return null;
  const q = new URLSearchParams(window.location.search);
  const name = q.get('screen');
  if (!name || !(SCREEN_NAMES as readonly string[]).includes(name)) return null;
  const level = Math.min(LEVELS.length, Math.max(1, Number(q.get('level') ?? 1) || 1));
  const puzzle = { level, campaignSeed: q.get('seed') ?? 'campaign' };
  switch (name) {
    case 'boot':
      return { name: 'boot' };
    case 'levels':
      return { name: 'levels' };
    case 'puzzle':
      return { name: 'puzzle', puzzle };
    case 'settings':
      return { name: 'settings', back: { name: 'levels' } };
    default: {
      const { par } = generatePuzzle(puzzle);
      const totalCycles = Math.round(par.totalCycles * 0.86);
      return {
        name: 'result',
        puzzle,
        metrics: { cycles: totalCycles / 21, totalCycles, testCount: 21, size: par.size, cost: par.cost + 1 },
      };
    }
  }
}

export function App() {
  const [screen, setScreen] = useState<Screen>(() => devScreen() ?? (bootSeen() ? { name: 'levels' } : { name: 'boot' }));
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    document.documentElement.dataset.effects = settings.effects && !reducedMotion ? 'on' : 'off';
  }, [settings.effects, reducedMotion]);

  const finishBoot = useCallback(() => {
    markBootSeen();
    setScreen({ name: 'levels' });
  }, []);

  const toLevels = () => setScreen({ name: 'levels' });
  const toSettings = () => setScreen({ name: 'settings', back: screen });

  return (
    <Crt>
      {screen.name === 'boot' ? <BootScreen onDone={finishBoot} reducedMotion={reducedMotion} /> : null}
      {screen.name === 'levels' ? (
        <LevelListScreen
          progress={progress}
          onPlay={(puzzle) => setScreen({ name: 'puzzle', puzzle })}
          onSettings={toSettings}
        />
      ) : null}
      {screen.name === 'puzzle' ? (
        <PuzzleScreen
          key={`${screen.puzzle.level}|${screen.puzzle.campaignSeed}`}
          puzzle={screen.puzzle}
          speed={settings.speed}
          onLevels={toLevels}
          onSettings={toSettings}
        />
      ) : null}
      {screen.name === 'result' ? (
        <ResultScreen
          puzzle={screen.puzzle}
          metrics={screen.metrics}
          onRetry={() => setScreen({ name: 'puzzle', puzzle: screen.puzzle })}
          onNext={
            screen.puzzle.level < LEVELS.length
              ? () => setScreen({ name: 'puzzle', puzzle: { ...screen.puzzle, level: screen.puzzle.level + 1 } })
              : null
          }
          onLevels={toLevels}
        />
      ) : null}
      {screen.name === 'settings' ? (
        <SettingsScreen
          settings={settings}
          onChange={setSettings}
          reducedMotion={reducedMotion}
          onResetProgress={() => setProgress(EMPTY_PROGRESS)}
          onBack={() => setScreen(screen.back)}
        />
      ) : null}
    </Crt>
  );
}
