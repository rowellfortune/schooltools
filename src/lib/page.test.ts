// Tests for page orientation and inserting pages.
import { describe, expect, it } from 'vitest';
import { createDoc, insertPage, newPage, pageSize } from './whiteboard';

describe('pageSize', () => {
  // Landscape keeps the original board size, and portrait swaps the two sides.
  it('swaps width and height for portrait pages', () => {
    expect(pageSize({ orientation: 'landscape' })).toEqual({ width: 1600, height: 1000 });
    expect(pageSize({ orientation: 'portrait' })).toEqual({ width: 1000, height: 1600 });
  });

  // Pages saved before orientation existed have no field, so they must stay landscape.
  it('treats a page without an orientation as landscape', () => {
    expect(pageSize(newPage('blank'))).toEqual({ width: 1600, height: 1000 });
  });
});

describe('insertPage', () => {
  // The end option adds the page last and shows it.
  it('adds a page at the end and shows it', () => {
    const doc = insertPage(createDoc(), 'end', 'lined', 'portrait');
    expect(doc.pages.length).toBe(2);
    expect(doc.current).toBe(1);
    expect(doc.pages[1]).toMatchObject({ paper: 'lined', orientation: 'portrait' });
  });

  // The below option places the page right after the current one.
  it('inserts a page directly below the current page', () => {
    let doc = insertPage(createDoc(), 'end', 'grid', 'landscape');
    doc = insertPage(doc, 'end', 'grid', 'landscape');
    doc = { ...doc, current: 0 };
    const before = doc.pages[0].id;
    const next = insertPage(doc, 'below', 'chalk', 'portrait');
    expect(next.current).toBe(1);
    expect(next.pages[0].id).toBe(before);
    expect(next.pages[1].paper).toBe('chalk');
    expect(next.pages.length).toBe(4);
  });
});
