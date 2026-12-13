import { describe, expect, it } from 'vitest';
import { isUsableRow, makeGroups, parseNames, pickName, shuffle, weightedGrade } from './schoolTools';

// A fixed random source, so the tests always get the same result.
const fixed = (value: number) => () => value;

describe('parseNames', () => {
  // Names come one per line, trimmed, with blank lines removed.
  it('trims names and drops blank lines', () => {
    expect(parseNames('  Ana \n\nBen\n   \nCara  ')).toEqual(['Ana', 'Ben', 'Cara']);
  });
});

describe('shuffle', () => {
  // A shuffle keeps every item once and leaves the original list alone.
  it('keeps the same items and does not change the input', () => {
    const input = ['a', 'b', 'c', 'd'];
    const out = shuffle(input, fixed(0.3));
    expect([...out].sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(input).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('pickName', () => {
  // An empty class has nobody to pick.
  it('returns null for an empty list', () => {
    expect(pickName([], fixed(0.5))).toBeNull();
  });

  // The random value chooses the position in the list.
  it('picks by the random value', () => {
    expect(pickName(['Ana', 'Ben', 'Cara'], fixed(0.5))).toBe('Ben');
    expect(pickName(['Ana', 'Ben', 'Cara'], fixed(0.99))).toBe('Cara');
  });
});

describe('makeGroups', () => {
  // Every name appears once, and no group is more than one person bigger than another.
  it('deals every name into groups that differ by at most one', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const groups = makeGroups(names, 3, fixed(0.2));
    expect(groups.length).toBe(3);
    expect(groups.flat().sort()).toEqual([...names].sort());
    const sizes = groups.map((g) => g.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  // A size of zero or a fraction makes no sense for a group.
  it('rejects a size below 1', () => {
    expect(() => makeGroups(['a'], 0)).toThrow(RangeError);
    expect(() => makeGroups(['a'], 1.5)).toThrow(RangeError);
  });

  // No names means no groups.
  it('returns no groups for an empty list', () => {
    expect(makeGroups([], 2)).toEqual([]);
  });
});

describe('weightedGrade', () => {
  // Each row contributes its share of the maximum, multiplied by its weight.
  it('averages scores by weight', () => {
    const grade = weightedGrade([
      { score: 8, max: 10, weight: 1 },
      { score: 90, max: 100, weight: 2 },
    ]);
    expect(grade).toBeCloseTo(((0.8 * 1 + 0.9 * 2) / 3) * 100);
  });

  // A row with no maximum cannot count, so it leaves the average alone.
  it('skips rows that cannot count', () => {
    expect(weightedGrade([{ score: 5, max: 0, weight: 1 }, { score: 7, max: 10, weight: 1 }])).toBeCloseTo(70);
    expect(isUsableRow({ score: 5, max: 0, weight: 1 })).toBe(false);
  });

  // With no usable weight there is no grade to show.
  it('returns null when nothing can count', () => {
    expect(weightedGrade([])).toBeNull();
    expect(weightedGrade([{ score: 1, max: 10, weight: 0 }])).toBeNull();
  });
});
