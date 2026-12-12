import { useState } from 'react';
import { type Settings, nextSpeed } from '../settings.ts';
import { sound } from '../sound.ts';

type ItemId = 'tutorial' | 'multi' | 'effects' | 'speed' | 'sound' | 'reset' | 'credits';

const HELP: Record<ItemId, string> = {
  tutorial: 'Learn the machine: 3 practice levels on Rev 0 hardware, offline. Your progress is kept.',
  multi: 'Play a whole campaign against a rival, level by level.',
  effects: 'Scanlines, vignette and flicker on the terminal.',
  speed: 'How fast a program runs when you press Run in the debugger.',
  sound: 'Relay click per step, beep on failure, chime on pass.',
  reset: "Erase the tutorial's progress. Asks first.",
  credits:
    'Start-up font: IBM VGA 8x16 from The Ultimate Oldschool PC Font Pack by VileR (int10h.org), licensed CC BY-SA 4.0.',
};

const SPEED_NAMES = { slow: 'Slow', normal: 'Normal', fast: 'Fast', turbo: 'Turbo' } as const;

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  reducedMotion: boolean;
  onResetProgress: () => void;
  onTutorial: () => void;
  /** Whether the multiplayer server answers: it does not on builds hosted without it. */
  multiplayer: 'checking' | 'online' | 'offline';
  onMultiplayer: () => void;
}

/**
 * The game's home: a 2000s BIOS setup utility. Starts the tutorial, lists
 * multiplayer (not installed yet), and holds the settings. Mouse first: a
 * click picks an item or changes its value, and pointing at an item explains
 * it in the help box.
 */
export function MenuScreen({ settings, onChange, reducedMotion, onResetProgress, onTutorial, multiplayer, onMultiplayer }: Props) {
  const [selected, setSelected] = useState<ItemId>('tutorial');
  const [note, setNote] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const point = (id: ItemId) => () => {
    setSelected(id);
    setNote(null);
  };
  const itemProps = (id: ItemId) => ({
    type: 'button' as const,
    className: id === selected ? 'setup-item setup-item--on' : 'setup-item',
    onMouseEnter: point(id),
    onFocus: point(id),
  });

  const help =
    note ??
    (selected === 'effects' && reducedMotion
      ? 'Scanlines, vignette and flicker. Your system asks for reduced motion, so they stay off.'
      : HELP[selected]);

  return (
    <div className="setup">
      <h1 className="setup-title">Duel Core CMOS Setup Utility</h1>
      <span className="setup-copy">Copyright (C) 2003 Duel Core Systems, Inc.</span>

      <div className="setup-main">
        <div className="setup-col setup-col--left">
          <button
            {...itemProps('multi')}
            aria-disabled={multiplayer === 'online' ? undefined : true}
            className={`${itemProps('multi').className}${multiplayer === 'online' ? '' : ' setup-item--off'}`}
            onClick={() => {
              if (multiplayer === 'online') {
                onMultiplayer();
                return;
              }
              setSelected('multi');
              setNote(
                multiplayer === 'checking'
                  ? 'Multiplayer: looking for the server…'
                  : 'Multiplayer: not installed. No rival detected on the line.',
              );
            }}
          >
            <span aria-hidden="true">►</span>
            <span>Start Multiplayer</span>
          </button>
          <button {...itemProps('tutorial')} onClick={onTutorial}>
            <span aria-hidden="true">►</span>
            <span>Tutorial</span>
          </button>
        </div>

        <div className="setup-col">
          <button
            {...itemProps('effects')}
            aria-pressed={settings.effects}
            onClick={() => onChange({ ...settings, effects: !settings.effects })}
          >
            <span className="setup-label">Screen Effects</span>
            <span>[{settings.effects ? 'Enabled' : 'Disabled'}]</span>
          </button>
          <button {...itemProps('speed')} onClick={() => onChange({ ...settings, speed: nextSpeed(settings.speed) })}>
            <span className="setup-label">Run Speed</span>
            <span>[{SPEED_NAMES[settings.speed]}]</span>
          </button>
          <button
            {...itemProps('sound')}
            aria-pressed={settings.sound}
            onClick={() => {
              const on = !settings.sound;
              onChange({ ...settings, sound: on });
              if (on) sound.play('pass');
            }}
          >
            <span className="setup-label">Sound</span>
            <span>[{settings.sound ? 'Enabled' : 'Disabled'}]</span>
          </button>
          <button
            {...itemProps('reset')}
            onClick={() => {
              setSelected('reset');
              setNote(null);
              setConfirming(true);
            }}
          >
            <span className="setup-label">Reset Progress</span>
          </button>
          <button {...itemProps('credits')} onClick={point('credits')}>
            <span className="setup-label">Credits</span>
          </button>
        </div>
      </div>

      <div className="setup-foot">
        <div className="setup-keys">
          <span>Click : Select Item</span>
          <span>Click again : Change Value</span>
        </div>
        <p className="setup-help" role="status">
          {help}
        </p>
      </div>

      {confirming ? (
        <div className="setup-dialog-backdrop">
          <div className="setup-dialog" role="alertdialog" aria-modal="true" aria-label="Reset progress">
            <span>Erase the tutorial's progress?</span>
            <div className="setup-dialog-buttons">
              <button
                type="button"
                className="setup-dialog-yes"
                onClick={() => {
                  onResetProgress();
                  setConfirming(false);
                  setNote('Progress reset.');
                }}
              >
                Yes
              </button>
              {/* The safe choice takes focus in a confirm box. */}
              <button type="button" className="setup-dialog-no" autoFocus onClick={() => setConfirming(false)}>
                No
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
