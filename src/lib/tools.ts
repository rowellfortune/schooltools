// Tool templates for the whiteboard: a ruler, protractor, number line and compass.
// Each template is plain board items, so students can erase, undo and export them like any drawing.
import { createId } from './ids';
import { BOARD_HEIGHT, BOARD_WIDTH, type Item, type Point, type Style } from './whiteboard';

// The templates a student can insert from the Tools menu.
export type ToolTemplate = 'ruler' | 'protractor' | 'numberLine' | 'compass';

// Labels for the Tools menu, in display order.
export const TOOL_TEMPLATES: { key: ToolTemplate; label: string }[] = [
  { key: 'ruler', label: 'Ruler' },
  { key: 'protractor', label: 'Protractor' },
  { key: 'numberLine', label: 'Number line' },
  { key: 'compass', label: 'Compass' },
];

// Where each template lands by default. Positions are spread out so inserted tools do not overlap.
export const TEMPLATE_CENTRES: Record<ToolTemplate, Point> = {
  ruler: { x: 800, y: 200 },
  numberLine: { x: 800, y: 400 },
  protractor: { x: 800, y: 720 },
  compass: { x: 1340, y: 650 },
};

// Build a straight line item between two points.
function lineItem(from: Point, to: Point, style: Style): Item {
  return { kind: 'shape', id: createId(), shape: 'line', style, from, to };
}

// Build a text label. The point is the left end of the text baseline.
function labelItem(at: Point, text: string, color: string, size: number): Item {
  return { kind: 'text', id: createId(), at, text, color, size };
}

// Build a rectangle item from its top-left and bottom-right corners.
function rectItem(from: Point, to: Point, style: Style): Item {
  return { kind: 'shape', id: createId(), shape: 'rect', style, from, to };
}

// Build a freehand-style polyline from a list of points, such as a protractor arc.
function polylineItem(points: Point[], style: Style): Item {
  return { kind: 'stroke', id: createId(), style, highlighter: false, points };
}

// Build the items for one tool template, centred on the board unless another centre is given.
// Measurements use board units: 100 units is one "centimetre" mark on the ruler and number line.
export function buildTemplate(kind: ToolTemplate, style: Style, centre: Point = TEMPLATE_CENTRES[kind]): Item[] {
  switch (kind) {
    case 'ruler':
      return buildRuler(style, centre);
    case 'protractor':
      return buildProtractor(style, centre);
    case 'numberLine':
      return buildNumberLine(style, centre);
    case 'compass':
      return buildCompass(style, centre);
  }
}

// A 800 by 80 ruler with ticks every 10 units, longer ticks every 50 and 100, and labels in centimetres.
export function buildRuler(style: Style, centre: Point): Item[] {
  const length = 800;
  const height = 80;
  const left = centre.x - length / 2;
  const top = centre.y - height / 2;
  const items: Item[] = [rectItem({ x: left, y: top }, { x: left + length, y: top + height }, style)];

  for (let offset = 0; offset <= length; offset += 10) {
    // Tick height grows for whole centimetres and half centimetres so the scale is easy to read.
    const tickHeight = offset % 100 === 0 ? height * 0.5 : offset % 50 === 0 ? height * 0.35 : height * 0.2;
    items.push(lineItem({ x: left + offset, y: top }, { x: left + offset, y: top + tickHeight }, style));
    if (offset % 100 === 0) {
      items.push(labelItem({ x: left + offset + 3, y: top + height - 8 }, String(offset / 100), style.color, 16));
    }
  }
  return items;
}

// A half-circle protractor of radius 300 with ticks every 10 degrees and labels every 30 degrees.
// The flat edge sits on the centre line, so the arc sits above it.
export function buildProtractor(style: Style, centre: Point): Item[] {
  const radius = 300;
  const baseY = centre.y + 60;
  const items: Item[] = [];

  // Flat base line along the diameter.
  items.push(lineItem({ x: centre.x - radius, y: baseY }, { x: centre.x + radius, y: baseY }, style));

  // Outer arc, drawn as a polyline sampled every 2 degrees.
  const arc: Point[] = [];
  for (let deg = 0; deg <= 180; deg += 2) {
    const rad = (deg * Math.PI) / 180;
    arc.push({ x: centre.x + radius * Math.cos(rad), y: baseY - radius * Math.sin(rad) });
  }
  items.push(polylineItem(arc, style));

  // Ticks: short every 10 degrees, longer every 30 with a label.
  for (let deg = 0; deg <= 180; deg += 10) {
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const inner = deg % 30 === 0 ? radius - 40 : radius - 20;
    items.push(
      lineItem(
        { x: centre.x + radius * cos, y: baseY - radius * sin },
        { x: centre.x + inner * cos, y: baseY - inner * sin },
        style,
      ),
    );
    if (deg % 30 === 0) {
      const labelRadius = radius - 62;
      items.push(
        labelItem(
          { x: centre.x + labelRadius * cos - 10, y: baseY - labelRadius * sin + 6 },
          String(deg),
          style.color,
          16,
        ),
      );
    }
  }

  // Centre point marks where the protractor is pinned.
  items.push(polylineItem([{ x: centre.x, y: baseY }], style));
  return items;
}

// A number line from -6 to 6, one unit every 100 board units, with a tick and label at each whole number.
export function buildNumberLine(style: Style, centre: Point): Item[] {
  const unit = 100;
  const items: Item[] = [
    lineItem({ x: centre.x - 6 * unit - 40, y: centre.y }, { x: centre.x + 6 * unit + 40, y: centre.y }, style),
  ];

  for (let n = -6; n <= 6; n++) {
    const x = centre.x + n * unit;
    items.push(lineItem({ x, y: centre.y - 14 }, { x, y: centre.y + 14 }, style));
    items.push(labelItem({ x: x - 8, y: centre.y + 42 }, String(n), style.color, 22));
  }
  return items;
}

// A compass template: a circle of radius 200 with a centre point and one radius line.
export function buildCompass(style: Style, centre: Point): Item[] {
  const radius = 200;
  return [
    { kind: 'shape', id: createId(), shape: 'ellipse', style, from: { x: centre.x - radius, y: centre.y - radius }, to: { x: centre.x + radius, y: centre.y + radius } },
    lineItem(centre, { x: centre.x + radius, y: centre.y }, style),
    polylineItem([centre], { ...style, width: style.width * 2 }),
    labelItem({ x: centre.x + radius / 2 - 20, y: centre.y - 10 }, 'r', style.color, 18),
  ];
}

// True when every point an item uses lies inside the board. Used by tests to catch off-page templates.
export function itemInsideBoard(item: Item): boolean {
  const points: Point[] =
    item.kind === 'stroke' ? item.points : item.kind === 'shape' ? [item.from, item.to] : [item.at];
  return points.every((p) => p.x >= 0 && p.x <= BOARD_WIDTH && p.y >= 0 && p.y <= BOARD_HEIGHT);
}
