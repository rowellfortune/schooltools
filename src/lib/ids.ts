// Id generation that works on any origin. crypto.randomUUID is missing on plain http pages.

// Return a unique-enough id for a page or drawing item. Not for security use.
export function createId(): string {
  // Combine a random part with the current time so ids stay unique within one browser.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
