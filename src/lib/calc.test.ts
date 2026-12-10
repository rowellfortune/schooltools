// Unit tests for the calculator: precedence, angle modes, functions, errors and display formatting.
import { describe, expect, it } from 'vitest';
import { CalcError, evaluate, formatResult } from './calc';

describe('evaluate: arithmetic and precedence', () => {
  // Multiplication and division bind tighter than addition and subtraction.
  it('applies the usual operator precedence', () => {
    expect(evaluate('2+3*4', 'deg')).toBe(14);
    expect(evaluate('(2+3)*4', 'deg')).toBe(20);
    expect(evaluate('10-4-3', 'deg')).toBe(3);
  });

  // Keypad symbols should work the same as ASCII operators.
  it('accepts keypad symbols as well as ASCII operators', () => {
    expect(evaluate('6÷3×2', 'deg')).toBe(4);
    expect(evaluate('5−2', 'deg')).toBe(3);
  });

  // Unary minus in front of a power follows maths convention: -2^2 is -4.
  it('treats a leading minus as applying after the power', () => {
    expect(evaluate('-2^2', 'deg')).toBe(-4);
    expect(evaluate('(-2)^2', 'deg')).toBe(4);
  });

  // Powers are right-associative: 2^3^2 is 2^9, not 8^2.
  it('evaluates powers right to left', () => {
    expect(evaluate('2^3^2', 'deg')).toBe(512);
  });

  // Factorial binds tighter than the power sign, so 3^4! means 3^(4!).
  it('applies factorial before powers', () => {
    expect(evaluate('5!', 'deg')).toBe(120);
    expect(evaluate('3^3!', 'deg')).toBe(Math.pow(3, 6));
  });
});

describe('evaluate: angle modes and functions', () => {
  // In degree mode, sin 30 should be one half.
  it('reads angles in degrees', () => {
    expect(evaluate('sin(30)', 'deg')).toBeCloseTo(0.5, 12);
    expect(evaluate('cos(60)', 'deg')).toBeCloseTo(0.5, 12);
  });

  // In radian mode, the same input means a different angle.
  it('reads angles in radians', () => {
    expect(evaluate('sin(pi/2)', 'rad')).toBeCloseTo(1, 12);
  });

  // Inverse trig returns degrees in degree mode.
  it('returns inverse trig results in the chosen mode', () => {
    expect(evaluate('asin(1)', 'deg')).toBeCloseTo(90, 10);
    expect(evaluate('atan(1)', 'rad')).toBeCloseTo(Math.PI / 4, 12);
  });

  // log is base 10 and ln is natural log.
  it('computes log and ln', () => {
    expect(evaluate('log(1000)', 'deg')).toBeCloseTo(3, 12);
    expect(evaluate('ln(e)', 'deg')).toBeCloseTo(1, 12);
  });

  // Square root accepts the keypad symbol too.
  it('computes square roots, including the √ symbol', () => {
    expect(evaluate('sqrt(16)', 'deg')).toBe(4);
    expect(evaluate('√(81)', 'deg')).toBe(9);
  });

  // ANS uses the value passed in from the previous result.
  it('uses the previous answer for ANS', () => {
    expect(evaluate('ANS*2', 'deg', 21)).toBe(42);
  });
});

describe('evaluate: errors', () => {
  // Division by zero has no real answer, so it must not show Infinity.
  it('reports division by zero as a math error', () => {
    expect(() => evaluate('1/0', 'deg')).toThrow(CalcError);
  });

  // Square roots of negative numbers are not real.
  it('reports roots of negative numbers as a math error', () => {
    expect(() => evaluate('sqrt(-1)', 'deg')).toThrow(CalcError);
  });

  // Unmatched brackets and incomplete input are syntax errors.
  it('reports unbalanced brackets and incomplete input', () => {
    expect(() => evaluate('(2+3', 'deg')).toThrow(CalcError);
    expect(() => evaluate('2+3)', 'deg')).toThrow(CalcError);
    expect(() => evaluate('2+', 'deg')).toThrow(CalcError);
    expect(() => evaluate('', 'deg')).toThrow(CalcError);
  });

  // Unknown names and stray characters must be rejected, not guessed at.
  it('rejects unknown names and characters', () => {
    expect(() => evaluate('foo(2)', 'deg')).toThrow(CalcError);
    expect(() => evaluate('2 # 3', 'deg')).toThrow(CalcError);
  });

  // Factorials of negative or non-whole numbers are not defined.
  it('rejects factorials that are not defined', () => {
    expect(() => evaluate('(-1)!', 'deg')).toThrow(CalcError);
    expect(() => evaluate('2.5!', 'deg')).toThrow(CalcError);
  });
});

describe('formatResult', () => {
  // Floating-point noise, such as 0.1 + 0.2, should show as the clean value.
  it('rounds away floating-point noise', () => {
    expect(formatResult(0.1 + 0.2)).toBe('0.3');
    expect(formatResult(evaluate('sin(30)', 'deg'))).toBe('0.5');
  });

  // Very large and very small values switch to scientific notation.
  it('uses scientific notation for very large and very small values', () => {
    expect(formatResult(12345678901)).toBe('1.23457E10');
    expect(formatResult(0.0000001)).toBe('1.00000E-7');
  });
});
