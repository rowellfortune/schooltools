// Unit tests for the pure timer helpers.
import { describe, expect, it } from 'vitest';
import { formatSeconds, stepTimer } from './timer';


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
