// Icon set for the whiteboard toolbar. Simple outline icons drawn with SVG strokes.
import type { ReactNode } from 'react';

// Every icon the toolbar can show.
export type IconName =
  | 'undo' | 'redo' | 'pen' | 'marker' | 'eraser' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'text' | 'move' | 'calc' | 'boards' | 'compass' | 'timer' | 'ruler' | 'protractor' | 'numberLine' | 'graph'
  | 'chevronLeft' | 'chevronRight' | 'plus' | 'trash' | 'download' | 'more' | 'tools' | 'dice' | 'groups' | 'percent' | 'page';

// The drawing for each icon, in a 24 by 24 box.
const PATHS: Record<IconName, ReactNode> = {
  undo: (<><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>),
  redo: (<><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></>),
  pen: (<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>),
  marker: (<><path d="M9 11l-6 6v3h9l3-3" /><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" /></>),
  eraser: (<><path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l9.6-9.6a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L13 21" /><path d="M22 21H7" /></>),
  line: (<path d="M5 19 19 5" />),
  arrow: (<><path d="M5 19 19 5" /><path d="M9 5h10v10" /></>),
  rect: (<rect x="4" y="5" width="16" height="14" rx="1" />),
  ellipse: (<ellipse cx="12" cy="12" rx="9" ry="7" />),
  text: (<><path d="M4 7V4h16v3" /><path d="M12 4v16" /><path d="M9 20h6" /></>),
  boards: (<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>),
  compass: (<><path d="M12 3v3" /><path d="M12 6 6 20" /><path d="M12 6l5 14" /><circle cx="12" cy="4" r="1" /></>),
  timer: (<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></>),
  ruler: (<><rect x="2" y="8" width="20" height="8" rx="1" /><path d="M6 8v3M10 8v2M14 8v3M18 8v2" /></>),
  protractor: (<><path d="M2 18h20" /><path d="M2 18a10 10 0 0 1 20 0" /><path d="M12 18l4-7" /></>),
  numberLine: (<><path d="M2 12h20" /><path d="M6 9v6M12 9v6M18 9v6" /></>),
  graph: (<><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></>),
  calc: (<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8" /><path d="M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" /></>),
  move: (<><path d="M12 3v18" /><path d="M3 12h18" /><path d="m9 6 3-3 3 3" /><path d="m9 18 3 3 3-3" /><path d="m6 9-3 3 3 3" /><path d="m18 9 3 3-3 3" /></>),
  chevronLeft: (<path d="m15 18-6-6 6-6" />),
  chevronRight: (<path d="m9 18 6-6-6-6" />),
  plus: (<path d="M12 5v14M5 12h14" />),
  trash: (<><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M6 6l1 14h10l1-14" /></>),
  download: (<><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></>),
  tools: (<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" />),
  dice: (<><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8" cy="8" r="1.3" /><circle cx="16" cy="16" r="1.3" /><circle cx="12" cy="12" r="1.3" /></>),
  groups: (<><circle cx="8" cy="8" r="3" /><circle cx="16" cy="8" r="3" /><path d="M3 20c0-3 2.2-5 5-5s5 2 5 5M11 20c0-3 2.2-5 5-5s5 2 5 5" /></>),
  percent: (<><path d="M19 5 5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></>),
  page: (<><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M8 13h8M8 17h8" /></>),
  more: (<><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>),
};

// Draw one icon. It is decorative: the button around it carries the accessible name.
export default function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
