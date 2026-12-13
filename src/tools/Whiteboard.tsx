// Whiteboard: a drawing canvas with pen, shapes, text, pages, undo and PNG export.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  pageSize,
  insertPage,
  type Orientation,
  ERASER_RADIUS,
  INK_DARK,
  INK_LIGHT,
  PAPERS,
  PAPER_STYLES,
  addItem,
  clearCurrentPage,
  commit,
  commitStep,
  createHistory,
  eraseAt,
  extendItem,
  goToPage,
  inkForPaper,
  isEmptyItem,
  redo,
  setPaper,
  addItems,
  addPlacedTool,
  updatePlacedTool,
  removePlacedTool,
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
  findItemAt,
  itemKey,
  moveItems,
} from '../lib/whiteboard';
import { createId } from '../lib/ids';
import { activeBoard, addBoard, deleteBoard, loadLibrary, renameBoard, saveLibrary, selectBoard, setActiveDoc, type BoardLibrary } from '../lib/boards';
import Icon, { type IconName } from './Icon';
import { TOOL_TEMPLATES, buildTemplate, type ToolTemplate } from '../lib/tools';
import { paintPage } from './whiteboardPaint';
import { FloatingCalculator } from './Calculator';
import FloatingCompass from './Compass';
import { NamePickerPanel, GroupMakerPanel, GradeCalculatorPanel } from './SchoolTools';
import { ExamMonitorPanel } from './ExamMonitor';
import { PlacedLayer } from './PlacedTools';
import { StaticPage } from './StaticPage';

// School tool panels, listed in their own top-bar dropdown. Each has an icon for its row.
const SCHOOL_PANELS: { id: 'namePicker' | 'groupMaker' | 'gradeCalculator'; label: string; icon: IconName }[] = [
  { id: 'namePicker', label: 'Name picker', icon: 'dice' },
  { id: 'groupMaker', label: 'Group maker', icon: 'groups' },
  { id: 'gradeCalculator', label: 'Grade calculator', icon: 'percent' },
];

// Panels the Insert menu can open. Each has an icon for its row.
const INSERT_PANELS: { id: string; label: string; icon: IconName }[] = [
  { id: 'calculator', label: 'Calculator', icon: 'calc' },
  { id: 'movableCompass', label: 'Compass (movable, draw arcs)', icon: 'compass' },
  { id: 'timer', label: 'Timer', icon: 'timer' },
  { id: 'examMonitor', label: 'Exam monitor', icon: 'timer' },
];

// Icon for each drawing template in the Insert menu.
const TEMPLATE_ICONS: Record<ToolTemplate, IconName> = {
  ruler: 'ruler',
  protractor: 'protractor',
  numberLine: 'numberLine',
  compass: 'compass',
  graphSheet: 'graph',
};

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
  { key: 'select', label: 'Move' },
];

// Colour swatches. Dark ink first so the default pen is readable on light paper.
// Light ink sits second so it is easy to find for dark boards.
const COLORS = [INK_DARK, INK_LIGHT, '#b3261e', '#1565c0', '#2e7d32', '#f9a825'];

// Icon for each drawing tool. The full tool name stays as the accessible label.
const TOOL_ICONS: Record<Tool, IconName> = {
  pen: 'pen',
  highlighter: 'marker',
  eraser: 'eraser',
  line: 'line',
  arrow: 'arrow',
  rect: 'rect',
  ellipse: 'ellipse',
  text: 'text',
  select: 'move',
};

// State kept while the pointer is down: what is being drawn and the document before the gesture.
interface DragState {
  base: Doc;
  erasing: boolean;
  item: Item | null;
  // Set while moving: the key of the items being dragged, the last pointer position, and whether it moved.
  move: { key: string; last: Point; moved: boolean } | null;
}

// How close the pointer must be to an item, in board units, for the Move tool to grab it.
const MOVE_RADIUS = 10;

// Convert a pointer event into board units, so drawing lines up however the canvas is scaled.
function toBoardPoint(event: ReactPointerEvent<HTMLCanvasElement>): Point {
  // The canvas size is the page size, so the canvas attributes give the board units for this page.
  const canvas = event.currentTarget;
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

// Render the toolbar, the canvas and the page controls. Owns all whiteboard state.
// Props: an optional school panel to open when the board first appears, picked from the home screen.
export type LaunchPanel = 'namePicker' | 'groupMaker' | 'gradeCalculator' | 'examMonitor';

export default function Whiteboard({ launchPanel = null }: { launchPanel?: LaunchPanel | null }) {
  // Undo history around the document on screen. Loaded once from storage.
  // All boards, and which one is on screen. History is tracked for the active board only.
  const [library, setLibrary] = useState<BoardLibrary>(() => loadLibrary());
  const [history, setHistory] = useState<History>(() => createHistory(activeBoard(library).doc));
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
  // Whether the calculator panel is shown on top of the board.
  const [calcOpen, setCalcOpen] = useState(false);
  // School tool panels: name picker, group maker and grade calculator.
  // Panels start closed unless the home screen launched one of them.
  const [schoolPanels, setSchoolPanels] = useState({
    picker: launchPanel === 'namePicker',
    groups: launchPanel === 'groupMaker',
    grade: launchPanel === 'gradeCalculator',
    exam: launchPanel === 'examMonitor',
  });
  // Whether the compass panel is shown on top of the board.
  const [compassOpen, setCompassOpen] = useState(false);
  // Add-page menu: open state, and the orientation that new pages get.
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const [newOrientation, setNewOrientation] = useState<Orientation>('landscape');
  const pageMenuRef = useRef<HTMLDivElement | null>(null);
  // Insert menu state and its outside-click reference.
  const [insertOpen, setInsertOpen] = useState(false);
  const insertRef = useRef<HTMLDivElement | null>(null);
  // School dropdown state: open flag and its wrapper, for outside-click close.
  const [schoolOpen, setSchoolOpen] = useState(false);
  const schoolRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Doc state when a placed-tool drag began, so the whole drag becomes one undo step.
  const placedBase = useRef<Doc | null>(null);
  // The placed tool the user last touched. It shows the dashed frame and the delete badge.
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const doc = history.present;
  const page = doc.pages[doc.current];
  // Size of the page on screen, and whether it is tall. Tall pages get a shorter canvas so they fit.
  const size = pageSize(page);
  const isPortrait = size.height > size.width;

  // Keep the Full screen menu label in step with the browser, including when Esc leaves full screen.
  useEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement !== null && document.fullscreenElement === sectionRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  // Copy the page edits into the active board, then save the whole library after every change.
  useEffect(() => {
    setLibrary((current) => setActiveDoc(current, doc));
  }, [doc]);
  useEffect(() => {
    saveLibrary(library);
  }, [library]);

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

  // Make the page at this index the active, editable page. Its selection clears with it.
  const openPage = (index: number) => {
    setSelectedTool(null);
    setHistory((h) => ({ ...h, present: { ...h.present, current: index } }));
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

    // Move grabs the topmost item under the pointer. Its whole template group moves with it.
    if (tool === 'select') {
      const hit = findItemAt(page.items, p, MOVE_RADIUS);
      if (!hit) return;
      dragRef.current = { base: doc, erasing: false, item: null, move: { key: itemKey(hit), last: p, moved: false } };
      return;
    }

    // The eraser keeps a snapshot so the whole erase drag can be undone as one step.
    if (tool === 'eraser') {
      dragRef.current = { base: doc, erasing: true, item: null, move: null };
      eraseLive(p);
      return;
    }

    dragRef.current = { base: doc, erasing: false, item: startItem(tool, p, style), move: null };
    setDraft(dragRef.current.item);
  };

  // Extend the stroke or shape, or erase, while the pointer is down.
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const p = toBoardPoint(event);

    // Move the grabbed items by the distance since the last event. Live, so the student sees the drag.
    if (drag.move) {
      const dx = p.x - drag.move.last.x;
      const dy = p.y - drag.move.last.y;
      if (dx === 0 && dy === 0) return;
      const key = drag.move.key;
      drag.move = { key, last: p, moved: true };
      setHistory((h) => ({ ...h, present: moveItems(h.present, key, dx, dy) }));
      return;
    }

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

    // A move is one undo step. A click without movement records nothing.
    if (drag.move) {
      if (drag.move.moved) setHistory((h) => commitStep(h, drag.base));
      return;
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

  // Load another board, or a new one, into the editor. Undo history starts fresh for that board.
  const showBoard = (next: BoardLibrary) => {
    setLibrary(next);
    setHistory(createHistory(activeBoard(next).doc));
    setDraft(null);
  };
  const switchBoard = (id: string) => showBoard(selectBoard(library, id));
  // Insert menu: opens the panels and drawings below. Each entry has an icon.
  const insertChoice = (choice: string) => {
    setInsertOpen(false);
    if (choice === 'calculator') setCalcOpen(true);
    else if (choice === 'movableCompass') setCompassOpen(true);
    else if (choice === 'timer') window.dispatchEvent(new Event('schooltools:open-timer'));
    else if (choice === 'placedRuler') edit((d) => addPlacedTool(d, 'ruler'));
    else if (choice === 'examMonitor') setSchoolPanels((p) => ({ ...p, exam: true }));
    else if (choice === 'placedProtractor') edit((d) => addPlacedTool(d, 'protractor'));
    else edit((d) => addItems(d, buildTemplate(choice as ToolTemplate, style)));
  };

  // Open one school tool panel from the School dropdown and close that menu.
  const schoolChoice = (id: 'namePicker' | 'groupMaker' | 'gradeCalculator') => {
    setSchoolOpen(false);
    if (id === 'namePicker') setSchoolPanels((p) => ({ ...p, picker: true }));
    else if (id === 'groupMaker') setSchoolPanels((p) => ({ ...p, groups: true }));
    else setSchoolPanels((p) => ({ ...p, grade: true }));
  };

  // Close the School menu on a click outside it, or on Escape.
  useEffect(() => {
    if (!schoolOpen) return;
    const onDown = (event: PointerEvent) => {
      if (!schoolRef.current?.contains(event.target as Node)) setSchoolOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSchoolOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [schoolOpen]);

  // Close the Insert menu on a click outside it, or on Escape.
  useEffect(() => {
    if (!insertOpen) return;
    const onDown = (event: PointerEvent) => {
      if (!insertRef.current?.contains(event.target as Node)) setInsertOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setInsertOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [insertOpen]);

  // Add a page with the chosen paper, in the orientation picked in the menu. The ink follows dark or light papers.
  const addPageAt = (where: 'end' | 'below', paper: Paper) => {
    edit((d) => insertPage(d, where, paper, newOrientation));
    setStyle((s) => ({ ...s, color: inkForPaper(s.color, paper) }));
    setPageMenuOpen(false);
  };

  // Focus the board picker, which lists every board.
  const myBoardsAction = () => {
    setPageMenuOpen(false);
    document.querySelector<HTMLSelectElement>('select[aria-label="Board"]')?.focus();
  };

  // While the add-page menu is open, a click outside it or Escape closes it.
  useEffect(() => {
    if (!pageMenuOpen) return;
    const onDown = (event: PointerEvent) => {
      if (!pageMenuRef.current?.contains(event.target as Node)) setPageMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPageMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pageMenuOpen]);

  // The N key adds a page at the end, as the menu shows. Ignored while typing in a field.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.toLowerCase() !== 'n') return;
      event.preventDefault();
      addPageAt('end', page.paper);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page.paper, newOrientation]);

  const newBoardAction = () => {
    showBoard(addBoard(library));
    setMenuOpen(false);
  };
  // Rename the board on screen. Cancelling the prompt leaves the name alone.
  const renameBoardAction = () => {
    const name = window.prompt('Board name:', activeBoard(library).name);
    if (name !== null) setLibrary((current) => renameBoard(current, current.activeId, name));
    setMenuOpen(false);
  };
  // Delete the board on screen after a confirmation. The last board is cleared instead.
  const deleteBoardAction = () => {
    if (window.confirm(`Delete "${activeBoard(library).name}"?`)) showBoard(deleteBoard(library, library.activeId));
    setMenuOpen(false);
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
      {toolbarHidden && (
        <button type="button" className="button wb-show-toolbar" onClick={() => setToolbarHidden(false)}>
          Show toolbar
        </button>
      )}

      {!toolbarHidden && (
      <div className="wb-bar" role="toolbar" aria-label="Whiteboard tools">
        <div className="wb-group">
          <button type="button" className="button" onClick={() => setHistory(undo)} disabled={history.past.length === 0} title="Undo (Ctrl+Z)" aria-label="Undo">
            <Icon name="undo" />
          </button>
          <button type="button" className="button" onClick={() => setHistory(redo)} disabled={history.future.length === 0} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
            <Icon name="redo" />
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
              <Icon name={TOOL_ICONS[t.key]} />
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

        <div className="wb-group">
          <select value={library.activeId} aria-label="Board" title="Board" onChange={(e) => switchBoard(e.target.value)}>
            {library.boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <button type="button" className="button" aria-label="New board" title="New board" onClick={newBoardAction}>
            <Icon name="plus" />
          </button>
        </div>

        <span className="wb-sep" aria-hidden="true" />

        <div className="wb-group" role="group" aria-label="Pages">
          <button type="button" className="button" onClick={() => moveToPage(-1)} disabled={doc.current === 0} aria-label="Previous page" title="Previous page">
            <Icon name="chevronLeft" />
          </button>
          <span className="page-count">
            {doc.current + 1} / {doc.pages.length}
          </span>
          <button type="button" className="button" onClick={() => moveToPage(1)} disabled={doc.current === doc.pages.length - 1} aria-label="Next page" title="Next page">
            <Icon name="chevronRight" />
          </button>
          <div className="pg-menu-wrap" ref={pageMenuRef}>
            <button type="button" className="button" onClick={() => setPageMenuOpen((open) => !open)} aria-haspopup="menu" aria-expanded={pageMenuOpen} aria-label="Add page" title="Add page">
              <Icon name="plus" />
            </button>
            {pageMenuOpen && (
              <div className="pg-menu" role="menu" aria-label="Add a page">
                <button type="button" role="menuitem" className="pg-menu__item" onClick={() => addPageAt('end', page.paper)}>
                  <Icon name="plus" />
                  <span>New page at the end</span>
                  <span className="pg-menu__badge">N</span>
                </button>
                <button type="button" role="menuitem" className="pg-menu__item" onClick={() => addPageAt('below', page.paper)}>
                  <Icon name="download" />
                  <span>Insert page below this one</span>
                </button>

                <div className="pg-menu__sep" />
                <div className="pg-menu__heading">Orientation for new pages</div>
                <div className="pg-menu__orient">
                  <button type="button" className="pg-menu__card" aria-pressed={newOrientation === 'landscape'} onClick={() => setNewOrientation('landscape')}>
                    <span className="pg-menu__shape pg-menu__shape--landscape" aria-hidden="true" />
                    Landscape
                  </button>
                  <button type="button" className="pg-menu__card" aria-pressed={newOrientation === 'portrait'} onClick={() => setNewOrientation('portrait')}>
                    <span className="pg-menu__shape pg-menu__shape--portrait" aria-hidden="true" />
                    Portrait
                  </button>
                </div>

                <div className="pg-menu__heading">White paper</div>
                {(['blank', 'grid', 'lined'] as Paper[]).map((paper) => (
                  <button key={paper} type="button" role="menuitem" className="pg-menu__item" onClick={() => addPageAt('end', paper)}>
                    <span className={`pg-menu__swatch pg-menu__swatch--${paper}`} aria-hidden="true" />
                    <span>{PAPER_STYLES[paper].label}</span>
                  </button>
                ))}

                <div className="pg-menu__heading">Chalkboard</div>
                {(['chalk', 'chalkGrid', 'chalkLined'] as Paper[]).map((paper) => (
                  <button key={paper} type="button" role="menuitem" className="pg-menu__item" onClick={() => addPageAt('end', paper)}>
                    <span className={`pg-menu__swatch pg-menu__swatch--${paper}`} aria-hidden="true" />
                    <span>{PAPER_STYLES[paper].label}</span>
                  </button>
                ))}

                <div className="pg-menu__sep" />
                <button type="button" role="menuitem" className="pg-menu__item" onClick={myBoardsAction}>
                  <Icon name="boards" />
                  <span>My boards…</span>
                </button>
                <button type="button" role="menuitem" className="pg-menu__item" onClick={() => { setPageMenuOpen(false); newBoardAction(); }}>
                  <Icon name="plus" />
                  <span>New board — endless or pages…</span>
                </button>
              </div>
            )}
          </div>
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
          <div className="pg-menu-wrap" ref={schoolRef}>
            <button type="button" className="button insert-trigger" onClick={() => setSchoolOpen((open) => !open)} aria-haspopup="menu" aria-expanded={schoolOpen} aria-label="School tools" title="School tools">
              <Icon name="groups" />
              <span>School</span>
            </button>
            {schoolOpen && (
              <div className="pg-menu pg-menu--left" role="menu" aria-label="School tools">
                {SCHOOL_PANELS.map((item) => (
                  <button key={item.id} type="button" role="menuitem" className="pg-menu__item" onClick={() => schoolChoice(item.id)}>
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="pg-menu-wrap" ref={insertRef}>
            <button type="button" className="button insert-trigger" onClick={() => setInsertOpen((open) => !open)} aria-haspopup="menu" aria-expanded={insertOpen} aria-label="Tools" title="Tools">
              <Icon name="tools" />
              <span>Tools</span>
            </button>
            {insertOpen && (
              <div className="pg-menu pg-menu--left" role="menu" aria-label="Tools">
                <div className="pg-menu__heading">Panels</div>
                {INSERT_PANELS.map((item) => (
                  <button key={item.id} type="button" role="menuitem" className="pg-menu__item" onClick={() => insertChoice(item.id)}>
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                  </button>
                ))}
                <div className="pg-menu__sep" />
                <div className="pg-menu__heading">Drawings</div>
                <button type="button" role="menuitem" className="pg-menu__item" onClick={() => insertChoice('placedRuler')}>
                  <Icon name="ruler" />
                  <span>Ruler (movable, turns)</span>
                </button>
                <button type="button" role="menuitem" className="pg-menu__item" onClick={() => insertChoice('placedProtractor')}>
                  <Icon name="protractor" />
                  <span>Protractor (movable, turns)</span>
                </button>
                {TOOL_TEMPLATES.filter((t) => t.key !== 'ruler' && t.key !== 'protractor' && t.key !== 'compass').map((t) => (
                  <button key={t.key} type="button" role="menuitem" className="pg-menu__item" onClick={() => insertChoice(t.key)}>
                    <Icon name={TEMPLATE_ICONS[t.key]} />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="button" className="button button--ghost" onClick={clearPage} aria-label="Clear page" title="Clear page">
            <Icon name="trash" />
          </button>
          <button type="button" className="button" onClick={exportPng} aria-label="Save as PNG" title="Save as PNG">
            <Icon name="download" />
          </button>
        </div>

        <span className="wb-sep" aria-hidden="true" />

        <div className="wb-group wb-menu">
          <button type="button" className="button" aria-haspopup="menu" aria-expanded={menuOpen} aria-label="More options" title="More options" onClick={() => setMenuOpen((open) => !open)}>
            <Icon name="more" />
          </button>
          {menuOpen && (
            <div className="wb-menu__panel" role="menu" aria-label="More options">
              <button type="button" role="menuitem" className="wb-menu__item" onClick={newBoardAction}>
                New board
              </button>
              <button type="button" role="menuitem" className="wb-menu__item" onClick={renameBoardAction}>
                Rename board
              </button>
              <button type="button" role="menuitem" className="wb-menu__item" onClick={deleteBoardAction}>
                Delete board
              </button>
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

      {/* The stage holds the board and the floating calculator, so the calculator can move over the board. */}
      <div className="wb-stage">
      {calcOpen && <FloatingCalculator onClose={() => setCalcOpen(false)} />}
      {schoolPanels.picker && <NamePickerPanel onClose={() => setSchoolPanels((p) => ({ ...p, picker: false }))} />}
      {schoolPanels.groups && <GroupMakerPanel onClose={() => setSchoolPanels((p) => ({ ...p, groups: false }))} />}
      {schoolPanels.grade && <GradeCalculatorPanel onClose={() => setSchoolPanels((p) => ({ ...p, grade: false }))} />}
      {schoolPanels.exam && <ExamMonitorPanel onClose={() => setSchoolPanels((p) => ({ ...p, exam: false }))} />}
      {compassOpen && (
        <FloatingCompass
          canvasRef={canvasRef}
          boardWidth={size.width}
          boardHeight={size.height}
          onClose={() => setCompassOpen(false)}
          onDrawArc={(cx, cy, radius, angles) => {
            // The swept angles become points on the circle, then one stroke with the current ink and width.
            const points = angles.map((a) => ({ x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) }));
            edit((d) => addItem(d, { kind: 'stroke', id: createId(), style, highlighter: false, points }));
          }}
        />
      )}
      {/* Every page sits in one column. The active page is editable; the others are read-only pictures. */}
      <div className="page-column">
      {doc.pages.slice(0, doc.current).map((p, i) => (
        <StaticPage key={p.id} page={p} number={i + 1} onActivate={() => openPage(i)} />
      ))}
      {/* The book page frame adds the binding shadow, stacked page edges and page number around the canvas. */}
      <div className="book-page" data-paper={PAPER_STYLES[page.paper].dark ? 'dark' : 'light'}>
        <canvas
          ref={canvasRef}
          className="wb-canvas"
          width={size.width}
          height={size.height}
          aria-label="Whiteboard drawing area"
          role="img"
          onPointerDown={(e) => { setSelectedTool(null); onPointerDown(e); }}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{
            touchAction: fingerDraws ? 'none' : 'pan-y',
            cursor: tool === 'select' ? 'move' : undefined,
            aspectRatio: `${size.width} / ${size.height}`,
            ...(isPortrait ? { height: '75vh', width: 'auto', maxWidth: '100%' } : {}),
          }}
        />
        <PlacedLayer
          tools={page.tools ?? []}
          selectedId={selectedTool}
          onSelect={setSelectedTool}
          onDelete={(id) => { setSelectedTool(null); edit((d) => removePlacedTool(d, id)); }}
          boardWidth={size.width}
          boardHeight={size.height}
          onBegin={() => { placedBase.current = history.present; }}
          onChange={(id, patch) => setHistory((h) => ({ ...h, present: updatePlacedTool(h.present, id, patch) }))}
          onEnd={() => {
            const base = placedBase.current;
            placedBase.current = null;
            if (base) setHistory((h) => (h.present === base ? h : commitStep(h, base)));
          }}
        />
        <span className="book-page__number" aria-hidden="true">{doc.current + 1}</span>
      </div>
      {doc.pages.slice(doc.current + 1).map((p, i) => (
        <StaticPage key={p.id} page={p} number={doc.current + 2 + i} onActivate={() => openPage(doc.current + 1 + i)} />
      ))}
      </div>
      </div>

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
