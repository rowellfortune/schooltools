// School tools that float over the board: a name picker, a group maker and a grade calculator.
// They share one class list, and each panel can be dragged by its title bar.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { isUsableRow, makeGroups, parseNames, pickName, weightedGrade, type GradeRow } from '../lib/schoolTools';
import { useClassList } from './useClassList';
import Icon from './Icon';

// Keep a number inside a range, so a panel cannot be dragged off the board.
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Props for a floating panel: its title, where it starts, and what closes it.
interface PanelProps {
  title: string;
  startX: number;
  startY: number;
  onClose: () => void;
  children: ReactNode;
}

// A panel that floats over the board. Drag it by the title bar. It stays inside the board.
export function FloatingPanel({ title, startX, startY, onClose, children }: PanelProps) {
  const [pos, setPos] = useState({ x: startX, y: startY });
  const panelRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ offX: number; offY: number } | null>(null);

  // Start dragging from the title bar. The pointer is captured so the drag keeps working off the bar.
  const begin = (e: ReactPointerEvent<HTMLDivElement>) => {
    const panel = panelRef.current;
    if (!panel) return;
    // A press on the close button must stay a plain click. Capturing the pointer here would send the click to the bar.
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { offX: e.clientX - pos.x, offY: e.clientY - pos.y };
  };

  // Move the panel with the pointer, clamped to the board that holds it.
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const panel = panelRef.current;
    const stage = panel?.parentElement;
    const d = drag.current;
    if (!panel || !stage || !d) return;
    setPos({
      x: clamp(e.clientX - d.offX, 0, stage.clientWidth - panel.offsetWidth),
      y: clamp(e.clientY - d.offY, 0, stage.clientHeight - panel.offsetHeight),
    });
  };

  // Stop dragging when the pointer is released.
  const end = () => {
    drag.current = null;
  };

  return (
    <div ref={panelRef} className="tool-panel" style={{ left: pos.x, top: pos.y }} role="dialog" aria-label={title}>
      <div className="tool-panel__bar" onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <span>{title}</span>
        <button type="button" className="tool-panel__close" onClick={onClose} aria-label={`Close ${title}`}>
          ×
        </button>
      </div>
      <div className="tool-panel__body">{children}</div>
    </div>
  );
}

// The class list box, shared by the name picker and the group maker.
function ClassListBox() {
  const [text, setText] = useClassList();
  return (
    <label className="tool-field">
      <span>Class list (one name per line)</span>
      <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} aria-label="Class list" />
    </label>
  );
}

// Name picker: draws one name from the class list. A short spin shows names before the pick lands.
export function NamePickerPanel({ onClose }: { onClose: () => void }) {
  const [text] = useClassList();
  const names = parseNames(text);
  const [shown, setShown] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);

  // While spinning, show a random name every 70 milliseconds, then stop on the real pick.
  useEffect(() => {
    if (!spinning) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks++;
      setShown(pickName(names) ?? null);
      if (ticks >= 12) {
        window.clearInterval(timer);
        setShown(pickName(names) ?? null);
        setSpinning(false);
      }
    }, 70);
    return () => window.clearInterval(timer);
    // The names list is read when the spin starts, so the effect runs once per spin.
  }, [spinning]);

  return (
    <FloatingPanel title="Name picker" startX={20} startY={40} onClose={onClose}>
      <ClassListBox />
      <button type="button" className="button button--primary tool-panel__action" onClick={() => setSpinning(true)} disabled={spinning || names.length === 0}>
        Pick a name
      </button>
      <div className="tool-result" aria-live="polite">
        {names.length === 0 ? 'Add names to the class list first.' : shown ?? 'Press the button to pick.'}
      </div>
    </FloatingPanel>
  );
}

// Group maker: splits the class list into random groups of a chosen size.
export function GroupMakerPanel({ onClose }: { onClose: () => void }) {
  const [text] = useClassList();
  const [size, setSize] = useState(3);
  const [groups, setGroups] = useState<string[][] | null>(null);
  const names = parseNames(text);
  const sizeOk = Number.isInteger(size) && size >= 1;

  return (
    <FloatingPanel title="Group maker" startX={340} startY={40} onClose={onClose}>
      <ClassListBox />
      <label className="tool-field tool-field--inline">
        <span>Group size</span>
        <input type="number" min={1} value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label="Group size" />
      </label>
      <button
        type="button"
        className="button button--primary tool-panel__action"
        onClick={() => setGroups(makeGroups(names, size))}
        disabled={!sizeOk || names.length === 0}
      >
        Make groups
      </button>
      {!sizeOk && <p className="tool-note">Group size must be a whole number of 1 or more.</p>}
      {groups && (
        <ol className="tool-groups">
          {groups.map((group, i) => (
            <li key={i}>
              <strong>Group {i + 1}</strong>
              <span>{group.join(', ')}</span>
            </li>
          ))}
        </ol>
      )}
    </FloatingPanel>
  );
}

// Grade calculator: a weighted average of scores. Each row is a test with a score, a maximum and a weight.
export function GradeCalculatorPanel({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<GradeRow[]>([{ score: 0, max: 10, weight: 1 }]);
  const grade = weightedGrade(rows);
  const incomplete = rows.some((row) => !isUsableRow(row));

  // Change one field of one row. Empty inputs become NaN, which marks the row as not usable.
  const update = (index: number, field: keyof GradeRow, value: string) => {
    const number = value === '' ? NaN : Number(value);
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: number } : row)));
  };

  return (
    <FloatingPanel title="Grade calculator" startX={660} startY={40} onClose={onClose}>
      <div className="grade-rows">
        <div className="grade-row grade-row--head">
          <span>Score</span>
          <span>Out of</span>
          <span>Weight</span>
          <span />
        </div>
        {rows.map((row, i) => (
          <div className="grade-row" key={i}>
            <input type="number" value={Number.isFinite(row.score) ? row.score : ''} onChange={(e) => update(i, 'score', e.target.value)} aria-label={`Score ${i + 1}`} />
            <input type="number" min={0} value={Number.isFinite(row.max) ? row.max : ''} onChange={(e) => update(i, 'max', e.target.value)} aria-label={`Out of ${i + 1}`} />
            <input type="number" min={0} value={Number.isFinite(row.weight) ? row.weight : ''} onChange={(e) => update(i, 'weight', e.target.value)} aria-label={`Weight ${i + 1}`} />
            <button type="button" className="tool-panel__close" onClick={() => setRows((current) => current.filter((_, j) => j !== i))} aria-label={`Remove row ${i + 1}`} disabled={rows.length === 1}>
              ×
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="button tool-panel__action" onClick={() => setRows((current) => [...current, { score: 0, max: 10, weight: 1 }])}>
        <Icon name="plus" /> Add a test
      </button>
      <div className="tool-result" aria-live="polite">
        {grade === null ? 'Enter a score, an out-of and a weight.' : `${grade.toFixed(1)}%`}
      </div>
      {incomplete && <p className="tool-note">Rows with an empty or zero out-of are left out until they are filled in.</p>}
    </FloatingPanel>
  );
}
