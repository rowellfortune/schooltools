// Floating compass over the board. Its body is transparent, so the board stays visible underneath.
// Drag the needle or the title bar to move it. In "Set radius" mode, drag the pencil to change the radius.
// In "Draw arc" mode, sweep the pencil by hand and the arc is drawn on the board when you let go.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';

// Size of the drawing area inside the panel, in screen pixels.
const ART_W = 340;
const ART_H = 300;
// Height of the title bar above the drawing area. Panel coordinates for the needle add this offset.
const BAR_H = 34;
// Where the needle point sits inside the drawing area.
const NEEDLE = { x: 120, y: 240 };
// Length of each leg in pixels, from the hinge to the needle or the pencil.
const LEG = 120;
// Radius limits in centimetres. One centimetre is 100 board units, as on the rulers.
const MIN_CM = 0.5;
const MAX_CM = 2.5;
// Angle limits for the pencil leg in radius mode, so it stays above the needle inside the drawing area.
const MIN_ANGLE = (-120 * Math.PI) / 180;
const MAX_ANGLE = (-30 * Math.PI) / 180;

// A point in panel pixels.
interface Pt {
  x: number;
  y: number;
}

// Keep a number between a lowest and highest value.
function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

// Turn an angle difference into the shortest turn, between minus pi and pi.
// This lets a sweep cross the 3 o'clock line without jumping.
function shortestTurn(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

// Find the hinge, where both legs meet. Each leg is LEG long, so the hinge sits on the line that
// bisects the needle and the pencil. It always lands above them, like a real compass.
function hingePoint(needle: Pt, pencil: Pt): Pt {
  const dx = pencil.x - needle.x;
  const dy = pencil.y - needle.y;
  const d = Math.hypot(dx, dy);
  const mid = { x: (needle.x + pencil.x) / 2, y: (needle.y + pencil.y) / 2 };
  // The legs cannot stretch further than twice their length, so the hinge falls to the midpoint.
  if (d === 0 || d >= 2 * LEG) return mid;
  const h = Math.sqrt(LEG * LEG - (d / 2) * (d / 2));
  // Perpendicular to the line between the two points. Pick the one that points up.
  let px = -dy / d;
  let py = dx / d;
  if (py > 0) {
    px = -px;
    py = -py;
  }
  return { x: mid.x + px * h, y: mid.y + py * h };
}

// Props for the floating compass.
interface FloatingCompassProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  boardWidth: number;
  boardHeight: number;
  onClose: () => void;
  // Called when a sweep ends. Gives the centre and radius in board units, and the swept angles in radians.
  onDrawArc: (cx: number, cy: number, radius: number, angles: number[]) => void;
}

// What the pointer is doing: moving the panel, setting the radius, or sweeping an arc.
type DragState = { kind: 'move'; startX: number; startY: number; originX: number; originY: number } | { kind: 'pencil' } | { kind: 'sweep' };

// Render the compass with its SVG drawing, the radius readout and the mode buttons.
export default function FloatingCompass({ canvasRef, boardWidth, boardHeight, onClose, onDrawArc }: FloatingCompassProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const artRef = useRef<SVGSVGElement | null>(null);
  const [pos, setPos] = useState({ x: 24, y: 24 });
  const [cm, setCm] = useState(1.5);
  const [angle, setAngle] = useState((-60 * Math.PI) / 180);
  const [mode, setMode] = useState<'radius' | 'sweep'>('radius');
  // Angles swept so far in the current drag. Drawn as a live trace over the board.
  const [sweep, setSweep] = useState<number[]>([]);
  // Width of the canvas on screen. Used to turn centimetres into pixels that match the board.
  const [canvasWidth, setCanvasWidth] = useState(0);
  const dragRef = useRef<DragState | null>(null);
  // Unwrapped sweep angles, kept in a ref so the release handler sees every sample.
  const sweepRef = useRef<number[]>([]);

  // Track the canvas size, so the compass keeps matching the board when the window or page changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const update = () => setCanvasWidth(canvas.getBoundingClientRect().width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [canvasRef, boardWidth]);

  // Screen pixels per centimetre. A centimetre is 100 board units wide on the canvas.
  const pxPerCm = canvasWidth > 0 ? (100 * canvasWidth) / boardWidth : 60;
  const radiusPx = cm * pxPerCm;

  // Where the pencil point sits, from the needle, the radius and the angle.
  const pencil: Pt = {
    x: NEEDLE.x + radiusPx * Math.cos(angle),
    y: NEEDLE.y + radiusPx * Math.sin(angle),
  };
  const hinge = hingePoint(NEEDLE, pencil);

  // Start a drag on the title bar or the needle (moves the panel), or on the pencil (radius or sweep).
  const startMove = (event: ReactPointerEvent<SVGElement | HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind: 'move', startX: event.clientX, startY: event.clientY, originX: pos.x, originY: pos.y };
  };
  const startPencil = (event: ReactPointerEvent<SVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    if (mode === 'sweep') {
      // Begin a sweep at the pointer's current angle around the needle.
      const art = artRef.current;
      if (!art) return;
      const rect = art.getBoundingClientRect();
      const start = Math.atan2(event.clientY - rect.top - NEEDLE.y, event.clientX - rect.left - NEEDLE.x);
      dragRef.current = { kind: 'sweep' };
      sweepRef.current = [start];
      setSweep([start]);
      return;
    }
    dragRef.current = { kind: 'pencil' };
  };

  // Move the panel, set the radius, or extend the sweep. The panel stays inside the board.
  const onDrag = (event: ReactPointerEvent<SVGElement | HTMLDivElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel) return;

    if (drag.kind === 'move') {
      const stage = panel.parentElement;
      if (!stage) return;
      const maxX = Math.max(0, stage.clientWidth - panel.offsetWidth);
      const maxY = Math.max(0, stage.clientHeight - panel.offsetHeight);
      setPos({
        x: clamp(drag.originX + event.clientX - drag.startX, 0, maxX),
        y: clamp(drag.originY + event.clientY - drag.startY, 0, maxY),
      });
      return;
    }

    const art = artRef.current;
    if (!art) return;
    const rect = art.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;

    if (drag.kind === 'sweep') {
      // Keep the pencil on its circle and add the turn since the last sample, so a full turn closes the circle.
      const previous = sweepRef.current[sweepRef.current.length - 1];
      const current = Math.atan2(py - NEEDLE.y, px - NEEDLE.x);
      const next = previous + shortestTurn(current - previous);
      sweepRef.current = [...sweepRef.current, next];
      setSweep(sweepRef.current);
      setAngle(next);
      return;
    }

    // Set radius: the pencil's direction follows the pointer, and its distance from the needle sets the radius.
    if (pxPerCm <= 0) return;
    const newAngle = clamp(Math.atan2(py - NEEDLE.y, px - NEEDLE.x), MIN_ANGLE, MAX_ANGLE);
    const distance = Math.hypot(px - NEEDLE.x, py - NEEDLE.y);
    const newCm = clamp(Math.round((distance / pxPerCm) * 10) / 10, MIN_CM, MAX_CM);
    setAngle(newAngle);
    setCm(newCm);
  };

  // End any drag. A finished sweep is drawn onto the board as one stroke.
  const endDrag = (event: ReactPointerEvent<SVGElement | HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (drag?.kind === 'sweep') {
      const angles = sweepRef.current;
      sweepRef.current = [];
      setSweep([]);
      const center = boardCentre();
      if (center && angles.length > 1) onDrawArc(center.x, center.y, cm * 100, angles);
    }
  };

  // The needle's position on the board, in board units. Null until the canvas and panel are on screen.
  const boardCentre = (): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    const stage = panelRef.current?.parentElement;
    if (!canvas || !stage) return null;
    const stageRect = stage.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    const screenX = stageRect.left + pos.x + NEEDLE.x;
    const screenY = stageRect.top + pos.y + BAR_H + NEEDLE.y;
    return {
      x: ((screenX - canvasRect.left) / canvasRect.width) * boardWidth,
      y: ((screenY - canvasRect.top) / canvasRect.height) * boardHeight,
    };
  };

  // Path for the live trace: the swept angles, drawn on the compass's own circle.
  const tracePath = sweep
    .map((a, i) => `${i === 0 ? 'M' : 'L'} ${(NEEDLE.x + radiusPx * Math.cos(a)).toFixed(1)} ${(NEEDLE.y + radiusPx * Math.sin(a)).toFixed(1)}`)
    .join(' ');

  // Shared gradients give the legs and knobs a metal look.
  const metal = 'url(#compass-metal)';
  const knob = 'url(#compass-knob)';
  const grip = 'url(#compass-grip)';

  // Unit vector along the pencil leg, pointing away from the hinge. Used to draw the pencil body.
  const legLength = Math.max(1, Math.hypot(pencil.x - hinge.x, pencil.y - hinge.y));
  const ux = (pencil.x - hinge.x) / legLength;
  const uy = (pencil.y - hinge.y) / legLength;
  const perpX = -uy;
  const perpY = ux;

  const hint = mode === 'sweep' ? 'Drag the pencil around the board to draw an arc.' : 'Drag the pencil to set the radius.';

  return (
    <div ref={panelRef} className="compass-float" style={{ left: pos.x, top: pos.y, width: ART_W }} role="dialog" aria-label="Compass">
      <div className="compass-float__bar" onPointerDown={startMove} onPointerMove={onDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
        <span>Compass</span>
        <button type="button" className="compass-float__close" onClick={onClose} aria-label="Close compass">
          ×
        </button>
      </div>

      <svg
        ref={artRef}
        width={ART_W}
        height={ART_H}
        viewBox={`0 0 ${ART_W} ${ART_H}`}
        className="compass-float__art"
        onPointerMove={onDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <defs>
          <linearGradient id="compass-metal" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#eef1f4" />
            <stop offset="0.5" stopColor="#b3bcc5" />
            <stop offset="1" stopColor="#6f7a84" />
          </linearGradient>
          <radialGradient id="compass-knob" cx="0.35" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#aab4bd" />
            <stop offset="1" stopColor="#5b6670" />
          </radialGradient>
          <linearGradient id="compass-grip" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#2d3339" />
            <stop offset="0.5" stopColor="#4e5861" />
            <stop offset="1" stopColor="#2d3339" />
          </linearGradient>
          <filter id="compass-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.3" />
          </filter>
        </defs>

        {/* Dashed guide circle at the set radius. */}
        <circle cx={NEEDLE.x} cy={NEEDLE.y} r={radiusPx} fill="none" stroke="#e0913a" strokeWidth={1.5} strokeDasharray="6 5" />
        {/* Live trace of the arc being swept. */}
        {tracePath && <path d={tracePath} fill="none" stroke="#e0913a" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}

        <g filter="url(#compass-shadow)" pointerEvents="none">
          {/* Needle leg: from the hinge down to the needle point. */}
          <line x1={hinge.x} y1={hinge.y} x2={NEEDLE.x} y2={NEEDLE.y} stroke={metal} strokeWidth={8} strokeLinecap="round" />
          <line x1={hinge.x} y1={hinge.y} x2={NEEDLE.x} y2={NEEDLE.y} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={2} strokeLinecap="round" />

          {/* Pencil leg: from the hinge out to the pencil. */}
          <line x1={hinge.x} y1={hinge.y} x2={pencil.x} y2={pencil.y} stroke={metal} strokeWidth={8} strokeLinecap="round" />
          <line x1={hinge.x} y1={hinge.y} x2={pencil.x} y2={pencil.y} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={2} strokeLinecap="round" />

          {/* Grip on top of the hinge, then the hinge screw. */}
          <rect x={hinge.x - 4} y={hinge.y - 30} width={8} height={24} rx={3} fill={grip} />
          <circle cx={hinge.x} cy={hinge.y} r={10} fill={knob} stroke="#3c454d" strokeWidth={1} />
          <circle cx={hinge.x} cy={hinge.y} r={3.5} fill="#2d3339" />
        </g>

        {/* Needle: a cap and a steel point. Dragging it moves the whole compass. */}
        <g style={{ cursor: 'move', pointerEvents: 'auto' }} onPointerDown={startMove} onPointerMove={onDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
          <circle cx={NEEDLE.x} cy={NEEDLE.y} r={16} fill="transparent" />
          <circle cx={NEEDLE.x} cy={NEEDLE.y} r={7} fill={knob} stroke="#2d3339" strokeWidth={1} />
          <line x1={NEEDLE.x} y1={NEEDLE.y + 6} x2={NEEDLE.x} y2={NEEDLE.y + 13} stroke="#4a545d" strokeWidth={2} strokeLinecap="round" />
        </g>

        {/* Pencil: a yellow barrel with a graphite point. */}
        <g filter="url(#compass-shadow)" pointerEvents="none">
          <line x1={pencil.x - ux * 30} y1={pencil.y - uy * 30} x2={pencil.x - ux * 4} y2={pencil.y - uy * 4} stroke="#f3b62b" strokeWidth={9} strokeLinecap="butt" />
          <polygon
            points={`${pencil.x - ux * 4 + perpX * 4.5},${pencil.y - uy * 4 + perpY * 4.5} ${pencil.x + ux * 6},${pencil.y + uy * 6} ${pencil.x - ux * 4 - perpX * 4.5},${pencil.y - uy * 4 - perpY * 4.5}`}
            fill="#e8d7b0"
          />
          <circle cx={pencil.x + ux * 6} cy={pencil.y + uy * 6} r={1.6} fill="#2b2b2b" />
        </g>
        <g style={{ cursor: mode === 'sweep' ? 'crosshair' : 'grab', pointerEvents: 'auto' }} onPointerDown={startPencil} onPointerMove={onDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
          <circle cx={pencil.x} cy={pencil.y} r={18} fill="transparent" />
        </g>

        {/* Radius readout beside the pencil. */}
        <g pointerEvents="none">
          <rect x={pencil.x + 14} y={pencil.y - 30} width={78} height={20} rx={4} fill="#2e3a48" />
          <text x={pencil.x + 53} y={pencil.y - 16} textAnchor="middle" fontSize={11} fontWeight={600} fill="#ffffff" fontFamily="system-ui, sans-serif">
            {`R = ${cm.toFixed(1)} cm`}
          </text>
        </g>
      </svg>

      <div className="compass-float__actions">
        <div className="compass-float__modes" role="group" aria-label="Compass mode">
          <button type="button" className="compass-float__mode" aria-pressed={mode === 'radius'} onClick={() => setMode('radius')}>
            Set radius
          </button>
          <button type="button" className="compass-float__mode" aria-pressed={mode === 'sweep'} onClick={() => setMode('sweep')}>
            Draw arc
          </button>
        </div>
        <span className="compass-float__hint">{hint}</span>
      </div>
    </div>
  );
}
