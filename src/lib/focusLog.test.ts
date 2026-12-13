import { describe, expect, it } from 'vitest';
import { summarizeFocus } from './focusLog';

describe('summarizeFocus', () => {
  // No events means the window was never left.
  it('reports nothing when the window was never left', () => {
    expect(summarizeFocus([], 1000)).toEqual({ leaves: 0, awayMs: 0, awayNow: false });
  });

  // Each absence counts once, and its length is the time between leaving and returning.
  it('counts each absence and its length', () => {
    const events = [
      { at: 1000, type: 'left' as const },
      { at: 4000, type: 'returned' as const },
      { at: 9000, type: 'left' as const },
      { at: 10000, type: 'returned' as const },
    ];
    expect(summarizeFocus(events, 20000)).toEqual({ leaves: 2, awayMs: 4000, awayNow: false });
  });

  // A blur and a visibility change for one switch count as one leave.
  it('counts a repeated left while already away once', () => {
    const events = [
      { at: 1000, type: 'left' as const },
      { at: 1001, type: 'left' as const },
      { at: 3000, type: 'returned' as const },
    ];
    expect(summarizeFocus(events, 5000)).toEqual({ leaves: 1, awayMs: 2000, awayNow: false });
  });

  // While the window is still away, its time runs up to now.
  it('counts time up to now while still away', () => {
    expect(summarizeFocus([{ at: 1000, type: 'left' }], 3500)).toEqual({ leaves: 1, awayMs: 2500, awayNow: true });
  });
});
