// Scientific calculator tab. Keys build an expression, and '=' evaluates it with the pure parser in lib/calc.ts.
import { useEffect, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { CalcError, evaluate, formatResult, type AngleMode } from '../lib/calc';

// Kinds of text a key can add. They decide what happens when a key follows '='.
type KeyKind = 'num' | 'op' | 'fn';

// Everything a key or the keyboard can ask the calculator to do.
type CalcAction =
  | { type: 'insert'; text: string; kind: KeyKind }
  | { type: 'equals' }
  | { type: 'delete' }
  | { type: 'clear' }
  | { type: 'toggleMode' };

// Full state of the calculator screen.
interface CalcState {
  expr: string; // what the student has typed
  result: string; // last formatted answer shown on screen
  error: string | null; // message shown instead of the result when the expression fails
  fresh: boolean; // true right after '=', so the next key starts a new sum
  mode: AngleMode;
  ans: number; // full-precision last answer, used by ANS
}

// State when the calculator first opens.
const START: CalcState = { expr: '', result: '0', error: null, fresh: false, mode: 'deg', ans: 0 };

// Apply one action to the state. Pure, so the keypad and the keyboard share the same rules.
function reduce(state: CalcState, action: CalcAction): CalcState {
  switch (action.type) {
    case 'insert': {
      // After '=', a number or function starts a new sum. An operator carries on from the last answer.
      if (state.fresh) {
        const start = action.kind === 'op' ? 'ANS' : '';
        return { ...state, expr: start + action.text, error: null, fresh: false };
      }
      return { ...state, expr: state.expr + action.text, error: null };
    }
    case 'equals': {
      // Nothing typed, so there is nothing to evaluate.
      if (!state.expr.trim()) return state;
      try {
        const value = evaluate(state.expr, state.mode, state.ans);
        return { ...state, result: formatResult(value), ans: value, error: null, fresh: true };
      } catch (err) {
        // Keep the expression on screen so the student can fix it.
        const message = err instanceof CalcError ? err.message : 'Math error';
        return { ...state, error: message, fresh: false };
      }
    }
    case 'delete':
      // Remove the last character typed.
      return { ...state, expr: state.expr.slice(0, -1), error: null, fresh: false };
    case 'clear':
      // All Clear wipes the screen but keeps the last answer and the angle mode.
      return { ...START, mode: state.mode, ans: state.ans };
    case 'toggleMode':
      return { ...state, mode: state.mode === 'deg' ? 'rad' : 'deg' };
  }
}

// One key on the keypad. `span` lets a key cover more than one grid cell.
interface KeyDef {
  label: string;
  action: CalcAction;
  tone: 'num' | 'op' | 'fn' | 'util' | 'eq';
  span?: 'tall' | 'wide';
}

// Helper: a digit or constant that adds its text as a number.
function num(text: string): KeyDef {
  return { label: text, action: { type: 'insert', text, kind: 'num' }, tone: 'num' };
}

// Helper: an operator that adds its symbol.
function op(label: string, text: string = label): KeyDef {
  return { label, action: { type: 'insert', text, kind: 'op' }, tone: 'op' };
}

// Helper: a function or bracket that adds its text.
function fn(label: string, text: string): KeyDef {
  return { label, action: { type: 'insert', text, kind: 'fn' }, tone: 'fn' };
}

// The keypad, row by row across five columns. '=' is tall and '0' is wide, so they fill the bottom corner.
const KEYPAD: KeyDef[] = [
  { label: 'DEG', action: { type: 'toggleMode' }, tone: 'util' },
  fn('(', '('),
  fn(')', ')'),
  { label: 'AC', action: { type: 'clear' }, tone: 'util' },
  { label: 'DEL', action: { type: 'delete' }, tone: 'util' },

  fn('sin', 'sin('),
  fn('cos', 'cos('),
  fn('tan', 'tan('),
  fn('ln', 'ln('),
  fn('log', 'log('),

  fn('sin⁻¹', 'asin('),
  fn('cos⁻¹', 'acos('),
  fn('tan⁻¹', 'atan('),
  fn('√', '√('),
  op('x²', '^2'),

  op('^'),
  num('π'),
  num('e'),
  op('!'),
  num('ANS'),

  num('7'),
  num('8'),
  num('9'),
  op('÷'),
  op('×'),

  num('4'),
  num('5'),
  num('6'),
  op('−'),
  op('+'),

  num('1'),
  num('2'),
  num('3'),
  num('.'),
  { label: '=', action: { type: 'equals' }, tone: 'eq', span: 'tall' },

  { ...num('0'), span: 'wide' },
];

// Map a keyboard key to a calculator action. Symbols match the keypad, so the screen looks the same either way.
function actionForKey(key: string): CalcAction | null {
  // Digits and the decimal point.
  if (/^[0-9]$/.test(key) || key === '.') return { type: 'insert', text: key, kind: 'num' };

  switch (key) {
    case '+':
      return { type: 'insert', text: '+', kind: 'op' };
    case '-':
      return { type: 'insert', text: '−', kind: 'op' };
    case '*':
      return { type: 'insert', text: '×', kind: 'op' };
    case '/':
      return { type: 'insert', text: '÷', kind: 'op' };
    case '^':
      return { type: 'insert', text: '^', kind: 'op' };
    case '!':
      return { type: 'insert', text: '!', kind: 'op' };
    case '(':
    case ')':
      return { type: 'insert', text: key, kind: 'fn' };
    case 'Enter':
    case '=':
      return { type: 'equals' };
    case 'Backspace':
      return { type: 'delete' };
    case 'Escape':
      return { type: 'clear' };
    default:
      return null;
  }
}

// Props for the calculator. `active` is true only while its tab is showing.
interface CalculatorProps {
  active: boolean;
}

// Render the screen and keypad. Listens for the keyboard only while the tab is visible.
export default function Calculator({ active }: CalculatorProps) {
  const [state, dispatch] = useReducer(reduce, START);

  // Keyboard input. Keys are ignored while the tab is hidden, so typing elsewhere is not captured.
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const action = actionForKey(event.key);
      if (!action) return;
      // Stop the browser from acting on the key too, such as clicking a focused button on Enter.
      event.preventDefault();
      dispatch(action);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);

  return (
    <section className="calc" aria-label="Scientific calculator">
      <div className="calc__screen">
        <div className="calc__expr">{state.expr || ' '}</div>
        <div className="calc__result" aria-live="polite">
          {state.error ?? state.result}
        </div>
      </div>

      <div className="calc__keys">
        {KEYPAD.map((keyDef, index) => {
          // The angle key shows the mode it switches to, so the current mode is always visible.
          const label = keyDef.action.type === 'toggleMode' ? state.mode.toUpperCase() : keyDef.label;
          const classes = ['calc-key', `calc-key--${keyDef.tone}`, keyDef.span ? `calc-key--${keyDef.span}` : '']
            .join(' ')
            .trim();
          return (
            <button key={index} type="button" className={classes} onClick={() => dispatch(keyDef.action)}>
              {label}
            </button>
          );
        })}
      </div>

      <p className="calc__hint">Keyboard: digits, + - * /, ^, brackets, Enter for =, Backspace for DEL, Escape for AC.</p>
    </section>
  );
}

// Props for the floating calculator shown on top of the whiteboard.
interface FloatingCalculatorProps {
  onClose: () => void;
}

// Keep a number between a lowest and highest value.
function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

// A calculator panel that sits on top of the board and moves when its title bar is dragged.
// It stays inside the board area, which is its parent element.
export function FloatingCalculator({ onClose }: FloatingCalculatorProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ x: 24, y: 24 });
  // Pointer state while the title bar is held: where the drag started and where the panel was.
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);

  // Start a drag on the title bar. Clicks on the close button are left alone.
  const onBarDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startY: event.clientY, originX: pos.x, originY: pos.y };
  };

  // Move the panel with the pointer, kept inside the board so it cannot be lost off screen.
  const onBarMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    const stage = panel?.parentElement;
    if (!drag || !panel || !stage) return;
    const maxX = Math.max(0, stage.clientWidth - panel.offsetWidth);
    const maxY = Math.max(0, stage.clientHeight - panel.offsetHeight);
    setPos({
      x: clamp(drag.originX + event.clientX - drag.startX, 0, maxX),
      y: clamp(drag.originY + event.clientY - drag.startY, 0, maxY),
    });
  };

  // End the drag and release the pointer.
  const onBarUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div ref={panelRef} className="calc-float" style={{ left: pos.x, top: pos.y }} role="dialog" aria-label="Calculator">
      <div className="calc-float__bar" onPointerDown={onBarDown} onPointerMove={onBarMove} onPointerUp={onBarUp} onPointerCancel={onBarUp}>
        <span>Calculator</span>
        <button type="button" className="calc-float__close" onClick={onClose} aria-label="Close calculator">
          ×
        </button>
      </div>
      <Calculator active />
    </div>
  );
}
