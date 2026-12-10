// Tests for the Move tool: hit testing, grouped translation and template grouping.
import { describe, expect, it } from 'vitest';
import { buildTemplate } from './tools';
import { createDoc, addItems, findItemAt, itemKey, moveItems, type Item, type Style } from './whiteboard';

const style: Style = { color: '#000000', width: 4 };

// A loose text item with a known position, for simple move checks.
function text(id: string, x: number, y: number, group?: string): Item {
  return { kind: 'text', id, at: { x, y }, text: 'hi', color: '#000000', size: 20, group };
}

describe('itemKey', () => {
  // Grouped items share the group key. Loose items fall back to their own id.
  it('uses the group when present, otherwise the item id', () => {
    expect(itemKey(text('a', 0, 0, 'g1'))).toBe('g1');
    expect(itemKey(text('b', 0, 0))).toBe('b');
  });
});

describe('findItemAt', () => {
  // The topmost item wins when two overlap, because later items draw on top.
  it('returns the item drawn last under the pointer', () => {
    const items = [text('bottom', 100, 100), text('top', 100, 100)];
    expect(findItemAt(items, { x: 102, y: 98 }, 10)?.id).toBe('top');
  });

  // Empty space returns nothing, so a click there does not start a move.
  it('returns undefined when nothing is under the pointer', () => {
    expect(findItemAt([text('a', 100, 100)], { x: 900, y: 900 }, 10)).toBeUndefined();
  });
});

describe('moveItems', () => {
  // Every item in the group moves by the same distance, so the template keeps its shape.
  it('moves all items that share a group key', () => {
    const doc = addItems(createDoc(), [text('a', 100, 100, 'g'), text('b', 300, 300, 'g'), text('c', 50, 50)]);
    const moved = moveItems(doc, 'g', 20, -10);
    const items = moved.pages[moved.current].items;
    expect(items[0]).toMatchObject({ at: { x: 120, y: 90 } });
    expect(items[1]).toMatchObject({ at: { x: 320, y: 290 } });
    expect(items[2]).toMatchObject({ at: { x: 50, y: 50 } });
  });

  // Moving returns a new document, so undo can still reach the old positions.
  it('does not change the original document', () => {
    const doc = addItems(createDoc(), [text('a', 100, 100)]);
    moveItems(doc, 'a', 50, 50);
    expect(doc.pages[doc.current].items[0]).toMatchObject({ at: { x: 100, y: 100 } });
  });

  // A template inserted once must have one shared group, or the Move tool cannot drag it as a unit.
  it('gives every item from one inserted template the same group', () => {
    const items = buildTemplate('ruler', style);
    const groups = new Set(items.map((item) => item.group));
    expect(items.length).toBeGreaterThan(1);
    expect(groups.size).toBe(1);
    expect(groups.has(undefined)).toBe(false);
  });
});
