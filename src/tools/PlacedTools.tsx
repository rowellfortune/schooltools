// Placed measuring tools drawn over the board. Each one moves by its body and turns by its knob.
// The layer sits in the same frame as the canvas, so board units map straight onto its viewBox.
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { PLACED_SIZES, type PlacedTool } from '../lib/whiteboard';

// Props for the layer. onBegin, onChange and onEnd let the editor treat one drag as one undo step.
interface PlacedLayerProps {
  tools: PlacedTool[];
  boardWidth: number;
  boardHeight: number;
  onBegin: () => void;
  onChange: (id: string, patch: Partial<Pick<PlacedTool, 'x' | 'y' | 'rotation'>>) => void;
  onEnd: () => void;
}

// What the current pointer gesture does to a tool: move its body, or turn it by the knob.
interface Drag {
  id: string;
  mode: 'move' | 'turn';
  offX: number;
  offY: number;
}

// Keep a value inside a range, so a tool cannot be dragged off the board.
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Ruler body: a clear acrylic strip with millimetre, half-centimetre and centimetre ticks.
// The ruler is drawn centred on (0, 0), so the group transform places and turns it.
function RulerBody({ width, height }: { width: number; height: number }) {
  const left = -width / 2;
  const top = -height / 2;
  const ticks = [];
  // One tick per millimetre. 100 board units make a centimetre, so one millimetre is 10 units.
  for (let mm = 0; mm <= width / 10; mm++) {
    const x = left + mm * 10;
    const len = mm % 10 === 0 ? 90 : mm % 5 === 0 ? 60 : 30;
    ticks.push(
      <line
        key={mm}
        x1={x}
        x2={x}
        y1={top}
        y2={top + len}
        stroke="#2b2f36"
        strokeWidth={mm % 10 === 0 ? 5 : 2.5}
      />,
    );
  }
  // Centimetre numbers, under the long ticks.
  const labels = [];
  for (let cm = 0; cm <= width / 100; cm++) {
    labels.push(
      <text key={cm} x={left + cm * 100} y={top + 150} textAnchor="middle" fontSize="44" fill="#2b2f36" fontFamily="system-ui, sans-serif">
        {cm}
      </text>,
    );
  }
  return (
    <g>
      <rect
        x={left}
        y={top}
        width={width}
        height={height}
        rx={14}
        fill="url(#placed-acrylic)"
        stroke="#8a9199"
        strokeWidth={3}
        filter="url(#placed-shadow)"
      />
      {ticks}
      {labels}
    </g>
  );
}

// Shared gradients and shadow for the tool bodies.
function Defs() {
  return (
    <defs>
      <linearGradient id="placed-acrylic" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fdfefe" stopOpacity="0.96" />
        <stop offset="100%" stopColor="#e4ecef" stopOpacity="0.92" />
      </linearGradient>
      <filter id="placed-shadow" x="-5%" y="-20%" width="110%" height="150%">
        <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity="0.3" />
      </filter>
    </defs>
  );
}

// The placed-tool layer. Only the body and knob take pointer events, so the board underneath
// still gets drawing input everywhere else.
export function PlacedLayer({ tools, boardWidth, boardHeight, onBegin, onChange, onEnd }: PlacedLayerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drag = useRef<Drag | null>(null);

  // Convert a pointer position from the screen into board units, using the layer's own transform.
  const toBoard = (e: ReactPointerEvent): { x: number; y: number } | null => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  // Start a gesture on a tool. The pointer is captured so the drag keeps working off the tool.
  const begin = (e: ReactPointerEvent<SVGGElement>, tool: PlacedTool, mode: Drag['mode']) => {
    e.stopPropagation();
    e.preventDefault();
    const p = toBoard(e);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: tool.id, mode, offX: p.x - tool.x, offY: p.y - tool.y };
    onBegin();
  };

  // Move or turn the tool under the pointer. Turning uses the angle from the tool centre to the pointer.
  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = toBoard(e);
    const tool = tools.find((t) => t.id === d.id);
    if (!p || !tool) return;
    if (d.mode === 'move') {
      onChange(d.id, {
        x: clamp(p.x - d.offX, 0, boardWidth),
        y: clamp(p.y - d.offY, 0, boardHeight),
      });
    } else {
      // The knob sits above the centre, so an angle of -90 degrees (straight up) means no turn.
      const angle = (Math.atan2(p.y - tool.y, p.x - tool.x) * 180) / Math.PI + 90;
      onChange(d.id, { rotation: angle });
    }
  };

  // Finish the gesture. The editor records one undo step if the tool moved or turned.
  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    onEnd();
  };

  return (
    <svg
      ref={svgRef}
      className="placed-layer"
      viewBox={`0 0 ${boardWidth} ${boardHeight}`}
      aria-hidden="true"
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <Defs />
      {tools.map((tool) => {
        const size = PLACED_SIZES[tool.kind];
        // Only the ruler has a drawing so far. Other kinds are not inserted yet.
        if (tool.kind !== 'ruler') return null;
        const knobY = -size.height / 2 - 70;
        return (
          <g key={tool.id} transform={`translate(${tool.x} ${tool.y}) rotate(${tool.rotation})`}>
            <g
              className="placed-tool"
              onPointerDown={(e) => begin(e, tool, 'move')}
              style={{ pointerEvents: 'auto', cursor: 'grab' }}
            >
              <RulerBody width={size.width} height={size.height} />
            </g>
            <g
              className="placed-knob"
              onPointerDown={(e) => begin(e, tool, 'turn')}
              style={{ pointerEvents: 'auto', cursor: 'alias' }}
            >
              <line x1={0} y1={-size.height / 2} x2={0} y2={knobY} stroke="#005e61" strokeWidth={4} />
              <circle cx={0} cy={knobY} r={22} fill="#005e61" stroke="#ffffff" strokeWidth={4} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
