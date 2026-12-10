// Whiteboard: a drawing canvas with pen, shapes, text, pages, undo and PNG export.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  ERASER_RADIUS,
  INK_DARK,
  INK_LIGHT,
  PAPERS,
  PAPER_STYLES,
  addItem,
  addPage,
  clearCurrentPage,
  commit,
  commitStep,
  createDoc,
  createHistory,
  eraseAt,
  extendItem,
  goToPage,
  inkForPaper,
  isEmptyItem,
  parseDoc,
  redo,
  setPaper,
  addItems,
  deletePage,
  startItem,
  undo,
  type Doc,
  type History,
  type Item,
  type Paper,
  type Point,
  type Style,
  type Tool,
} from '../lib/whiteboard';
import { createId } from '../lib/ids';
import { TOOL_TEMPLATES, buildTemplate, type ToolTemplate } from '../lib/tools';
import { paintPage } from './whiteboardPaint';

// Local storage key. Bump the version suffix if the saved format ever changes.
const STORAGE_KEY = 'schooltools.whiteboard.v1';

// Toolbar tools in display order.
const TOOLS: { key: Tool; label: string }[] = [
  { key: 'pen', label: 'Pen' },
  { key: 'highlighter', label: 'Highlighter' },
  { key: 'eraser', label: 'Eraser' },
  { key: 'line', label: 'Line' },
  { key: 'arrow', label: 'Arrow' },
  { key: 'rect', label: 'Rectangle' },
  { key: 'ellipse', label: 'Ellipse' },
  { key: 'text', label: 'Text' },
];

// Colour swatches. Dark ink first so the default pen is readable on light paper.
// Light ink sits second so it is easy to find for dark boards.
const COLORS = [INK_DARK, INK_LIGHT, '#b3261e', '#1565c0', '#2e7d32', '#f9a825'];

// Short visible text for the toolbar. The full name stays available as the accessible label.
const SHORT_TOOL_LABELS: Record<Tool, string> = {
  pen: 'Pen',
  highlighter: 'Marker',
  eraser: 'Erase',
  line: 'Line',
  arrow: 'Arrow',
  rect: 'Box',
  ellipse: 'Oval',
  text: 'Text',
};

// State kept while the pointer is down: what is being drawn and the document before the gesture.
interface DragState {
  base: Doc;
  erasing: boolean;
  item: Item | null;
}

// Read the saved board from local storage. Returns a fresh board if none is usable.
function loadSavedDoc(): Doc {
  try {
    return parseDoc(localStorage.getItem(STORAGE_KEY)) ?? createDoc();
  } catch {
    // Storage can be blocked (private mode or disabled cookies). Start blank instead of crashing.
    return createDoc();
  }
}

// Save the board to local storage. A full or blocked store must not break drawing.
function saveDoc(doc: Doc): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
  } catch (error) {
    console.warn('whiteboard: could not save board', error);
  }
}

// Convert a pointer event into board units, so drawing lines up however the canvas is scaled.
function toBoardPoint(event: ReactPointerEvent<HTMLCanvasElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * BOARD_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * BOARD_HEIGHT,
  };
}

// Render the toolbar, the canvas and the page controls. Owns all whiteboard state.
export default function Whiteboard({ onOpenNamePicker }: { onOpenNamePicker?: () => void }) {
  // Undo history around the document on screen. Loaded once from storage.
  const [history, setHistory] = useState<History>(() => createHistory(loadSavedDoc()));
  const [tool, setTool] = useState<Tool>('pen');
  const [style, setStyle] = useState<Style>({ color: COLORS[0], width: 4 });
  // The item currently being drawn, shown live before the pointer is released.
  const [draft, setDraft] = useState<Item | null>(null);

  // Overflow menu, toolbar visibility, touch behaviour, About panel and full-screen state.
  const [menuOpen, setMenuOpen] = useState(false);
  const [toolbarHidden, setToolbarHidden] = useState(false);
  const [fingerDraws, setFingerDraws] = useState(true);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const doc = history.present;
  const page = doc.pages[doc.current];

  // Keep the Full screen menu label in step with the browser, including when Esc leaves full screen.
  useEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement !== null && document.fullscreenElement === sectionRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  // Save after every change, so a refresh keeps the board.
  useEffect(() => {
    saveDoc(doc);
  }, [doc]);

  // Repaint whenever the page or the in-progress draft changes.
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) paintPage(ctx, page, draft);
  }, [page, draft]);

  // Ctrl or Cmd with Z undoes, with Shift+Z or Y redoes. Ignored while typing in a field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (!(event.ctrlKey || event.metaKey)) return;

      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        setHistory(undo);
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        setHistory(redo);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Apply a finished edit to the latest document and record it for undo.
  const edit = (change: (d: Doc) => Doc) => setHistory((h) => commit(h, change(h.present)));

  // Change the paper of the current page and swap the default ink so drawing stays visible.
  const changePaper = (paper: Paper) => {
    edit((d) => setPaper(d, paper));
    setStyle((s) => ({ ...s, color: inkForPaper(s.color, paper) }));
  };

  // Switch pages without recording history, so Undo only reverts drawing, not page views.
  const moveToPage = (delta: number) => {
    setHistory((h) => ({ ...h, present: goToPage(h.present, delta) }));
  };

  // Erase under the pointer without recording history. The whole drag is recorded on release.
  const eraseLive = (p: Point) => {
    setHistory((h) => ({ ...h, present: eraseAt(h.present, p, ERASER_RADIUS) }));
  };

  // Start a stroke, shape, erase or text action.
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    // With Finger draws off, touch input is left alone so the page can scroll.
    if (event.pointerType === 'touch' && !fingerDraws) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const p = toBoardPoint(event);

    // Text is a one-off click: ask for the words, then place them where the user clicked.
    if (tool === 'text') {
      const words = window.prompt('Text to place on the board:');
      if (words && words.trim() !== '') {
        edit((d) =>
          addItem(d, {
            kind: 'text',
            id: createId(),
            at: p,
            text: words.trim(),
            color: style.color,
            size: Math.max(16, style.width * 5),
          }),
        );
      }
      return;
    }

    // The eraser keeps a snapshot so the whole erase drag can be undone as one step.
    if (tool === 'eraser') {
      dragRef.current = { base: doc, erasing: true, item: null };
      eraseLive(p);
      return;
    }

    dragRef.current = { base: doc, erasing: false, item: startItem(tool, p, style) };
    setDraft(dragRef.current.item);
  };

  // Extend the stroke or shape, or erase, while the pointer is down.
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const p = toBoardPoint(event);

    if (drag.erasing) {
      eraseLive(p);
      return;
    }
    if (drag.item) {
      drag.item = extendItem(drag.item, p);
      setDraft(drag.item);
    }
  };

  // Finish the gesture: commit the item, or record the erase drag as one undo step.
  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (drag.erasing) {
      setHistory((h) => commitStep(h, drag.base));
      return;
    }
    if (drag.item && !isEmptyItem(drag.item)) {
      const finished = drag.item;
      edit((d) => addItem(d, finished));
    }
    setDraft(null);
  };

  // Save the current page as a PNG file the student can keep or share.
  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `whiteboard-page-${doc.current + 1}.png`;
    link.click();
  };

  // Clear the page after a confirmation, since this cannot be undone from storage.
  const clearPage = () => {
    if (window.confirm('Clear everything on this page?')) edit(clearCurrentPage);
  };

  // Enter or leave full screen for the whole whiteboard card.
  const toggleFullscreen = () => {
    const el = sectionRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => undefined);
    }
    setMenuOpen(false);
  };

  // Download the whole board, every page, as a JSON file the student can keep.
  const exportBoard = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'whiteboard-board.json';
    link.click();
    URL.revokeObjectURL(url);
    setMenuOpen(false);
  };

  // Delete the page on screen after a confirmation.
  const deleteCurrentPage = () => {
    if (window.confirm('Delete this page?')) edit(deletePage);
    setMenuOpen(false);
  };

  return (
    <section ref={sectionRef} className="tool" aria-labelledby="board-title">
      <h2 id="board-title">Whiteboard</h2>
      <p className="hint">
        Draw with the pen, add shapes or text, and use pages for each part of a problem. Your
        board stays on this device. Press Ctrl+Z to undo.
      </p>

      {toolbarHidden && (
        <button type="button" className="button wb-show-toolbar" onClick={() => setToolbarHidden(false)}>
          Show toolbar
        </button>
      )}

      {!toolbarHidden && (
      <div className="wb-bar" role="toolbar" aria-label="Whiteboard tools">
        <div className="wb-group">
          <button type="button" className="button" onClick={() => setHistory(undo)} disabled={history.past.length === 0} title="Undo (Ctrl+Z)">
            Undo
          </button>
          <button type="button" className="button" onClick={() => setHistory(redo)} disabled={history.future.length === 0} title="Redo (Ctrl+Shift+Z)">
            Redo
          </button>
        </div>

        <span className="wb-sep" aria-hidden="true" />

        <div className="wb-group" role="group" aria-label="Drawing tools">
          {TOOLS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={t.key === tool ? 'button button--primary' : 'button'}
              aria-pressed={t.key === tool}
              aria-label={t.label}
              title={t.label}
              onClick={() => setTool(t.key)}
            >
              {SHORT_TOOL_LABELS[t.key]}
            </button>
          ))}
        </div>

        <span className="wb-sep" aria-hidden="true" />

        <div className="wb-group" role="group" aria-label="Colour and size">
          {COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={color === style.color ? 'swatch swatch--active' : 'swatch'}
              style={{ background: color }}
              aria-label={`Colour ${color}`}
              aria-pressed={color === style.color}
              onClick={() => setStyle((s) => ({ ...s, color }))}
            />
          ))}
          <label className="wb-size">
            <span className="visually-hidden">Line size</span>
            <input
              type="range"
              min={1}
              max={20}
              value={style.width}
              title={`Size ${style.width}`}
              onChange={(e) => setStyle((s) => ({ ...s, width: Number(e.target.value) }))}
            />
          </label>
        </div>

        <span className="wb-sep" aria-hidden="true" />

        <div className="wb-group" role="group" aria-label="Pages">
          <button type="button" className="button" onClick={() => moveToPage(-1)} disabled={doc.current === 0} aria-label="Previous page">
            ‹
          </button>
          <span className="page-count">
            {doc.current + 1} / {doc.pages.length}
          </span>
          <button type="button" className="button" onClick={() => moveToPage(1)} disabled={doc.current === doc.pages.length - 1} aria-label="Next page">
            ›
          </button>
          <button type="button" className="button" onClick={() => edit(addPage)}>
            Add page
          </button>
        </div>

        <span className="wb-sep" aria-hidden="true" />

        <div className="wb-group">
          <select value={page.paper} aria-label="Paper" title="Paper style" onChange={(e) => changePaper(e.target.value as Paper)}>
            {PAPERS.map((paper) => (
              <option key={paper} value={paper}>
                {PAPER_STYLES[paper].label}
              </option>
            ))}
          </select>
          <select
            value=""
            aria-label="Insert a tool"
            onChange={(e) => {
              const kind = e.target.value as ToolTemplate;
              if (kind) edit((d) => addItems(d, buildTemplate(kind, style)));
            }}
          >
            <option value="">Insert a tool…</option>
            {TOOL_TEMPLATES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
          <button type="button" className="button button--ghost" onClick={clearPage}>
            Clear page
          </button>
          <button type="button" className="button" onClick={exportPng}>
            Save as PNG
          </button>
        </div>

        <span className="wb-sep" aria-hidden="true" />

        <div className="wb-group wb-menu">
          <button type="button" className="button" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
            More ▾
          </button>
          {menuOpen && (
            <div className="wb-menu__panel" role="menu" aria-label="More options">
              {onOpenNamePicker && (
                <button type="button" role="menuitem" className="wb-menu__item" onClick={() => { setMenuOpen(false); onOpenNamePicker(); }}>
                  Who’s next? Name picker
                </button>
              )}
              <button type="button" role="menuitem" className="wb-menu__item" onClick={exportBoard}>
                Export board (file)
              </button>
              <button type="button" role="menuitem" className="wb-menu__item" onClick={() => { setToolbarHidden(true); setMenuOpen(false); }}>
                Hide toolbar
              </button>
              <button type="button" role="menuitem" className="wb-menu__item" onClick={() => { clearPage(); setMenuOpen(false); }}>
                Clear current page
              </button>
              <button type="button" role="menuitem" className="wb-menu__item" onClick={deleteCurrentPage}>
                Delete current page
              </button>
              <button type="button" role="menuitemcheckbox" aria-checked={fingerDraws} className="wb-menu__item" onClick={() => setFingerDraws((on) => !on)}>
                Finger draws {fingerDraws ? '(on)' : '(off: finger scrolls)'}
              </button>
              <button type="button" role="menuitem" className="wb-menu__item" onClick={toggleFullscreen}>
                {isFullscreen ? 'Exit full screen' : 'Full screen'}
              </button>
              <button type="button" role="menuitem" className="wb-menu__item" onClick={() => { setAboutOpen(true); setMenuOpen(false); }}>
                About the whiteboard
              </button>
            </div>
          )}
        </div>
      </div>
      )}

      <canvas
        ref={canvasRef}
        className="wb-canvas"
        width={BOARD_WIDTH}
        height={BOARD_HEIGHT}
        aria-label="Whiteboard drawing area"
        role="img"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: fingerDraws ? 'none' : 'pan-y' }}
      />

      {aboutOpen && (
        <div className="wb-about" role="dialog" aria-label="About the whiteboard">
          <p>
            Pen, marker, shapes and text draw on the board. Ctrl+Z undoes and Ctrl+Shift+Z redoes.
            Boards are saved in this browser only. Export a board to keep a copy.
          </p>
          <button type="button" className="button" onClick={() => setAboutOpen(false)}>Close</button>
        </div>
      )}
    </section>
  );
}
