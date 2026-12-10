// Floating timer: a small panel fixed to the bottom-right corner, visible on every tab.
// It offers a countdown and a stopwatch. Closing it collapses to a single button.
import { useEffect, useState } from 'react';
import { formatSeconds, stepTimer, type TimerMode } from '../lib/timer';
import { playChime, unlockChime } from '../lib/chime';

// Render the collapsed launcher button, or the full panel when it is open.
export default function FloatingTimer() {
  // Whether the full panel is showing or only the launcher button.
  const [open, setOpen] = useState(false);
  // The whiteboard's Insert menu asks for the timer through a window event, so it opens here.
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('schooltools:open-timer', show);
    return () => window.removeEventListener('schooltools:open-timer', show);
  }, []);
  // Countdown or stopwatch.
  const [mode, setMode] = useState<TimerMode>('countdown');
  // Length of the countdown in minutes, kept as text so the field can be empty while typing.
  const [minutesInput, setMinutesInput] = useState('5');
  // Seconds shown on the clock. Counts down in countdown mode and up in stopwatch mode.
  const [seconds, setSeconds] = useState(5 * 60);
  // Whether the clock is ticking.
  const [running, setRunning] = useState(false);

  // Turn the minutes field into a usable number. Anything invalid falls back to one minute.
  const minutes = Number(minutesInput);
  const countdownLength = Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes * 60) : 60;

  // Tick once per second while running. The cleanup stops the interval on pause, mode change or close.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((current) => stepTimer(mode, current).seconds);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  // Stop a countdown when it reaches zero and sound the chime once. Kept as an effect so the state updater stays pure.
  useEffect(() => {
    if (running && mode === 'countdown' && seconds === 0) {
      setRunning(false);
      playChime();
    }
  }, [running, mode, seconds]);

  // Switch between countdown and stopwatch. Switching stops the clock and resets it.
  const switchMode = (next: TimerMode) => {
    setRunning(false);
    setMode(next);
    setSeconds(next === 'countdown' ? countdownLength : 0);
  };

  // Start or resume. A finished countdown restarts from its full length.
  const start = () => {
    // Unlock audio here, inside the click, so the chime can play later.
    unlockChime();
    if (mode === 'countdown' && seconds === 0) setSeconds(countdownLength);
    setRunning(true);
  };

  // Stop the clock and return it to its starting value for the current mode.
  const reset = () => {
    setRunning(false);
    setSeconds(mode === 'countdown' ? countdownLength : 0);
  };

  // Collapsed state: a single launcher button in the corner.
  if (!open) {
    return (
      <button
        type="button"
        className="float-launcher"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        Timer {running ? formatSeconds(seconds) : ''}
      </button>
    );
  }

  const finished = mode === 'countdown' && seconds === 0;

  return (
    <aside className="float-timer" aria-label="Floating timer">
      <div className="float-timer__header">
        <strong>Timer</strong>
        <button type="button" className="button button--ghost" aria-label="Close timer" onClick={() => setOpen(false)}>
          ×
        </button>
      </div>

      <div className="float-timer__modes" role="group" aria-label="Timer mode">
        <button
          type="button"
          className={mode === 'countdown' ? 'button button--primary' : 'button'}
          aria-pressed={mode === 'countdown'}
          onClick={() => switchMode('countdown')}
        >
          Countdown
        </button>
        <button
          type="button"
          className={mode === 'stopwatch' ? 'button button--primary' : 'button'}
          aria-pressed={mode === 'stopwatch'}
          onClick={() => switchMode('stopwatch')}
        >
          Stopwatch
        </button>
      </div>

      {mode === 'countdown' && (
        <label className="field field--inline">
          <span className="field__label">Minutes</span>
          <input
            type="number"
            min={1}
            step={1}
            value={minutesInput}
            disabled={running}
            onChange={(e) => {
              setMinutesInput(e.target.value);
              // Show the new length right away while the clock is idle.
              const next = Number(e.target.value);
              if (!running && Number.isFinite(next) && next > 0) setSeconds(Math.round(next * 60));
            }}
          />
        </label>
      )}

      <div
        className={finished ? 'float-timer__display float-timer__display--done' : 'float-timer__display'}
        role="timer"
        aria-live="off"
      >
        {formatSeconds(seconds)}
      </div>
      {finished && <p className="timer-message">Time is up.</p>}

      <div className="row-actions">
        {running ? (
          <button type="button" className="button" onClick={() => setRunning(false)}>
            Pause
          </button>
        ) : (
          <button type="button" className="button button--primary" onClick={start}>
            {seconds === 0 || seconds === (mode === 'countdown' ? countdownLength : 0) ? 'Start' : 'Resume'}
          </button>
        )}
        <button type="button" className="button button--ghost" onClick={reset}>
          Reset
        </button>
      </div>
    </aside>
  );
}
