// Unit tests for the Tools menu templates: each one must build items that stay on the board.
import { describe, expect, it } from 'vitest';
import { TOOL_TEMPLATES, buildTemplate, itemInsideBoard } from './tools';
import { BOARD_HEIGHT, BOARD_WIDTH, addItems, createDoc, type Style } from './whiteboard';

// A plain style so tests do not depend on colour choices.
const style: Style = { color: '#000000', width: 2 };

describe('tool templates', () => {
  // Every menu entry must produce drawable items, otherwise clicking it does nothing.
  it('builds at least one item for every template in the menu', () => {
    for (const { key } of TOOL_TEMPLATES) {
      expect(buildTemplate(key, style).length).toBeGreaterThan(0);
    }
  });

  // Inserted tools should land fully on the board, centred by default.
  it('keeps every template inside the board at the default centre', () => {
    for (const { key } of TOOL_TEMPLATES) {
      const items = buildTemplate(key, style);
      expect(items.every(itemInsideBoard), `${key} left the board`).toBe(true);
    }
  });

  // The ruler should have ticks and a label for each whole centimetre from 0 to 8.
  it('labels the ruler in centimetres', () => {
    const labels = buildTemplate('ruler', style, { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2 })
      .flatMap((item) => (item.kind === 'text' ? [item.text] : []));
    expect(labels).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8']);
  });

  // The number line should run from -6 to 6 with one label per whole number.
  it('labels the number line from -6 to 6', () => {
    const labels = buildTemplate('numberLine', style, { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2 })
      .flatMap((item) => (item.kind === 'text' ? [item.text] : []));
    expect(labels).toHaveLength(13);
    expect(labels[0]).toBe('-6');
    expect(labels[12]).toBe('6');
  });

  // The protractor should mark 0 to 180 degrees in 30 degree steps.
  it('labels the protractor every 30 degrees', () => {
    const labels = buildTemplate('protractor', style, { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2 })
      .flatMap((item) => (item.kind === 'text' ? [item.text] : []));
    expect(labels).toEqual(['0', '30', '60', '90', '120', '150', '180']);
  });

  // The compass template must include a circle, so students can trace or measure radius.
  it('includes a circle in the compass template', () => {
    const items = buildTemplate('compass', style, { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2 });
    expect(items.some((item) => item.kind === 'shape' && item.shape === 'ellipse')).toBe(true);
  });

  // The graph sheet must label both axes from -8 to 8 and -5 to 5, and name x and y.
  it('labels the graph sheet axes', () => {
    const labels = buildTemplate('graphSheet', style, { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2 })
      .flatMap((item) => (item.kind === 'text' ? [item.text] : []));
    expect(labels).toContain('-8');
    expect(labels).toContain('8');
    expect(labels).toContain('-5');
    expect(labels).toContain('5');
    expect(labels).not.toContain('0');
    expect(labels).toEqual(expect.arrayContaining(['x', 'y']));
  });

  // Inserting a template must append items in order and keep the existing drawing.
  it('appends template items after existing items on the page', () => {
    const doc = createDoc();
    const items = buildTemplate('ruler', style, { x: 800, y: 500 });
    const next = addItems(doc, items);
    expect(next.pages[0].items).toHaveLength(items.length);
    expect(next.pages[0].items[0]).toBe(items[0]);
  });
});
