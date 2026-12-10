// Pure whiteboard model: pages, drawing items, undo history, hit testing and saving.
// No canvas or React here, so every rule can be unit tested.
import { createId } from './ids';

// Logical size of one board page. The canvas draws in these units and scales to the screen.
export const BOARD_WIDTH = 1600;
export const BOARD_HEIGHT = 1000;

// Page orientation. Pages saved before orientation existed count as landscape.
export type Orientation = 'landscape' | 'portrait';

// Drawing size in board units for each orientation. Portrait swaps width and height.
export const PAGE_SIZES: Record<Orientation, { width: number; height: number }> = {
  landscape: { width: BOARD_WIDTH, height: BOARD_HEIGHT },
  portrait: { width: BOARD_HEIGHT, height: BOARD_WIDTH },
};

// Drawing size of one page, using its orientation (landscape when none is saved).
export function pageSize(page: { orientation?: Orientation }): { width: number; height: number } {
  return PAGE_SIZES[page.orientation ?? 'landscape'];
}

// Distance in board units within which the eraser removes an item.
export const ERASER_RADIUS = 24;

// Maximum number of undo steps kept in memory.
const HISTORY_LIMIT = 100;

// How a paper style draws its background lines.
export type PaperLines = 'none' | 'grid' | 'lined';

// Visual settings for one background style.
export interface PaperStyle {
  label: string;
  background: string;
  lines: PaperLines;
  lineColor: string;
  // Dark papers need light ink, so the editor swaps the default colour when one is chosen.
  dark: boolean;
}

// Every background a page can use. The keys are the values saved in storage, so do not rename them.
export const PAPER_STYLES = {
  blank: { label: 'Blank', background: '#ffffff', lines: 'none', lineColor: '#000000', dark: false },
  grid: { label: 'Grid', background: '#ffffff', lines: 'grid', lineColor: '#e3e8ea', dark: false },
  lined: { label: 'Lined', background: '#ffffff', lines: 'lined', lineColor: '#c9d6da', dark: false },
  black: { label: 'Black', background: '#111719', lines: 'none', lineColor: '#000000', dark: true },
  chalk: { label: 'Blank chalk', background: '#252d3a', lines: 'none', lineColor: '#000000', dark: true },
  chalkGrid: { label: 'Grid chalk', background: '#252d3a', lines: 'grid', lineColor: '#3b4658', dark: true },
  chalkLined: { label: 'Lined chalk', background: '#252d3a', lines: 'lined', lineColor: '#414c5f', dark: true },
} satisfies Record<string, PaperStyle>;

// Background styles a page can use, derived from PAPER_STYLES.
export type Paper = keyof typeof PAPER_STYLES;
export const PAPERS = Object.keys(PAPER_STYLES) as Paper[];

// Ink colours used when a dark or light paper is chosen. Swapped automatically to stay visible.
export const INK_DARK = '#1d2b2f';
export const INK_LIGHT = '#f5f5f0';

// Every tool a student can pick from the toolbar.
// 'select' is the Move tool: drag an item, or every item in its template group, to a new place.
export type Tool = 'pen' | 'highlighter' | 'eraser' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'text' | 'select';

// A point in board units.
export interface Point {
  x: number;
  y: number;
}

// Colour and thickness shared by strokes and shapes.
export interface Style {
  color: string;
  width: number;
}

// A freehand stroke. Highlighter strokes are drawn wider and translucent.
export interface StrokeItem {
  kind: 'stroke';
  id: string;
  // Items inserted from one template share a group id, so they can be moved together.
  group?: string;
  style: Style;
  highlighter: boolean;
  points: Point[];
}

// Shapes are stored by their two corner points: start and current end.
export type ShapeKind = 'line' | 'arrow' | 'rect' | 'ellipse';

export interface ShapeItem {
  kind: 'shape';
  id: string;
  group?: string;
  shape: ShapeKind;
  style: Style;
  from: Point;
  to: Point;
}

// A single line of typed text anchored at its baseline-left point.
export interface TextItem {
  kind: 'text';
  id: string;
  group?: string;
  at: Point;
  text: string;
  color: string;
  size: number;
}

// Measuring tools that sit on a page: a ruler, protractor, number line or graph sheet.
export type PlacedKind = 'ruler' | 'protractor' | 'numberLine' | 'graphSheet';

// One placed tool. Its centre is at (x, y) in board units, and it is turned by rotation in degrees.
export interface PlacedTool {
  id: string;
  kind: PlacedKind;
  x: number;
  y: number;
  rotation: number;
}

// Size of each tool in board units. 100 units is one centimetre, so the ruler is 12 cm long.
export const PLACED_SIZES: Record<PlacedKind, { width: number; height: number }> = {
  ruler: { width: 1200, height: 250 },
  protractor: { width: 1200, height: 600 },
  numberLine: { width: 1000, height: 200 },
  graphSheet: { width: 1200, height: 800 },
};

// Anything that can sit on a page.
export type Item = StrokeItem | ShapeItem | TextItem;

// One sheet of the board.
export interface Page {
  id: string;
  paper: Paper;
  orientation?: Orientation;
  // Measuring tools placed on the page. They move and turn as one object, outside the drawing items.
  tools?: PlacedTool[];
  items: Item[];
}

// The whole saved board: every page plus which page is showing.
export interface Doc {
  pages: Page[];
  current: number;
}

// Undo and redo stacks around the document that is on screen now.
export interface History {
  past: Doc[];
  present: Doc;
  future: Doc[];
}

// Create a blank page with the given paper style.
export function newPage(paper: Paper = 'grid', orientation: Orientation = 'landscape'): Page {
  return { id: createId(), paper, orientation, items: [] };
}

// Create a board with one empty page.
export function createDoc(): Doc {
  return { pages: [newPage()], current: 0 };
}

// Apply a change to the page on screen and return a new document. The input is not mutated.
export function updateCurrentPage(doc: Doc, change: (page: Page) => Page): Doc {
  return {
    ...doc,
    pages: doc.pages.map((page, index) => (index === doc.current ? change(page) : page)),
  };
}

// Add a finished item to the page on screen.
export function addItem(doc: Doc, item: Item): Doc {
  return updateCurrentPage(doc, (page) => ({ ...page, items: [...page.items, item] }));
}

// Add several finished items to the page on screen, in order.
export function addItems(doc: Doc, items: Item[]): Doc {
  return updateCurrentPage(doc, (page) => ({ ...page, items: [...page.items, ...items] }));
}

// Remove every item on the page on screen.
export function clearCurrentPage(doc: Doc): Doc {
  return updateCurrentPage(doc, (page) => ({ ...page, items: [] }));
}

// Change the background style of the page on screen.
export function setPaper(doc: Doc, paper: Paper): Doc {
  return updateCurrentPage(doc, (page) => ({ ...page, paper }));
}

// Pick the ink colour to use after a paper change. Only the default dark and light inks are swapped;
// any colour the user chose on purpose is left alone.
export function inkForPaper(color: string, paper: Paper): string {
  const dark = PAPER_STYLES[paper].dark;
  if (dark && color === INK_DARK) return INK_LIGHT;
  if (!dark && color === INK_LIGHT) return INK_DARK;
  return color;
}

// Insert a new page after the current one and show it. New pages copy the current paper style.
export function addPage(doc: Doc): Doc {
  const paper = doc.pages[doc.current].paper;
  const insertAt = doc.current + 1;
  const pages = [...doc.pages];
  pages.splice(insertAt, 0, newPage(paper));
  return { pages, current: insertAt };
}

// Remove the page on screen. The last remaining page is cleared instead, so a board always has one page.
export function deletePage(doc: Doc): Doc {
  if (doc.pages.length === 1) return clearCurrentPage(doc);
  const pages = doc.pages.filter((_, index) => index !== doc.current);
  return { pages, current: Math.min(doc.current, pages.length - 1) };
}

// Move to the previous or next page. The index is clamped so it never leaves the list.
export function goToPage(doc: Doc, delta: number): Doc {
  const next = Math.min(Math.max(0, doc.current + delta), doc.pages.length - 1);
  return { ...doc, current: next };
}

// Start a new history with the given document and nothing to undo.
export function createHistory(doc: Doc): History {
  return { past: [], present: doc, future: [] };
}

// Trim an undo stack to the limit, keeping the newest entries.
function trimPast(past: Doc[]): Doc[] {
  return past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past;
}

// Record a new document as the present and clear redo. Returns the same history if nothing changed.
export function commit(history: History, next: Doc): History {
  if (next === history.present) return history;
  return {
    past: trimPast([...history.past, history.present]),
    present: next,
    future: [],
  };
}

// Record the state from before a multi-step gesture, such as an erase drag, as one undo step.
// The present document stays as it is. Returns the same history if the gesture changed nothing.
export function commitStep(history: History, before: Doc): History {
  if (before === history.present) return history;
  return {
    past: trimPast([...history.past, before]),
    present: history.present,
    future: [],
  };
}

// Step back one document. Does nothing when there is nothing to undo.
export function undo(history: History): History {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

// Step forward one document after an undo. Does nothing when there is nothing to redo.
export function redo(history: History): History {
  if (history.future.length === 0) return history;
  const [next, ...rest] = history.future;
  return {
    past: trimPast([...history.past, history.present]),
    present: next,
    future: rest,
  };
}

// Distance from a point to a line segment. Used for hit testing lines and stroke parts.
export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;

  // A zero-length segment is just a point.
  if (lengthSquared === 0) return Math.hypot(p.x - a.x, p.y - a.y);

  // Project the point onto the segment and clamp to its ends.
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

// Normalised rectangle covering two corner points, whichever way the user dragged.
export function shapeBounds(from: Point, to: Point): { x: number; y: number; w: number; h: number } {
  return {
    x: Math.min(from.x, to.x),
    y: Math.min(from.y, to.y),
    w: Math.abs(to.x - from.x),
    h: Math.abs(to.y - from.y),
  };
}

// Check whether a point is close enough to an item to count as touching it.
// The radius is the eraser size in board units.
export function hitsItem(item: Item, p: Point, radius: number): boolean {
  switch (item.kind) {
    case 'stroke': {
      // Allow for the stroke's own thickness so thick strokes are easy to hit.
      const reach = radius + item.style.width / 2;
      if (item.points.length === 1) return Math.hypot(p.x - item.points[0].x, p.y - item.points[0].y) <= reach;
      for (let i = 1; i < item.points.length; i++) {
        if (distanceToSegment(p, item.points[i - 1], item.points[i]) <= reach) return true;
      }
      return false;
    }
    case 'shape': {
      const reach = radius + item.style.width / 2;
      if (item.shape === 'line' || item.shape === 'arrow') {
        return distanceToSegment(p, item.from, item.to) <= reach;
      }
      const { x, y, w, h } = shapeBounds(item.from, item.to);
      if (item.shape === 'rect') {
        // A rectangle is hit only near its four edges, so the inside stays clickable for other items.
        const corners = [
          { x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h },
        ];
        return corners.some((corner, i) => distanceToSegment(p, corner, corners[(i + 1) % 4]) <= reach);
      }
      // Ellipse: sample the outline and test distance to each sample point.
      return sampleEllipse(x, y, w, h, 72).some((sample) => Math.hypot(p.x - sample.x, p.y - sample.y) <= reach);
    }
    case 'text': {
      // Estimate the text box from its length. The estimate is rough but good enough for erasing.
      const estimatedWidth = item.text.length * item.size * 0.6;
      return (
        p.x >= item.at.x - radius &&
        p.x <= item.at.x + estimatedWidth + radius &&
        p.y >= item.at.y - item.size - radius &&
        p.y <= item.at.y + radius
      );
    }
  }
}

// Points spread evenly around an ellipse's outline inside the given box.
export function sampleEllipse(x: number, y: number, w: number, h: number, count: number): Point[] {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = w / 2;
  const ry = h / 2;
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    points.push({ x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) });
  }
  return points;
}

// Remove whole items from the page on screen that the eraser touches.
// Returns the same document when nothing was touched, so React can skip a redraw.
export function eraseAt(doc: Doc, p: Point, radius: number): Doc {
  const page = doc.pages[doc.current];
  const kept = page.items.filter((item) => !hitsItem(item, p, radius));
  if (kept.length === page.items.length) return doc;
  return updateCurrentPage(doc, (current) => ({ ...current, items: kept }));
}

// Begin a freehand stroke or shape at a point. Returns null for tools that do not draw items.
export function startItem(tool: Tool, p: Point, style: Style): Item | null {
  switch (tool) {
    case 'pen':
    case 'highlighter':
      return { kind: 'stroke', id: createId(), style, highlighter: tool === 'highlighter', points: [p] };
    case 'line':
    case 'arrow':
    case 'rect':
    case 'ellipse':
      return { kind: 'shape', id: createId(), shape: tool, style, from: p, to: p };
    case 'eraser':
    case 'text':
    case 'select':
      return null;
  }
}

// Grow an item while the pointer moves. Returns a new item; the old one is not changed.
export function extendItem(item: Item, p: Point): Item {
  if (item.kind === 'stroke') return { ...item, points: [...item.points, p] };
  if (item.kind === 'shape') return { ...item, to: p };
  return item;
}

// True when an item has no visible size, such as a click without a drag. Such items are discarded.
export function isEmptyItem(item: Item): boolean {
  if (item.kind === 'shape') return item.from.x === item.to.x && item.from.y === item.to.y;
  return false;
}

// Check that an unknown value looks like a saved document before the app relies on it.
// This is a shape check, not full validation. It stops corrupted storage from crashing the page.
function looksLikeDoc(value: unknown): value is Doc {
  if (typeof value !== 'object' || value === null) return false;
  const doc = value as { pages?: unknown; current?: unknown };
  if (!Array.isArray(doc.pages) || doc.pages.length === 0) return false;
  return doc.pages.every((page) => {
    if (typeof page !== 'object' || page === null) return false;
    const candidate = page as { id?: unknown; paper?: unknown; items?: unknown };
    return (
      typeof candidate.id === 'string' &&
      typeof candidate.paper === 'string' &&
      (PAPERS as readonly string[]).includes(candidate.paper) &&
      Array.isArray(candidate.items)
    );
  });
}

// Turn saved text back into a document. Returns null when the text is missing or unusable.
export function parseDoc(raw: string | null): Doc | null {
  if (!raw) return null;

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!looksLikeDoc(value)) return null;

  // Keep the current page index inside the valid range, even if the saved value was stale.
  const current = typeof (value as Doc).current === 'number' ? (value as Doc).current : 0;
  return { pages: value.pages, current: Math.min(Math.max(0, current), value.pages.length - 1) };
}

// Key that identifies what a drag moves. Items from one template share a group, so they move together.
// Loose items have no group and move alone, using their own id.
export function itemKey(item: Item): string {
  return item.group ?? item.id;
}

// Find the topmost item under a point. Later items are drawn on top, so the search runs from the end.
export function findItemAt(items: Item[], p: Point, radius: number): Item | undefined {
  for (let i = items.length - 1; i >= 0; i--) {
    if (hitsItem(items[i], p, radius)) return items[i];
  }
  return undefined;
}

// Shift one item by a distance in board units. Returns a new item and leaves the old one unchanged.
export function translateItem(item: Item, dx: number, dy: number): Item {
  switch (item.kind) {
    case 'stroke':
      return { ...item, points: item.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })) };
    case 'shape':
      return {
        ...item,
        from: { x: item.from.x + dx, y: item.from.y + dy },
        to: { x: item.to.x + dx, y: item.to.y + dy },
      };
    case 'text':
      return { ...item, at: { x: item.at.x + dx, y: item.at.y + dy } };
  }
}

// Move every item on the current page that shares a key. Other items and other pages stay put.
export function moveItems(doc: Doc, key: string, dx: number, dy: number): Doc {
  return updateCurrentPage(doc, (page) => ({
    ...page,
    items: page.items.map((item) => (itemKey(item) === key ? translateItem(item, dx, dy) : item)),
  }));
}

// Insert a new page at the end of the board, or directly below the page on screen. The new page is shown.
export function insertPage(doc: Doc, where: 'end' | 'below', paper: Paper, orientation: Orientation): Doc {
  const insertAt = where === 'end' ? doc.pages.length : doc.current + 1;
  const pages = [...doc.pages];
  pages.splice(insertAt, 0, newPage(paper, orientation));
  return { pages, current: insertAt };
}

// Gap from the bottom edge to a new protractor's pivot hole, in board units.
const PROTRACTOR_START_MARGIN = 250;

// Put a measuring tool in the middle of the page on screen. It starts unturned.
export function addPlacedTool(doc: Doc, kind: PlacedKind): Doc {
  return updateCurrentPage(doc, (page) => {
    const size = pageSize(page);
    // A protractor pivots on its hole at the flat edge, so its arc rises from the hole. Start the hole
    // low enough that the arc and its knob fit on the page.
    const y = kind === 'protractor' ? size.height - PROTRACTOR_START_MARGIN : size.height / 2;
    const tool: PlacedTool = { id: createId(), kind, x: size.width / 2, y, rotation: 0 };
    return { ...page, tools: [...(page.tools ?? []), tool] };
  });
}

// Change the position or turn of one placed tool on the page on screen. Other tools are untouched.
// Remove one placed tool from the page on screen. Other tools and drawing items are untouched.
export function removePlacedTool(doc: Doc, id: string): Doc {
  return updateCurrentPage(doc, (page) => ({ ...page, tools: (page.tools ?? []).filter((tool) => tool.id !== id) }));
}

export function updatePlacedTool(doc: Doc, id: string, patch: Partial<Pick<PlacedTool, 'x' | 'y' | 'rotation'>>): Doc {
  return updateCurrentPage(doc, (page) => ({
    ...page,
    tools: (page.tools ?? []).map((tool) => (tool.id === id ? { ...tool, ...patch } : tool)),
  }));
}
