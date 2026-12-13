// Pure logic for the school tools: picking a name, making random groups and weighted grades.
// Nothing here touches the page, so every function can be tested with a fixed random source.

// A source of numbers from 0 up to, but not including, 1. Math.random fits, and tests pass a fixed one.
export type Random = () => number;

// A grade row: the score earned, the maximum possible, and how much this row counts.
export interface GradeRow {
  score: number;
  max: number;
  weight: number;
}

// Split a text box into names: one name per line, spaces trimmed, blank lines dropped.
export function parseNames(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

// Return a shuffled copy of the list with the Fisher-Yates method. The input list is not changed.
export function shuffle<T>(items: T[], random: Random = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    // Pick a position from 0 to i, then swap it with the item at i.
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Pick one name at random. Returns null when the list is empty.
export function pickName(names: string[], random: Random = Math.random): string | null {
  if (names.length === 0) return null;
  return names[Math.floor(random() * names.length)];
}

// Split names into random groups of about `size` people. Every group differs in size by at most one.
// The number of groups is the list length divided by the size, rounded up.
export function makeGroups(names: string[], size: number, random: Random = Math.random): string[][] {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError('Group size must be a whole number of 1 or more.');
  }
  const shuffled = shuffle(names, random);
  if (shuffled.length === 0) return [];
  const count = Math.ceil(shuffled.length / size);
  const groups: string[][] = Array.from({ length: count }, () => []);
  // Deal the shuffled names round by round, so the group sizes stay even.
  shuffled.forEach((name, index) => groups[index % count].push(name));
  return groups;
}

// True when a grade row can count: a positive maximum, a weight of zero or more, and a real score.
export function isUsableRow(row: GradeRow): boolean {
  return row.max > 0 && row.weight >= 0 && Number.isFinite(row.score) && Number.isFinite(row.weight);
}

// Weighted average of the usable rows, as a percentage. Returns null when no usable row has weight.
export function weightedGrade(rows: GradeRow[]): number | null {
  let earned = 0;
  let totalWeight = 0;
  for (const row of rows) {
    // Skip rows that cannot count, so one half-filled row does not break the total.
    if (!isUsableRow(row)) continue;
    earned += (row.score / row.max) * row.weight;
    totalWeight += row.weight;
  }
  if (totalWeight === 0) return null;
  return (earned / totalWeight) * 100;
}
