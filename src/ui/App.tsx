import { useCallback, useEffect, useState } from 'react';
import { LEVELS, type Metrics, type Program, assemble, generatePuzzle } from '../core/index.ts';
import { Crt } from './components/Crt.tsx';
import { EMPTY_PROGRESS, type Progress, recordFailure, recordPass } from './progress.ts';
import { BootScreen } from './screens/BootScreen.tsx';
import { LevelListScreen } from './screens/LevelListScreen.tsx';
import { MenuScreen } from './screens/MenuScreen.tsx';
import { type SignInOutcome, SignInScreen } from './screens/SignInScreen.tsx';
import { InviteScreen } from './screens/InviteScreen.tsx';
import { MatchesScreen } from './screens/MatchesScreen.tsx';
import { PuzzleScreen } from './screens/PuzzleScreen.tsx';
import { ResultScreen } from './screens/ResultScreen.tsx';
import { SettingsScreen } from './screens/SettingsScreen.tsx';
import { TierIntroScreen } from './screens/TierIntroScreen.tsx';
import { type PuzzleRef, SCREEN_NAMES, type Screen, isCampaign, puzzleKey } from './screens.ts';
import type { Settings } from './settings.ts';
import { browserStorage, load, save } from './storage.ts';
import { nextTutorialLevel, tutorialStatus } from './tutorial.ts';
import { usePrefersReducedMotion } from './useReducedMotion.ts';
import { serverOnline } from './api.ts';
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

const INVITE_KEY = 'duelcore.invite';
/** Holds the invite when sessionStorage is unavailable. */
let pendingInviteFallback: string | null = null;

/**
 * An invite link (`/?invite=…`) is kept for the session, so it survives the
 * trip to GitHub or Google if the player has to log on before accepting.
 */
function takeInviteParam(): void {
  const q = new URLSearchParams(window.location.search);
  const token = q.get('invite');
  if (!token) return;
  try {
    sessionStorage.setItem(INVITE_KEY, token);
  } catch {
    // Storage unavailable: the invite still opens now, but not after a logon trip.
    pendingInviteFallback = token;
  }
  q.delete('invite');
  const rest = q.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
}

function pendingInvite(): string | null {
  try {
    return sessionStorage.getItem(INVITE_KEY) ?? pendingInviteFallback;
  } catch {
    return pendingInviteFallback;
  }
}

function clearPendingInvite(): void {
  pendingInviteFallback = null;
  try {
    sessionStorage.removeItem(INVITE_KEY);
  } catch {
    // Nothing kept.
  }
}

/**
 * Coming back from GitHub or Google, the server sends the player to
 * `/?signin=ok|refused|error`. Open the logon screen to say how it went, and
 * tidy the address bar.
 */
function signInReturn(): SignInOutcome | null {
  const q = new URLSearchParams(window.location.search);
  const outcome = q.get('signin');
  if (outcome !== 'ok' && outcome !== 'refused' && outcome !== 'error') return null;
  q.delete('signin');
  const rest = q.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
  return outcome;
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
    case 'signin':
      return { name: 'signin', outcome: null };
    case 'matches':
      return { name: 'matches' };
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
      };
    }
  }
}

export function App() {
  const [storage] = useState(browserStorage);
  const [saved] = useState(() => load(storage));
  const [screen, setScreen] = useState<Screen>(() => {
    takeInviteParam();
    const outcome = signInReturn();
    const invite = pendingInvite();
    if (invite && outcome !== 'refused' && outcome !== 'error') return { name: 'invite', token: invite };
    if (outcome) return { name: 'signin', outcome };
    return devScreen() ?? (bootSeen() ? { name: 'menu' } : { name: 'boot' });
  });
  const [multiplayer, setMultiplayer] = useState<'checking' | 'online' | 'offline'>('checking');
  const [settings, setSettings] = useState<Settings>(saved.settings);
  const [progress, setProgress] = useState<Progress>(saved.progress);
  /** The program last on screen for each puzzle this session, so leaving and retrying keeps it. */
  const [drafts, setDrafts] = useState<Record<string, Program>>({});
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    document.documentElement.dataset.effects = settings.effects && !reducedMotion ? 'on' : 'off';
  }, [settings.effects, reducedMotion]);

  useEffect(() => {
    let live = true;
    void serverOnline().then((ok) => live && setMultiplayer(ok ? 'online' : 'offline'));
    return () => {
      live = false;
    };
  }, []);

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
  const toMatches = () => setScreen({ name: 'matches' });
  const toSignIn = () => setScreen({ name: 'signin', outcome: null });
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
          notice: `Loaded your passing program (${formatCycles(saved.best.cycles)} cycles)`,
        };
      }
    }
    return { program: EMPTY_PROGRAM, notice: null };
  };

  const passed = (ref: PuzzleRef, metrics: Metrics, programText: string) => {
    if (isCampaign(ref)) setProgress((p) => recordPass(p, ref.level, metrics, programText));
    setScreen({ name: 'result', puzzle: ref, metrics });
  };

  const failed = (ref: PuzzleRef) => {
    if (isCampaign(ref)) setProgress((p) => recordFailure(p, ref.level));
  };

  const nextLevel = (ref: PuzzleRef): (() => void) | null => {
    const level = nextTutorialLevel(ref.level);
    if (level === null || tutorialStatus(progress, level) === 'locked') return null;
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
        onTutorial={toLevels}
        multiplayer={multiplayer}
        onMultiplayer={() => setScreen({ name: 'signin', outcome: null })}
      />
    );
  }
  if (screen.name === 'signin') {
    return <SignInScreen outcome={screen.outcome} onBack={toMenu} onMatches={toMatches} />;
  }

  return (
    <Crt>
      {screen.name === 'matches' ? <MatchesScreen onMenu={toMenu} onOpen={null} onSignedOut={toSignIn} /> : null}
      {screen.name === 'invite' ? (
        <InviteScreen
          token={screen.token}
          onAccepted={() => {
            clearPendingInvite();
            toMatches();
          }}
          onSignIn={toSignIn}
          onMenu={() => {
            clearPendingInvite();
            toMenu();
          }}
        />
      ) : null}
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
