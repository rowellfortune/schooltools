// Tool templates for the whiteboard: a ruler, protractor, number line and compass.
// Each template is plain board items, so students can erase, undo and export them like any drawing.
import { createId } from './ids';
import { BOARD_HEIGHT, BOARD_WIDTH, type Item, type Point, type Style } from './whiteboard';

// The templates a student can insert from the Tools menu.
export type ToolTemplate = 'ruler' | 'protractor' | 'numberLine' | 'compass' | 'graphSheet';

// Labels for the Tools menu, in display order.
export const TOOL_TEMPLATES: { key: ToolTemplate; label: string }[] = [
  { key: 'ruler', label: 'Ruler' },
  { key: 'protractor', label: 'Protractor' },
  { key: 'numberLine', label: 'Number line' },
  { key: 'compass', label: 'Compass drawing' },
  { key: 'graphSheet', label: 'Graph sheet' },
];

// Where each template lands by default. Positions are spread out so inserted tools do not overlap.
export const TEMPLATE_CENTRES: Record<ToolTemplate, Point> = {
  ruler: { x: 800, y: 200 },
  numberLine: { x: 800, y: 400 },
  protractor: { x: 800, y: 720 },
  compass: { x: 1340, y: 650 },
  graphSheet: { x: 800, y: 500 },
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
  // Every item from one insert shares a group id, so the Move tool drags the whole template at once.
  const group = createId();
  return buildTemplateItems(kind, style, centre).map((item) => ({ ...item, group }));
}

// Build the raw items for a template, before they are given a shared group.
function buildTemplateItems(kind: ToolTemplate, style: Style, centre: Point): Item[] {
  switch (kind) {
    case 'ruler':
      return buildRuler(style, centre);
    case 'protractor':
      return buildProtractor(style, centre);
    case 'numberLine':
      return buildNumberLine(style, centre);
    case 'compass':
      return buildCompass(style, centre);
    case 'graphSheet':
      return buildGraphSheet(style, centre);
  }
}

// A coordinate graph sheet: 50 board units per square, x from -8 to 8, y from -5 to 5.
// Faint squares sit under darker axes with a tick and label on every whole number.
export function buildGraphSheet(style: Style, centre: Point): Item[] {
  const scale = 50;
  const xMax = 8;
  const yMax = 5;
  const width = xMax * 2 * scale;
  const height = yMax * 2 * scale;
  const left = centre.x - width / 2;
  const top = centre.y - height / 2;
  const originX = centre.x;
  const originY = centre.y;

  // Faint squares use a light colour and thin line so they stay in the background.
  const gridStyle: Style = { color: '#cfd8dc', width: 1 };
  const items: Item[] = [];
  for (let i = -xMax; i <= xMax; i++) {
    const x = originX + i * scale;
    items.push(lineItem({ x, y: top }, { x, y: top + height }, gridStyle));
  }
  for (let j = -yMax; j <= yMax; j++) {
    const y = originY - j * scale;
    items.push(lineItem({ x: left, y }, { x: left + width, y }, gridStyle));
  }

  // Axes use the chosen style so they stand out from the squares.
  items.push(lineItem({ x: left, y: originY }, { x: left + width, y: originY }, style));
  items.push(lineItem({ x: originX, y: top }, { x: originX, y: top + height }, style));

  // Tick marks and labels for each whole number. The origin is left unlabelled to avoid clutter.
  for (let i = -xMax; i <= xMax; i++) {
    if (i === 0) continue;
    const x = originX + i * scale;
    items.push(lineItem({ x, y: originY - 6 }, { x, y: originY + 6 }, style));
    items.push(labelItem({ x: x - 8, y: originY + 28 }, String(i), style.color, 20));
  }
  for (let j = -yMax; j <= yMax; j++) {
    if (j === 0) continue;
    const y = originY - j * scale;
    items.push(lineItem({ x: originX - 6, y }, { x: originX + 6, y }, style));
    items.push(labelItem({ x: originX + 12, y: y + 7 }, String(j), style.color, 20));
  }

  // Axis names at the arrow ends of each axis.
  items.push(labelItem({ x: left + width - 16, y: originY - 10 }, 'x', style.color, 18));
  items.push(labelItem({ x: originX + 10, y: top + 14 }, 'y', style.color, 18));
  return items;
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
