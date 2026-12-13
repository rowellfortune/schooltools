// Pure logic for the exam monitor. It turns a list of "left" and "returned" events into a summary.
// A browser can only tell that the window was hidden or lost focus. It cannot tell what the user did.

// One change in window focus. "left" means the window was hidden or lost focus, "returned" means it came back.
export interface FocusEvent {
  at: number;
  type: 'left' | 'returned';
}

// What the monitor shows: how many times the window was left, total time away, and whether it is away now.
export interface FocusSummary {
  leaves: number;
  awayMs: number;
  awayNow: boolean;
}

// Summarise focus events up to `now`. A repeated "left" while already away counts once, because one
// switch often fires both a blur and a visibility change. A "left" that has no "returned" yet counts as away until `now`.
export function summarizeFocus(events: FocusEvent[], now: number): FocusSummary {
  let leaves = 0;
  let awayMs = 0;
  let leftAt: number | null = null;
  for (const event of events) {
    if (event.type === 'left') {
      // Ignore a second "left" while already away.
      if (leftAt === null) {
        leaves++;
        leftAt = event.at;
      }
    } else if (leftAt !== null) {
      // Close the open absence when the window comes back.
      awayMs += Math.max(0, event.at - leftAt);
      leftAt = null;
    }
  }
  if (leftAt !== null) awayMs += Math.max(0, now - leftAt);
  return { leaves, awayMs, awayNow: leftAt !== null };
}
