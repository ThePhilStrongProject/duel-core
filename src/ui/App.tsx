import { useCallback, useEffect, useState } from 'react';
import { LEVELS, type Metrics, type Program, assemble, generatePuzzle } from '../core/index.ts';
import { Crt } from './components/Crt.tsx';
import { EMPTY_PROGRESS, type Progress, isBetter, levelStatus, recordFailure, recordPass } from './progress.ts';
import { BootScreen } from './screens/BootScreen.tsx';
import { LevelListScreen } from './screens/LevelListScreen.tsx';
import { MenuScreen } from './screens/MenuScreen.tsx';
import { PuzzleScreen } from './screens/PuzzleScreen.tsx';
import { ResultScreen } from './screens/ResultScreen.tsx';
import { SettingsScreen } from './screens/SettingsScreen.tsx';
import { TierIntroScreen } from './screens/TierIntroScreen.tsx';
import { type PuzzleRef, SCREEN_NAMES, type Screen, isCampaign, puzzleKey } from './screens.ts';
import type { Settings } from './settings.ts';
import { browserStorage, load, save } from './storage.ts';
import { usePrefersReducedMotion } from './useReducedMotion.ts';
import { formatCycles } from './format.ts';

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

const EMPTY_PROGRAM: Program = { instructions: [], labels: {} };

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
    case 'menu':
      return { name: 'menu' };
    case 'intro':
      return { name: 'intro' };
    case 'levels':
      return { name: 'levels' };
    case 'puzzle':
      return { name: 'puzzle', puzzle, program: EMPTY_PROGRAM, notice: null };
    case 'settings':
      return { name: 'settings', back: { name: 'levels' } };
    default: {
      const { par } = generatePuzzle(puzzle);
      const totalCycles = Math.round(par.totalCycles * 0.86);
      return {
        name: 'result',
        puzzle,
        metrics: { cycles: totalCycles / 21, totalCycles, testCount: 21, size: par.size, cost: par.cost + 1 },
        newBest: true,
      };
    }
  }
}

export function App() {
  const [storage] = useState(browserStorage);
  const [saved] = useState(() => load(storage));
  const [screen, setScreen] = useState<Screen>(() => devScreen() ?? (bootSeen() ? { name: 'menu' } : { name: 'boot' }));
  const [settings, setSettings] = useState<Settings>(saved.settings);
  const [progress, setProgress] = useState<Progress>(saved.progress);
  /** The program last on screen for each puzzle this session, so leaving and retrying keeps it. */
  const [drafts, setDrafts] = useState<Record<string, Program>>({});
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    document.documentElement.dataset.effects = settings.effects && !reducedMotion ? 'on' : 'off';
  }, [settings.effects, reducedMotion]);

  useEffect(() => {
    save(storage, { progress, settings });
  }, [storage, progress, settings]);

  const finishBoot = useCallback(() => {
    markBootSeen();
    setScreen({ name: 'menu' });
  }, []);

  const toLevels = () => setScreen({ name: 'levels' });
  const toMenu = () => setScreen({ name: 'menu' });
  const resetProgress = () => {
    setDrafts({});
    setProgress(EMPTY_PROGRESS);
  };
  const toSettings = () => setScreen({ name: 'settings', back: screen });

  /** The draft from this session, else the saved best program (with a notice saying so), else empty. */
  const startingProgram = (ref: PuzzleRef): { program: Program; notice: string | null } => {
    const draft = drafts[puzzleKey(ref)];
    if (draft) return { program: draft, notice: null };
    const saved = isCampaign(ref) ? progress.levels[ref.level] : undefined;
    if (saved?.bestProgram && saved.best) {
      const r = assemble(saved.bestProgram);
      if ('program' in r) {
        return {
          program: r.program,
          notice: `Loaded your best program (${formatCycles(saved.best.cycles)} cycles)`,
        };
      }
    }
    return { program: EMPTY_PROGRAM, notice: null };
  };

  const passed = (ref: PuzzleRef, metrics: Metrics, programText: string) => {
    const newBest = isCampaign(ref) && isBetter(metrics, progress.levels[ref.level]?.best ?? null);
    if (isCampaign(ref)) setProgress((p) => recordPass(p, ref.level, metrics, programText));
    setScreen({ name: 'result', puzzle: ref, metrics, newBest });
  };

  const failed = (ref: PuzzleRef) => {
    if (isCampaign(ref)) setProgress((p) => recordFailure(p, ref.level));
  };

  const nextLevel = (ref: PuzzleRef): (() => void) | null => {
    const level = ref.level + 1;
    if (level > LEVELS.length || levelStatus(progress, level) === 'locked') return null;
    return () => openPuzzle({ ...ref, level });
  };

  const openPuzzle = (ref: PuzzleRef) => setScreen({ name: 'puzzle', puzzle: ref, ...startingProgram(ref) });

  // The BIOS start-up comes before the terminal is on, so it fills the whole window.
  if (screen.name === 'boot') return <BootScreen onDone={finishBoot} reducedMotion={reducedMotion} />;
  if (screen.name === 'menu') {
    return (
      <MenuScreen
        settings={settings}
        onChange={setSettings}
        reducedMotion={reducedMotion}
        onResetProgress={resetProgress}
        onSinglePlayer={() => setScreen({ name: 'intro' })}
      />
    );
  }

  return (
    <Crt>
      {screen.name === 'intro' ? <TierIntroScreen onContinue={toLevels} onBack={toMenu} /> : null}
      {screen.name === 'levels' ? <LevelListScreen progress={progress} onPlay={openPuzzle} onMenu={toMenu} /> : null}
      {screen.name === 'puzzle' ? (
        <PuzzleScreen
          key={puzzleKey(screen.puzzle)}
          puzzle={screen.puzzle}
          initialProgram={screen.program}
          openingNotice={screen.notice}
          speed={settings.speed}
          soundOn={settings.sound}
          onLevels={toLevels}
          onSettings={toSettings}
          onDraft={(program) => {
            const key = puzzleKey(screen.puzzle);
            setDrafts((d) => (d[key] === program ? d : { ...d, [key]: program }));
          }}
          onPass={(metrics, text) => passed(screen.puzzle, metrics, text)}
          onFail={() => failed(screen.puzzle)}
        />
      ) : null}
      {screen.name === 'result' ? (
        <ResultScreen
          puzzle={screen.puzzle}
          metrics={screen.metrics}
          newBest={screen.newBest}
          onRetry={() => openPuzzle(screen.puzzle)}
          onNext={nextLevel(screen.puzzle)}
          onLevels={toLevels}
        />
      ) : null}
      {screen.name === 'settings' ? (
        <SettingsScreen
          settings={settings}
          onChange={setSettings}
          reducedMotion={reducedMotion}
          onResetProgress={resetProgress}
          onBack={() => setScreen(screen.back)}
        />
      ) : null}
    </Crt>
  );
}
