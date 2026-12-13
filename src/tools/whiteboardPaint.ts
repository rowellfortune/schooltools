// Canvas drawing for the whiteboard. Turns the pure model into pixels.
import {
  PAPER_STYLES,
  pageSize,
  shapeBounds,
  type Item,
  type Page,
  type Paper,
  type Point,
} from '../lib/whiteboard';

// Draw one whole page: coloured background, paper lines, every item, then the in-progress draft.
export function paintPage(ctx: CanvasRenderingContext2D, page: Page, draft: Item | null): void {
  const style = PAPER_STYLES[page.paper];
  const { width, height } = pageSize(page);

  // Start from a clean sheet every time so old pixels never show through.
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = style.background;
  ctx.fillRect(0, 0, width, height);

  paintPaper(ctx, page.paper, width, height);
  for (const item of page.items) paintItem(ctx, item);
  if (draft) paintItem(ctx, draft);
}

// Draw the background lines for the chosen paper style.
function paintPaper(ctx: CanvasRenderingContext2D, paper: Paper, width: number, height: number): void {
  const style = PAPER_STYLES[paper];
  if (style.lines === 'none') return;

  ctx.save();
  ctx.strokeStyle = style.lineColor;
  ctx.lineWidth = 1;
  ctx.beginPath();

  // Grid needs vertical and horizontal lines. Lined paper needs horizontal lines only.
  const step = 40;
  if (style.lines === 'grid') {
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
  }
  for (let y = step; y <= height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }

  ctx.stroke();
  ctx.restore();

  // Lined paper also gets a red margin on the left, as in a school notebook. 60 board units sits close to the left edge.
  if (style.lines === 'lined') paintMargin(ctx, style.dark, height);
}

// Draw the red margin line down the left side of lined paper. Dark papers get a softer red.
function paintMargin(ctx: CanvasRenderingContext2D, dark: boolean, height: number): void {
  const marginX = 60;
  ctx.save();
  ctx.strokeStyle = dark ? '#b5514a' : '#e0463c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX + 0.5, 0);
  ctx.lineTo(marginX + 0.5, height);
  ctx.stroke();
  ctx.restore();
}

// Draw a single item by dispatching on its kind.
function paintItem(ctx: CanvasRenderingContext2D, item: Item): void {
  ctx.save();
  switch (item.kind) {
    case 'stroke':
      paintStroke(ctx, item.points, item.style.color, item.style.width, item.highlighter);
      break;
    case 'shape':
      paintShape(ctx, item.shape, item.from, item.to, item.style.color, item.style.width);
      break;
    case 'text':
      paintText(ctx, item.text, item.at, item.color, item.size);
      break;
  }
  ctx.restore();
}

// Draw a freehand stroke as a smooth round-capped path. Highlighters are wider and translucent.
function paintStroke(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  width: number,
  highlighter: boolean,
): void {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (highlighter) {
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = width * 4;
  } else {
    ctx.lineWidth = width;
  }

  // A single point is a dot, which a path cannot draw on its own.
  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
}

// Draw a line, arrow, rectangle or ellipse between two corner points.
function paintShape(
  ctx: CanvasRenderingContext2D,
  shape: 'line' | 'arrow' | 'rect' | 'ellipse',
  from: Point,
  to: Point,
  color: string,
  width: number,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();

  switch (shape) {
    case 'line':
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      break;
    case 'arrow':
      paintArrow(ctx, from, to, color, width);
      return;
    case 'rect': {
      const { x, y, w, h } = shapeBounds(from, to);
      ctx.rect(x, y, w, h);
      break;
    }
    case 'ellipse': {
      const { x, y, w, h } = shapeBounds(from, to);
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      break;
    }
  }
  ctx.stroke();
}

// Draw a line with a filled arrowhead at the end point.
function paintArrow(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  color: string,
  width: number,
): void {
  // Shaft.
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();

  // Head: two short lines angled back from the tip. Scale the head with the line width.
  const headLength = 18 + width * 2;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const spread = Math.PI / 7;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(to.x - headLength * Math.cos(angle - spread), to.y - headLength * Math.sin(angle - spread));
  ctx.lineTo(to.x - headLength * Math.cos(angle + spread), to.y - headLength * Math.sin(angle + spread));
  ctx.closePath();
  ctx.fill();
}

// Draw one line of text with its baseline-left point at the given position.
function paintText(
  ctx: CanvasRenderingContext2D,
  text: string,
  at: Point,
  color: string,
  size: number,
): void {
  ctx.fillStyle = color;
  ctx.font = `${size}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, at.x, at.y);
}
