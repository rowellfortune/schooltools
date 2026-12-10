// Pure expression evaluator for the calculator: a tokenizer and a recursive-descent parser.
// No React here, so every rule can be unit tested.

// Trig functions read angles in degrees or radians.
export type AngleMode = 'deg' | 'rad';

// Raised for anything the student typed wrongly or any maths that has no real answer.
export class CalcError extends Error {}

// One unit of input: a number, a name (function, constant or ANS), an operator, or a bracket.
type Token =
  | { kind: 'num'; value: number }
  | { kind: 'ident'; value: string }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '^' | '!' }
  | { kind: 'lparen' }
  | { kind: 'rparen' };

// Symbols shown on the keypad that map to the ASCII operators the parser uses.
const SYMBOL_MAP: Record<string, Token> = {
  '+': { kind: 'op', value: '+' },
  '-': { kind: 'op', value: '-' },
  '−': { kind: 'op', value: '-' },
  '*': { kind: 'op', value: '*' },
  '×': { kind: 'op', value: '*' },
  '/': { kind: 'op', value: '/' },
  '÷': { kind: 'op', value: '/' },
  '^': { kind: 'op', value: '^' },
  '!': { kind: 'op', value: '!' },
  '(': { kind: 'lparen' },
  ')': { kind: 'rparen' },
};

// Split text into tokens. Whitespace is skipped. Anything unknown is a syntax error.
export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Skip spaces between tokens.
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Numbers: digits with an optional decimal point. A second point makes the number invalid.
    if (/[0-9.]/.test(ch)) {
      let end = i;
      while (end < input.length && /[0-9.]/.test(input[end])) end++;
      const value = Number(input.slice(i, end));
      if (!Number.isFinite(value)) throw new CalcError('Syntax error');
      tokens.push({ kind: 'num', value });
      i = end;
      continue;
    }

    // Names: letters, plus the square-root and pi symbols from the keypad.
    if (/[a-zA-Z]/.test(ch)) {
      let end = i;
      while (end < input.length && /[a-zA-Z]/.test(input[end])) end++;
      tokens.push({ kind: 'ident', value: input.slice(i, end).toLowerCase() });
      i = end;
      continue;
    }
    if (ch === '√') {
      tokens.push({ kind: 'ident', value: 'sqrt' });
      i++;
      continue;
    }
    if (ch === 'π') {
      tokens.push({ kind: 'ident', value: 'pi' });
      i++;
      continue;
    }

    // Operators and brackets from the lookup table.
    const symbol = SYMBOL_MAP[ch];
    if (!symbol) throw new CalcError('Syntax error');
    tokens.push(symbol);
    i++;
  }

  return tokens;
}

// Shared state while the parser walks the tokens.
interface ParseState {
  tokens: Token[];
  pos: number;
  mode: AngleMode;
  ans: number;
}

// Look at the next token without consuming it.
function peek(state: ParseState): Token | undefined {
  return state.tokens[state.pos];
}

// Consume the next token and return it.
function advance(state: ParseState): Token {
  const token = state.tokens[state.pos];
  if (!token) throw new CalcError('Syntax error');
  state.pos++;
  return token;
}

// Consume a closing bracket, or fail if the bracket is missing.
function expectRparen(state: ParseState): void {
  const token = peek(state);
  if (!token || token.kind !== 'rparen') throw new CalcError('Syntax error');
  state.pos++;
}

// Grammar, lowest precedence first: expression (+ -), term (* /), unary sign, power (^), postfix (!), primary.
// Parse a sum or difference.
function parseExpr(state: ParseState): number {
  let value = parseTerm(state);
  for (let token = peek(state); token?.kind === 'op' && (token.value === '+' || token.value === '-'); token = peek(state)) {
    advance(state);
    const right = parseTerm(state);
    value = token.value === '+' ? value + right : value - right;
  }
  return value;
}

// Parse a product or quotient.
function parseTerm(state: ParseState): number {
  let value = parseUnary(state);
  for (let token = peek(state); token?.kind === 'op' && (token.value === '*' || token.value === '/'); token = peek(state)) {
    advance(state);
    const right = parseUnary(state);
    value = token.value === '*' ? value * right : value / right;
  }
  return value;
}

// Parse a leading plus or minus. Power binds tighter, so -2^2 means -(2^2).
function parseUnary(state: ParseState): number {
  const token = peek(state);
  if (token?.kind === 'op' && token.value === '-') {
    advance(state);
    return -parseUnary(state);
  }
  if (token?.kind === 'op' && token.value === '+') {
    advance(state);
    return parseUnary(state);
  }
  return parsePower(state);
}

// Parse a power. Powers are right-associative, so 2^3^2 means 2^(3^2).
function parsePower(state: ParseState): number {
  const base = parsePostfix(state);
  const token = peek(state);
  if (token?.kind === 'op' && token.value === '^') {
    advance(state);
    return Math.pow(base, parseUnary(state));
  }
  return base;
}

// Parse factorial marks after a value, such as 5!.
function parsePostfix(state: ParseState): number {
  let value = parsePrimary(state);
  for (let token = peek(state); token?.kind === 'op' && token.value === '!'; token = peek(state)) {
    advance(state);
    value = factorial(value);
  }
  return value;
}

// Parse a number, a bracketed group, a constant, or a function call such as sin(30).
function parsePrimary(state: ParseState): number {
  const token = advance(state);

  if (token.kind === 'num') return token.value;

  if (token.kind === 'lparen') {
    const value = parseExpr(state);
    expectRparen(state);
    return value;
  }

  if (token.kind === 'ident') {
    if (token.value === 'pi') return Math.PI;
    if (token.value === 'e') return Math.E;
    if (token.value === 'ans') return state.ans;

    // Every other name must be a function followed by a bracketed argument.
    const next = peek(state);
    if (!next || next.kind !== 'lparen') throw new CalcError('Syntax error');
    advance(state);
    const argument = parseExpr(state);
    expectRparen(state);
    return applyFunction(token.value, argument, state.mode);
  }

  throw new CalcError('Syntax error');
}

// Convert an angle from the chosen mode into radians, for the sine, cosine and tangent functions.
function toRadians(value: number, mode: AngleMode): number {
  return mode === 'deg' ? (value * Math.PI) / 180 : value;
}

// Convert a result in radians back into the chosen mode, for the inverse trig functions.
function fromRadians(value: number, mode: AngleMode): number {
  return mode === 'deg' ? (value * 180) / Math.PI : value;
}

// Run a named function on its argument. Unknown names are a syntax error.
function applyFunction(name: string, x: number, mode: AngleMode): number {
  switch (name) {
    case 'sin':
      return Math.sin(toRadians(x, mode));
    case 'cos':
      return Math.cos(toRadians(x, mode));
    case 'tan':
      return Math.tan(toRadians(x, mode));
    case 'asin':
      return fromRadians(Math.asin(x), mode);
    case 'acos':
      return fromRadians(Math.acos(x), mode);
    case 'atan':
      return fromRadians(Math.atan(x), mode);
    case 'ln':
      return Math.log(x);
    case 'log':
      return Math.log10(x);
    case 'sqrt':
      return Math.sqrt(x);
    default:
      throw new CalcError('Syntax error');
  }
}

// Factorial for whole numbers from 0 to 170. Larger values overflow the number type.
function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new CalcError('Math error');
  let result = 1;
  for (let k = 2; k <= n; k++) result *= k;
  return result;
}

// Evaluate one expression. The answer must be a real, finite number.
export function evaluate(input: string, mode: AngleMode, ans = 0): number {
  const tokens = tokenize(input);
  if (tokens.length === 0) throw new CalcError('Syntax error');

  const state: ParseState = { tokens, pos: 0, mode, ans };
  const value = parseExpr(state);

  // Anything left over means the expression was not complete or had a stray bracket.
  if (state.pos !== tokens.length) throw new CalcError('Syntax error');
  if (!Number.isFinite(value)) throw new CalcError('Math error');
  return value;
}

// Format a result for the display: up to 10 significant digits, with scientific notation for very large or small values.
export function formatResult(value: number): string {
  const rounded = Number(value.toPrecision(10));
  const magnitude = Math.abs(rounded);
  if (magnitude !== 0 && (magnitude >= 1e10 || magnitude < 1e-6)) {
    return rounded.toExponential(5).replace('e+', 'E').replace('e-', 'E-');
  }
  return String(rounded);
}
