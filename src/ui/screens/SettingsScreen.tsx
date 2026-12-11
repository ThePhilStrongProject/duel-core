import { useState } from 'react';
import { Button } from '../components/Button.tsx';
import { Header } from '../components/Header.tsx';
import { type Settings, STEPS_PER_SECOND, nextSpeed } from '../settings.ts';
import { sound } from '../sound.ts';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  reducedMotion: boolean;
  onResetProgress: () => void;
  onBack: () => void;
}

export function SettingsScreen({ settings, onChange, reducedMotion, onResetProgress, onBack }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  return (
    <>
      <Header />
      <h2 className="inverse">Settings</h2>
      <div className="scroll">
        <div className="settings-grid">
          <span>Screen effects</span>
          <div className="row">
            <Button
              variant="token"
              aria-pressed={settings.effects}
              onClick={() => onChange({ ...settings, effects: !settings.effects })}
            >
              [{settings.effects ? 'On' : 'Off'}]
            </Button>
            <span className="muted">
              {reducedMotion
                ? 'Your system asks for reduced motion, so effects stay off.'
                : 'Scanlines, vignette and flicker.'}
            </span>
          </div>

          <span>Run speed</span>
          <div className="row">
            <Button variant="token" onClick={() => onChange({ ...settings, speed: nextSpeed(settings.speed) })}>
              [{settings.speed}]
            </Button>
            <span className="muted">{STEPS_PER_SECOND[settings.speed]} steps a second when you press run.</span>
          </div>

          <span>Sound</span>
          <div className="row">
            <Button
              variant="token"
              aria-pressed={settings.sound}
              onClick={() => {
                const on = !settings.sound;
                onChange({ ...settings, sound: on });
                if (on) sound.play('pass');
              }}
            >
              [{settings.sound ? 'On' : 'Off'}]
            </Button>
            <span className="muted">Relay click per step, beep on failure, chime on pass.</span>
          </div>

          <span>Progress</span>
          <div className="row">
            {confirming ? (
              <>
                <span>Erase every level&apos;s progress and best scores?</span>
                <Button
                  variant="key"
                  onClick={() => {
                    onResetProgress();
                    setConfirming(false);
                    setResetDone(true);
                  }}
                >
                  Yes, reset
                </Button>
                <Button variant="key" onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="key"
                  onClick={() => {
                    setConfirming(true);
                    setResetDone(false);
                  }}
                >
                  Reset progress
                </Button>
                {resetDone ? (
                  <span className="muted" role="status">
                    Progress reset.
                  </span>
                ) : null}
              </>
            )}
          </div>

          <span>Credits</span>
          <span className="muted">
            Start-up font: IBM VGA 8x16 from The Ultimate Oldschool PC Font Pack by VileR (int10h.org), licensed CC
            BY-SA 4.0.
          </span>
        </div>
      </div>
      <div className="row rule">
        <Button onClick={onBack}>[Back]</Button>
      </div>
    </>
  );
}
