// Pure time formatting for the countdown timer.

// Format a number of seconds as M:SS, or H:MM:SS when an hour or more remains.
// Negative input is treated as zero so the display never shows a minus sign.
export function formatSeconds(totalSeconds: number): string {
  // Round down to whole seconds and clamp at zero.
  const safe = Math.max(0, Math.floor(totalSeconds));

  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  // Pad minutes and seconds to two digits. Hours only appear when needed.
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    const mm = String(minutes).padStart(2, '0');
    return `${hours}:${mm}:${ss}`;
  }
  return `${minutes}:${ss}`;
}

// The two timer modes: a countdown from a set length, or a stopwatch that counts up.
export type TimerMode = 'countdown' | 'stopwatch';

// Result of one tick: the new seconds value, and whether a countdown has just finished.
export interface TimerStep {
  seconds: number;
  done: boolean;
}

// Advance the timer by one second. A countdown stops at zero and reports done.
// A stopwatch simply counts up forever.
export function stepTimer(mode: TimerMode, seconds: number): TimerStep {
  if (mode === 'stopwatch') return { seconds: seconds + 1, done: false };
  if (seconds <= 1) return { seconds: 0, done: true };
  return { seconds: seconds - 1, done: false };
}
