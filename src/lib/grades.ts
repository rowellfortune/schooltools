// Pure grade math. No React here, so every rule can be unit tested.

// One graded piece of work, such as a test, homework set or project.
export interface GradeItem {
  id: string;
  name: string;
  // Relative importance. A weight of 2 counts twice as much as a weight of 1.
  weight: number;
  // Points the student earned. Null means not graded yet, so the item is skipped.
  score: number | null;
  // Maximum points possible for this item.
  max: number;
}

// Result of a weighted average: the percentage, or null when nothing is graded yet.
export interface WeightedResult {
  percent: number | null;
  gradedItems: number;
}

// Calculate the weighted percentage across all items that have a score.
// Ungraded items and items with a zero weight or zero maximum are ignored,
// so they cannot divide by zero or skew the result.
export function calculateWeightedAverage(items: GradeItem[]): WeightedResult {
  // Keep only items that can contribute to the average.
  const graded = items.filter(
    (item) => item.score !== null && item.weight > 0 && item.max > 0,
  );

  // Sum of weights for graded items only. This is the denominator.
  const totalWeight = graded.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight === 0) {
    return { percent: null, gradedItems: 0 };
  }

  // Each item contributes its own percentage times its share of the weight.
  const weightedSum = graded.reduce(
    (sum, item) => sum + item.weight * ((item.score as number) / item.max),
    0,
  );

  return {
    percent: roundToOneDecimal((weightedSum / totalWeight) * 100),
    gradedItems: graded.length,
  };
}

// Round to one decimal place so the display stays readable.
export function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

// Map a percentage to a letter grade using a standard A to F scale.
// Adjust the thresholds here if your school uses a different scale.
export function letterGrade(percent: number): string {
  if (percent >= 90) return 'A';
  if (percent >= 80) return 'B';
  if (percent >= 70) return 'C';
  if (percent >= 60) return 'D';
  return 'F';
}

// Parse a form field into a number. Empty or non-numeric input becomes null.
export function parseOptionalNumber(raw: string): number | null {
  // Trim first so accidental spaces do not turn a valid number into null.
  const trimmed = raw.trim();
  if (trimmed === '') return null;

  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}
