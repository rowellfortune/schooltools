// Class timer: a countdown for activities, with start, pause and reset controls.
import { useEffect, useState } from 'react';
import { formatSeconds } from '../lib/timer';

// Render the minutes input, the big countdown display and the control buttons.
export default function CountdownTimer() {
  // Length of the next run, in minutes. Kept as a string so the input can be empty while typing.
  const [minutesInput, setMinutesInput] = useState('10');
  // Seconds left on the clock right now.
  const [remaining, setRemaining] = useState(10 * 60);
  // Whether the clock is currently ticking.
  const [running, setRunning] = useState(false);

  // Tick once per second while running. The cleanup stops the interval when paused or unmounted.
  useEffect(() => {
    if (!running) return;

    // Clamp at zero so the display never goes negative. The updater stays pure: no side effects.
    const id = window.setInterval(() => {
      setRemaining((seconds) => Math.max(0, seconds - 1));
    }, 1000);

    return () => window.clearInterval(id);
  }, [running]);

  // Stop the clock once it reaches zero. Running this as an effect keeps side effects out of the updater.
  useEffect(() => {
    if (running && remaining === 0) setRunning(false);
  }, [running, remaining]);

  // Use the typed minutes when they are valid, otherwise fall back to one minute.
  const parsedMinutes = Number(minutesInput);
  const safeMinutes = Number.isFinite(parsedMinutes) && parsedMinutes > 0 ? parsedMinutes : 1;

  // Load the typed length into the clock and reset the countdown.
  const reset = () => {
    setRunning(false);
    setRemaining(Math.round(safeMinutes * 60));
  };

  const finished = remaining === 0;

  return (
    <section className="tool" aria-labelledby="timer-title">
      <h2 id="timer-title">Class timer</h2>
      <p className="hint">Set a length, then start. Use it for group work, quizzes or breaks.</p>

      <label className="field field--inline">
        <span className="field__label">Minutes</span>
        <input
          type="number"
          min={1}
          step={1}
          value={minutesInput}
          disabled={running}
          onChange={(e) => setMinutesInput(e.target.value)}
        />
      </label>

      <div
        className={finished ? 'timer-display timer-display--done' : 'timer-display'}
        role="timer"
        aria-live="off"
      >
        {formatSeconds(remaining)}
      </div>
      {finished && <p className="timer-message">Time is up.</p>}

      <div className="row-actions">
        {running ? (
          <button type="button" className="button" onClick={() => setRunning(false)}>
            Pause
          </button>
        ) : (
          <button
            type="button"
            className="button button--primary"
            onClick={() => {
              // Restart from the full length if the previous run already finished.
              if (remaining === 0) setRemaining(Math.round(safeMinutes * 60));
              setRunning(true);
            }}
          >
            {remaining === Math.round(safeMinutes * 60) ? 'Start' : 'Resume'}
          </button>
        )}
        <button type="button" className="button button--ghost" onClick={reset}>
          Reset
        </button>
      </div>
    </section>
  );
}
