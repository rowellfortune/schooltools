// Placed measuring tools drawn over the board. Each one moves by its body and turns by its knob.
// The layer sits in the same frame as the canvas, so board units map straight onto its viewBox.
import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { PLACED_SIZES, type PlacedKind, type PlacedTool } from '../lib/whiteboard';

// Body fill for the ruler and protractor. Nearly clear, so the grid shows through,
// but not fully transparent, so a click on the body still grabs the tool.
const BODY_FILL = 'rgba(255, 255, 255, 0.06)';

// Props for the layer. onBegin, onChange and onEnd let the editor treat one drag as one undo step.
interface PlacedLayerProps {
  tools: PlacedTool[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onDelete: (id: string) => void;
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

// Transform for a placed tool. A protractor pivots on its centre hole, which sits on the flat edge
// at the middle of its box. Its stored x and y are that hole, so the body is shifted up before turning.
// A ruler pivots on its own centre, so its transform stays as before.
function toolTransform(tool: PlacedTool, height: number): string {
  const shift = tool.kind === 'protractor' ? -height / 2 : 0;
  return `translate(${tool.x} ${tool.y}) rotate(${tool.rotation}) translate(0 ${shift})`;
}

// Keep a value inside a range, so a tool cannot be dragged off the board.
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Ruler body in the Scribbler style: a cream strip, fine millimetre ticks along the top,
// bold navy centimetre numbers, round grips at each end and a centre grip pill.
// The ruler is drawn centred on (0, 0), so the group transform places and turns it.
function RulerBody({ width, height }: { width: number; height: number }) {
  const left = -width / 2;
  const top = -height / 2;
  const ink = '#23336b';
  const ticks = [];
  // One tick per millimetre. 100 board units make a centimetre, so one millimetre is 10 units.
  for (let mm = 0; mm <= width / 10; mm++) {
    const x = left + mm * 10;
    const len = mm % 10 === 0 ? 70 : mm % 5 === 0 ? 45 : 22;
    ticks.push(
      <line key={mm} x1={x} x2={x} y1={top + 18} y2={top + 18 + len} stroke={ink} strokeWidth={mm % 10 === 0 ? 4 : 1.6} />,
    );
  }
  // Centimetre numbers, under the long ticks.
  const labels = [];
  for (let cm = 0; cm <= width / 100; cm++) {
    labels.push(
      <text key={cm} x={left + cm * 100} y={top + 122} textAnchor="middle" fontSize="40" fontWeight="700" fill={ink} fontFamily="system-ui, sans-serif">
        {cm}
      </text>,
    );
  }
  const gripY = 60;
  return (
    <g>
      <rect
        x={left}
        y={top}
        width={width}
        height={height}
        rx={6}
        fill={BODY_FILL}
        stroke="#e7b55a"
        strokeWidth={3}
      />
      {ticks}
      {labels}
      {/* End grips: rings on the left and right edges, level with the centre pill. */}
      <circle cx={left} cy={gripY} r={9} fill="#ffffff" stroke="#f0a02a" strokeWidth={3} />
      <circle cx={-left} cy={gripY} r={9} fill="#ffffff" stroke="#f0a02a" strokeWidth={3} />
      {/* Centre grip pill with three dots. */}
      <rect x={-44} y={gripY - 12} width={88} height={24} rx={12} fill="#ffffff" stroke="#f0a02a" strokeWidth={2} />
      {[-12, 0, 12].map((dx) => (
        <circle key={dx} cx={dx} cy={gripY} r={2.5} fill="#b9bfd0" />
      ))}
    </g>
  );
}

// Protractor body in the reference style: a cream half-disc with a navy outline, an outer scale
// (0 on the left, 180 on the right), a smaller inner scale running the other way, a centre pill and a
// crosshair on the centre hole at the flat edge. Drawn centred on (0, 0), so the group transform places and turns it.
function ProtractorBody({ width, height }: { width: number; height: number }) {
  const radius = width / 2; // Outer arc radius, in board units.
  const innerRadius = radius * 0.66; // Inner arc, where the inner scale starts.
  const cy = height / 2; // The flat edge runs through (0, cy), and the arcs rise above it.
  const ink = '#2a4a86';
  const ticks = [];
  const labels = [];
  for (let deg = 0; deg <= 180; deg++) {
    // deg counts from the right end of the flat edge. Screen y grows downwards, hence the minus.
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    // Outer scale ticks run inward from the outer arc, reading 0 on the left.
    const outerLen = deg % 10 === 0 ? 70 : deg % 5 === 0 ? 44 : 22;
    ticks.push(
      <line key={'o' + deg} x1={cos * radius} y1={cy - sin * radius} x2={cos * (radius - outerLen)} y2={cy - sin * (radius - outerLen)} stroke={ink} strokeWidth={deg % 10 === 0 ? 3 : 1.5} />,
    );
    // Inner scale ticks run inward from the inner arc, reading 0 on the right.
    const innerLen = deg % 10 === 0 ? 50 : deg % 5 === 0 ? 30 : 16;
    ticks.push(
      <line key={'i' + deg} x1={cos * innerRadius} y1={cy - sin * innerRadius} x2={cos * (innerRadius - innerLen)} y2={cy - sin * (innerRadius - innerLen)} stroke={ink} strokeWidth={deg % 10 === 0 ? 2.5 : 1.2} />,
    );
    if (deg % 10 === 0) {
      const outerR = radius - 120;
      labels.push(
        <text key={'ol' + deg} x={cos * outerR} y={cy - sin * outerR + 14} textAnchor="middle" fontSize="40" fontWeight="700" fill={ink} fontFamily="system-ui, sans-serif">
          {180 - deg}
        </text>,
      );
      const innerR = innerRadius - 92;
      labels.push(
        <text key={'il' + deg} x={cos * innerR} y={cy - sin * innerR + 9} textAnchor="middle" fontSize="26" fill={ink} fontFamily="system-ui, sans-serif">
          {deg}
        </text>,
      );
    }
  }
  return (
    <g>
      {/* Outer half-disc: the body with its navy outline. */}
      <path
        d={`M ${-radius} ${cy} A ${radius} ${radius} 0 0 1 ${radius} ${cy} Z`}
        fill={BODY_FILL}
        stroke={ink}
        strokeWidth={4}
      />
      {/* Inner half-disc: the second scale sits inside it. */}
      <path
        d={`M ${-innerRadius} ${cy} A ${innerRadius} ${innerRadius} 0 0 1 ${innerRadius} ${cy} Z`}
        fill={BODY_FILL}
        stroke={ink}
        strokeWidth={3}
      />
      {ticks}
      {labels}
      {/* Centre pill above the hole, with three dots like the ruler's grip. */}
      <rect x={-65} y={cy - 150} width={130} height={42} rx={21} fill="#ffffff" stroke={ink} strokeWidth={2.5} />
      {[-18, 0, 18].map((dx) => (
        <circle key={dx} cx={dx} cy={cy - 129} r={3.5} fill="#9aa8c7" />
      ))}
      {/* Centre hole: a ring with a crosshair, on the flat edge. */}
      <circle cx={0} cy={cy} r={16} fill="#ffffff" stroke={ink} strokeWidth={3} />
      <line x1={0} y1={cy - 30} x2={0} y2={cy + 30} stroke={ink} strokeWidth={2} />
      <line x1={-30} y1={cy} x2={30} y2={cy} stroke={ink} strokeWidth={2} />
    </g>
  );
}

// Selection frame around a tool: a dashed amber outline, corner rings for a protractor,
// and a red delete badge outside the tool. Shown only while the tool is selected.
function SelectionFrame({ kind, width, height, onDelete }: { kind: PlacedKind; width: number; height: number; onDelete: () => void }) {
  const radius = width / 2;
  const cy = height / 2;
  // Badge sits just outside the tool's top-left corner, so it never covers the scale.
  const badge = kind === 'ruler' ? { x: -width / 2 - 36, y: -height / 2 - 30 } : { x: -radius * 0.92 - 40, y: -40 };
  const dash = { stroke: '#f0a02a', strokeWidth: 4, strokeDasharray: '10 8', fill: 'none', pointerEvents: 'none' as const };
  return (
    <g>
      {kind === 'ruler' ? (
        <rect x={-width / 2 - 4} y={-height / 2 - 4} width={width + 8} height={height + 8} rx={8} {...dash} />
      ) : (
        <path d={`M ${-radius - 4} ${cy} A ${radius + 4} ${radius + 4} 0 0 1 ${radius + 4} ${cy} Z`} {...dash} />
      )}
      {kind === 'protractor' &&
        [-radius, radius].map((x) => (
          <g key={x} style={{ pointerEvents: 'none' }}>
            <circle cx={x} cy={cy} r={22} fill="#ffffff" stroke="#f0a02a" strokeWidth={3} />
            <circle cx={x} cy={cy} r={12} fill="#ffffff" stroke="#f0a02a" strokeWidth={3} />
          </g>
        ))}
      <g
        role="button"
        aria-label="Delete this tool"
        onPointerDown={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        style={{ pointerEvents: 'auto', cursor: 'pointer' }}
      >
        <circle cx={badge.x} cy={badge.y} r={18} fill="#e5483b" stroke="#ffffff" strokeWidth={2} />
        <path d={`M ${badge.x - 6} ${badge.y - 6} L ${badge.x + 6} ${badge.y + 6} M ${badge.x + 6} ${badge.y - 6} L ${badge.x - 6} ${badge.y + 6}`} stroke="#ffffff" strokeWidth={3} strokeLinecap="round" />
      </g>
    </g>
  );
}

// Shared gradients and shadow for the tool bodies.
function Defs() {
  return (
    <defs>
      <linearGradient id="placed-cream" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fffdf6" />
        <stop offset="100%" stopColor="#fdf4df" />
      </linearGradient>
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
export function PlacedLayer({ tools, selectedId, onSelect, onDelete, boardWidth, boardHeight, onBegin, onChange, onEnd }: PlacedLayerProps) {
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
    onSelect(tool.id);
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
      // A knob below the centre (ruler) reads straight down as no turn, so the offset flips with it.
      const offset = tool.kind === 'ruler' ? -90 : 90;
      const angle = (Math.atan2(p.y - tool.y, p.x - tool.x) * 180) / Math.PI + offset;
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
        const dir = tool.kind === 'ruler' ? 1 : -1; // Ruler knob hangs below, protractor knob sits above.
        const edgeY = (dir * size.height) / 2;
        const knobY = dir * (size.height / 2 + 70);
        return (
          <g key={tool.id} transform={toolTransform(tool, size.height)}>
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
            {selectedId === tool.id && (
              <SelectionFrame kind={tool.kind} width={size.width} height={size.height} onDelete={() => onDelete(tool.id)} />
            )}
            <g
              className="placed-knob"
              onPointerDown={(e) => begin(e, tool, 'turn')}
              style={{ pointerEvents: 'auto', cursor: 'alias' }}
            >
              <line x1={0} y1={edgeY} x2={0} y2={knobY} stroke={tool.kind === 'ruler' ? '#f0a02a' : '#005e61'} strokeWidth={4} />
              <circle cx={0} cy={knobY} r={13} fill={tool.kind === 'ruler' ? '#f0a02a' : '#005e61'} stroke="#ffffff" strokeWidth={3} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
