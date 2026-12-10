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

// Protractor body: a clear half-disc with degree ticks every degree, every 5 and every 10,
// numbered every 10 degrees from both ends. The flat edge sits on the bottom of the box, with a centre hole.
function ProtractorBody({ width, height }: { width: number; height: number }) {
  const radius = width / 2;
  const cy = height / 2; // The flat edge runs through (0, cy), and the arc rises above it.
  const ticks = [];
  const labels = [];
  for (let deg = 0; deg <= 180; deg++) {
    // Angle 0 is the right end of the flat edge, 180 the left. Screen y grows downwards, hence the minus.
    const rad = (deg * Math.PI) / 180;
    const outer = { x: Math.cos(rad) * radius, y: cy - Math.sin(rad) * radius };
    const len = deg % 10 === 0 ? 130 : deg % 5 === 0 ? 80 : 40;
    const inner = { x: Math.cos(rad) * (radius - len), y: cy - Math.sin(rad) * (radius - len) };
    ticks.push(
      <line key={deg} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} stroke="#2b2f36" strokeWidth={deg % 10 === 0 ? 4 : 2} />,
    );
    if (deg % 10 === 0) {
      const lr = radius - 190;
      labels.push(
        <text key={'l' + deg} x={Math.cos(rad) * lr} y={cy - Math.sin(rad) * lr + 14} textAnchor="middle" fontSize="36" fill="#2b2f36" fontFamily="system-ui, sans-serif">
          {deg}
        </text>,
      );
    }
  }
  return (
    <g>
      <path
        d={`M ${-radius} ${cy} A ${radius} ${radius} 0 0 1 ${radius} ${cy} Z`}
        fill="url(#placed-acrylic)"
        stroke="#8a9199"
        strokeWidth={3}
        filter="url(#placed-shadow)"
      />
      {ticks}
      {labels}
      <circle cx={0} cy={cy} r={18} fill="#ffffff" stroke="#8a9199" strokeWidth={3} />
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
        // Number lines and graph sheets are not drawn yet, so they are skipped for now.
        if (tool.kind !== 'ruler' && tool.kind !== 'protractor') return null;
        const knobY = -size.height / 2 - 70;
        return (
          <g key={tool.id} transform={`translate(${tool.x} ${tool.y}) rotate(${tool.rotation})`}>
            <g
              className="placed-tool"
              onPointerDown={(e) => begin(e, tool, 'move')}
              style={{ pointerEvents: 'auto', cursor: 'grab' }}
            >
              {tool.kind === 'ruler' ? (
                <RulerBody width={size.width} height={size.height} />
              ) : (
                <ProtractorBody width={size.width} height={size.height} />
              )}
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
