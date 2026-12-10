// Pure helpers for the name picker. Randomness is injected so tests stay deterministic.

// Turn a pasted block of text into a clean list of names.
// One name per line. Blank lines are dropped, whitespace is trimmed,
// and repeated names are removed while keeping the first occurrence.
export function parseNames(input: string): string[] {
  // Split on any line break style (Windows, Unix, old Mac).
  const lines = input.split(/\r?\n|\r/);

  // Use a Set to drop duplicates; it keeps insertion order.
  const unique = new Set<string>();
  for (const line of lines) {
    const name = line.trim();
    if (name !== '') unique.add(name);
  }

  return Array.from(unique);
}

// Result of one draw: the chosen name and the names still left in the pool.
export interface PickResult<T> {
  picked: T;
  remaining: T[];
}

// Pick one item at random without modifying the input array.
// Returns null when the pool is empty.
// The rng parameter defaults to Math.random but tests can pass a fixed function.
export function pickRandom<T>(
  items: T[],
  rng: () => number = Math.random,
): PickResult<T> | null {
  if (items.length === 0) return null;

  // Clamp to the last index in case rng returns exactly 1.
  const index = Math.min(Math.floor(rng() * items.length), items.length - 1);

  return {
    picked: items[index],
    remaining: items.filter((_, i) => i !== index),
  };
}
