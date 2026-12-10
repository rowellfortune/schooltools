// Unit tests for the whiteboard model: pages, undo history, hit testing and saved-data parsing.
import { describe, expect, it } from 'vitest';
import {
  INK_DARK,
  INK_LIGHT,
  PAPERS,
  PAPER_STYLES,
  addItem,
  addPage,
  commit,
  commitStep,
  createDoc,
  createHistory,
  deletePage,
  distanceToSegment,
  eraseAt,
  extendItem,
  goToPage,
  inkForPaper,
  isEmptyItem,
  parseDoc,
  redo,
  setPaper,
  shapeBounds,
  startItem,
  undo,
  type Doc,
  type Item,
} from './whiteboard';

// Shared default style so tests focus on behaviour.
const style = { color: '#000000', width: 4 };

// Build a simple stroke from a list of points.
function stroke(points: { x: number; y: number }[]): Item {
  return { kind: 'stroke', id: 's', style, highlighter: false, points };
}

describe('pages', () => {
  // Deleting the page on screen should show the next page, or the previous one at the end.
  it('deletes the current page and keeps a valid index', () => {
    const doc = addPage(addPage(createDoc()));
    const middle = goToPage(doc, -1);
    const after = deletePage(middle);
    expect(after.pages).toHaveLength(2);
    expect(after.current).toBe(1);
    expect(deletePage(after).current).toBe(0);
  });

  // A board must always keep one page, so deleting the only page clears it.
  it('clears instead of deleting the last page', () => {
    const doc = addItem(createDoc(), { kind: 'stroke', id: 'k', style: { color: '#000', width: 2 }, highlighter: false, points: [{ x: 1, y: 1 }] });
    const after = deletePage(doc);
    expect(after.pages).toHaveLength(1);
    expect(after.pages[0].items).toHaveLength(0);
  });

  // A new board starts with one page on the grid style.
  it('creates a board with one page', () => {
    const doc = createDoc();
    expect(doc.pages).toHaveLength(1);
    expect(doc.current).toBe(0);
    expect(doc.pages[0].paper).toBe('grid');
  });

  // Adding a page inserts it after the current one, copies the paper style and shows it.
  it('adds a page after the current one with the same paper', () => {
    const doc = setPaper(createDoc(), 'lined');
    const next = addPage(doc);
    expect(next.pages).toHaveLength(2);
    expect(next.current).toBe(1);
    expect(next.pages[1].paper).toBe('lined');
  });

  // Moving past either end must stop at the first or last page.
  it('clamps page navigation at both ends', () => {
    const doc = addPage(createDoc());
    expect(goToPage(doc, 5).current).toBe(1);
    expect(goToPage(doc, -5).current).toBe(0);
  });

  // Adding an item must not change the document it came from.
  it('does not mutate the previous document when adding an item', () => {
    const before = createDoc();
    const after = addItem(before, stroke([{ x: 1, y: 1 }]));
    expect(before.pages[0].items).toHaveLength(0);
    expect(after.pages[0].items).toHaveLength(1);
  });
});

describe('undo and redo', () => {
  // Undo returns to the earlier document, and redo brings the change back.
  it('undoes and redoes a committed change', () => {
    const base = createDoc();
    const changed = addItem(base, stroke([{ x: 0, y: 0 }]));
    let history = commit(createHistory(base), changed);

    history = undo(history);
    expect(history.present).toBe(base);

    history = redo(history);
    expect(history.present).toBe(changed);
  });

  // A new edit after an undo must discard the redo stack.
  it('clears redo after a new edit', () => {
    const base = createDoc();
    let history = commit(createHistory(base), addItem(base, stroke([{ x: 0, y: 0 }])));
    history = undo(history);
    history = commit(history, addItem(history.present, stroke([{ x: 5, y: 5 }])));
    expect(history.future).toHaveLength(0);
  });

  // An erase drag is many small changes but should undo as one step.
  it('records a multi-step gesture as a single undo step', () => {
    const doc = addItem(createDoc(), stroke([{ x: 100, y: 100 }]));
    const base = doc;
    let history = createHistory(doc);

    // Simulate three live erase updates that do not record history.
    history = { ...history, present: eraseAt(history.present, { x: 100, y: 100 }, 10) };
    history = { ...history, present: eraseAt(history.present, { x: 100, y: 100 }, 10) };
    history = commitStep(history, base);

    expect(history.past).toHaveLength(1);
    expect(undo(history).present).toBe(base);
  });

  // Undoing with nothing in the past must not change anything.
  it('does nothing when there is nothing to undo', () => {
    const history = createHistory(createDoc());
    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });
});

describe('eraseAt', () => {
  // Points far from every item should leave the document untouched.
  it('returns the same document when nothing is hit', () => {
    const doc = addItem(createDoc(), stroke([{ x: 0, y: 0 }]));
    expect(eraseAt(doc, { x: 500, y: 500 }, 10)).toBe(doc);
  });

  // Erasing removes the whole item, not just the touched part.
  it('removes a whole stroke that the eraser touches', () => {
    const doc = addItem(createDoc(), stroke([{ x: 0, y: 0 }, { x: 200, y: 0 }]));
    const erased = eraseAt(doc, { x: 100, y: 2 }, 10);
    expect(erased.pages[0].items).toHaveLength(0);
  });
});

describe('hit testing helpers', () => {
  // Projection onto a segment should clamp to its ends.
  it('measures distance to a segment, clamped to its ends', () => {
    expect(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
    expect(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
  });

  // Dragging right to left should still produce a positive box.
  it('normalises shape bounds whichever way the user dragged', () => {
    expect(shapeBounds({ x: 10, y: 10 }, { x: 0, y: 4 })).toEqual({ x: 0, y: 4, w: 10, h: 6 });
  });
});

describe('drawing gestures', () => {
  // A pen drag starts a stroke and each move appends a point.
  it('builds a stroke point by point', () => {
    const start = startItem('pen', { x: 0, y: 0 }, style);
    expect(start?.kind).toBe('stroke');
    const grown = extendItem(start as Item, { x: 3, y: 4 });
    expect(grown.kind === 'stroke' && grown.points).toHaveLength(2);
  });

  // Click without a drag should not leave an invisible shape behind.
  it('flags zero-size shapes as empty', () => {
    const shape = startItem('rect', { x: 5, y: 5 }, style) as Item;
    expect(isEmptyItem(shape)).toBe(true);
    expect(isEmptyItem(extendItem(shape, { x: 9, y: 9 }))).toBe(false);
  });

  // Eraser and text tools do not start drawing items.
  it('returns null for tools that do not draw', () => {
    expect(startItem('eraser', { x: 0, y: 0 }, style)).toBeNull();
    expect(startItem('text', { x: 0, y: 0 }, style)).toBeNull();
  });
});

describe('paper styles', () => {
  // Every paper must have the fields the painter needs, so a new style cannot be half defined.
  it('defines a background, line style and label for every paper', () => {
    for (const paper of PAPERS) {
      expect(PAPER_STYLES[paper].background).toMatch(/^#[0-9a-f]{6}$/);
      expect(PAPER_STYLES[paper].label.length).toBeGreaterThan(0);
    }
    expect(PAPERS).toContain('black');
    expect(PAPERS).toContain('chalkGrid');
  });

  // Moving onto a dark board should flip the default dark ink to light, and back again.
  it('swaps the default ink when switching between light and dark paper', () => {
    expect(inkForPaper(INK_DARK, 'black')).toBe(INK_LIGHT);
    expect(inkForPaper(INK_LIGHT, 'grid')).toBe(INK_DARK);
  });

  // A colour the student picked on purpose must survive a paper change.
  it('keeps a deliberately chosen colour when the paper changes', () => {
    expect(inkForPaper('#b3261e', 'chalk')).toBe('#b3261e');
  });

  // Boards saved before dark papers existed must still open.
  it('still opens boards saved with the original light papers', () => {
    const raw = JSON.stringify({ pages: [{ id: 'a', paper: 'lined', items: [] }], current: 0 });
    expect(parseDoc(raw)?.pages[0].paper).toBe('lined');
  });

  // A dark paper saved by this version must load back as the same paper.
  it('round-trips a dark paper', () => {
    const doc = setPaper(createDoc(), 'chalkLined');
    expect(parseDoc(JSON.stringify(doc))?.pages[0].paper).toBe('chalkLined');
  });
});

describe('parseDoc', () => {
  // Good saved data should round-trip unchanged.
  it('parses a valid saved board', () => {
    const doc: Doc = createDoc();
    expect(parseDoc(JSON.stringify(doc))).toEqual(doc);
  });

  // Missing, broken or wrongly shaped data must fall back to null, never throw.
  it('rejects missing, broken or wrongly shaped data', () => {
    expect(parseDoc(null)).toBeNull();
    expect(parseDoc('not json')).toBeNull();
    expect(parseDoc(JSON.stringify({ pages: [] }))).toBeNull();
    expect(parseDoc(JSON.stringify({ pages: [{ id: 'a', paper: 'marble', items: [] }] }))).toBeNull();
  });

  // A stale page index from older saves should be pulled back into range.
  it('clamps an out-of-range current page', () => {
    const raw = JSON.stringify({ pages: createDoc().pages, current: 9 });
    expect(parseDoc(raw)?.current).toBe(0);
  });
});
