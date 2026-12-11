import { useState } from 'react';
import { type Settings, nextSpeed } from '../settings.ts';
import { sound } from '../sound.ts';

type ItemId = 'single' | 'multi' | 'effects' | 'speed' | 'sound' | 'reset' | 'credits';

const HELP: Record<ItemId, string> = {
  single: 'Start the campaign: 9 levels on Rev 0 hardware. Your progress and best programs are kept.',
  multi: 'Race a rival on the same puzzle. Not installed yet.',
  effects: 'Scanlines, vignette and flicker on the terminal.',
  speed: 'How fast a program runs when you press Run in the debugger.',
  sound: 'Relay click per step, beep on failure, chime on pass.',
  reset: "Erase every level's progress and best scores. Asks first.",
  credits:
    'Start-up font: IBM VGA 8x16 from The Ultimate Oldschool PC Font Pack by VileR (int10h.org), licensed CC BY-SA 4.0.',
};

const SPEED_NAMES = { slow: 'Slow', normal: 'Normal', fast: 'Fast', turbo: 'Turbo' } as const;

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  reducedMotion: boolean;
  onResetProgress: () => void;
  onSinglePlayer: () => void;
}

/**
 * The game's home: a 2000s BIOS setup utility. Starts single player, lists
 * multiplayer (not installed yet), and holds the settings. Mouse first: a
 * click picks an item or changes its value, and pointing at an item explains
 * it in the help box.
 */
export function MenuScreen({ settings, onChange, reducedMotion, onResetProgress, onSinglePlayer }: Props) {
  const [selected, setSelected] = useState<ItemId>('single');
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
          <button {...itemProps('single')} onClick={onSinglePlayer}>
            <span aria-hidden="true">►</span>
            <span>Start Single Player</span>
          </button>
          <button
            {...itemProps('multi')}
            aria-disabled="true"
            className={`${itemProps('multi').className} setup-item--off`}
            onClick={() => {
              setSelected('multi');
              setNote('Multiplayer: not installed. No rival detected on the line.');
            }}
          >
            <span aria-hidden="true">►</span>
            <span>Start Multiplayer</span>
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
            <span>Erase all progress and best scores?</span>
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
