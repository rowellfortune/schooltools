// Unit tests for the pure helpers: grades, name picker and timer formatting.
import { describe, expect, it } from 'vitest';
import {
  calculateWeightedAverage,
  letterGrade,
  parseOptionalNumber,
  type GradeItem,
} from './grades';
import { parseNames, pickRandom } from './picker';
import { formatSeconds, stepTimer } from './timer';

// Build a grade item with sensible defaults so each test only sets what it cares about.
function item(overrides: Partial<GradeItem>): GradeItem {
  return { id: 'x', name: 'Item', weight: 1, score: null, max: 100, ...overrides };
}

describe('calculateWeightedAverage', () => {
  // Equal weights should behave like a simple mean.
  it('averages equally weighted items', () => {
    const result = calculateWeightedAverage([
      item({ id: 'a', score: 80 }),
      item({ id: 'b', score: 60 }),
    ]);
    expect(result.percent).toBe(70);
    expect(result.gradedItems).toBe(2);
  });

  // A heavier weight should pull the average toward that item.
  it('respects weights', () => {
    const result = calculateWeightedAverage([
      item({ id: 'exam', weight: 3, score: 50 }),
      item({ id: 'homework', weight: 1, score: 100 }),
    ]);
    expect(result.percent).toBe(62.5);
  });

  // Ungraded items must not count as zero, or the average would drop unfairly.
  it('ignores items without a score', () => {
    const result = calculateWeightedAverage([
      item({ id: 'a', score: 90 }),
      item({ id: 'b', score: null }),
    ]);
    expect(result.percent).toBe(90);
    expect(result.gradedItems).toBe(1);
  });

  // With nothing graded there is no average to show.
  it('returns null when nothing is graded', () => {
    const result = calculateWeightedAverage([item({ score: null })]);
    expect(result.percent).toBeNull();
    expect(result.gradedItems).toBe(0);
  });

  // A zero maximum would divide by zero, so the item must be skipped.
  it('skips items with a zero maximum', () => {
    const result = calculateWeightedAverage([
      item({ id: 'bad', score: 5, max: 0 }),
      item({ id: 'good', score: 40, max: 50 }),
    ]);
    expect(result.percent).toBe(80);
  });

  // Scores on different scales should be compared as percentages.
  it('normalises different maximum scores', () => {
    const result = calculateWeightedAverage([
      item({ id: 'a', score: 8, max: 10 }),
      item({ id: 'b', score: 30, max: 40 }),
    ]);
    expect(result.percent).toBe(77.5);
  });
});

describe('letterGrade', () => {
  // Check each boundary, since off-by-one errors live there.
  it('maps boundaries to the correct letter', () => {
    expect(letterGrade(90)).toBe('A');
    expect(letterGrade(89.9)).toBe('B');
    expect(letterGrade(80)).toBe('B');
    expect(letterGrade(70)).toBe('C');
    expect(letterGrade(60)).toBe('D');
    expect(letterGrade(59.9)).toBe('F');
  });
});

describe('parseOptionalNumber', () => {
  // Empty input should mean "no value", not zero.
  it('returns null for blank or invalid input', () => {
    expect(parseOptionalNumber('')).toBeNull();
    expect(parseOptionalNumber('   ')).toBeNull();
    expect(parseOptionalNumber('abc')).toBeNull();
  });

  // Valid numbers should survive surrounding whitespace.
  it('parses valid numbers', () => {
    expect(parseOptionalNumber(' 42 ')).toBe(42);
    expect(parseOptionalNumber('3.5')).toBe(3.5);
  });
});

describe('parseNames', () => {
  // Mixed line endings, blank lines and duplicates should all be cleaned up.
  it('trims, drops blanks and removes duplicates', () => {
    const names = parseNames('  Ana \r\nBen\n\nAna\r\n  Chloe  \n');
    expect(names).toEqual(['Ana', 'Ben', 'Chloe']);
  });
});

describe('pickRandom', () => {
  // An empty pool has nothing to pick.
  it('returns null for an empty pool', () => {
    expect(pickRandom([])).toBeNull();
  });

  // A fixed random value should select a predictable item.
  it('picks the item at the index the rng selects', () => {
    const result = pickRandom(['a', 'b', 'c'], () => 0.5);
    expect(result?.picked).toBe('b');
    expect(result?.remaining).toEqual(['a', 'c']);
  });

  // An rng value of exactly 1 must not index past the end of the array.
  it('clamps when rng returns 1', () => {
    const result = pickRandom(['a', 'b'], () => 1);
    expect(result?.picked).toBe('b');
  });

  // The caller's array must stay untouched so the original pool survives.
  it('does not mutate the input array', () => {
    const pool = ['a', 'b', 'c'];
    pickRandom(pool, () => 0);
    expect(pool).toEqual(['a', 'b', 'c']);
  });
});

describe('formatSeconds', () => {
  // Under an hour should show M:SS with zero-padded seconds.
  it('formats minutes and seconds', () => {
    expect(formatSeconds(0)).toBe('0:00');
    expect(formatSeconds(65)).toBe('1:05');
    expect(formatSeconds(599)).toBe('9:59');
  });

  // An hour or more should show H:MM:SS.
  it('adds hours when needed', () => {
    expect(formatSeconds(3600)).toBe('1:00:00');
    expect(formatSeconds(3725)).toBe('1:02:05');
  });

  // Negative values and fractions should never produce odd output.
  it('clamps negatives and drops fractions', () => {
    expect(formatSeconds(-5)).toBe('0:00');
    expect(formatSeconds(59.9)).toBe('0:59');
  });
});

// Tests for the floating timer's one-second step.
describe('stepTimer', () => {
  // A countdown should count down and report done only when it reaches zero.
  it('counts a countdown down to zero and reports done', () => {
    expect(stepTimer('countdown', 3)).toEqual({ seconds: 2, done: false });
    expect(stepTimer('countdown', 1)).toEqual({ seconds: 0, done: true });
    expect(stepTimer('countdown', 0)).toEqual({ seconds: 0, done: true });
  });

  // A stopwatch should keep counting up and never report done.
  it('counts a stopwatch up without ending', () => {
    expect(stepTimer('stopwatch', 59)).toEqual({ seconds: 60, done: false });
  });
});
