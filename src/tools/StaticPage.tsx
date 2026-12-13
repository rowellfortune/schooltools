// A page in the scroll column that is not the active page. It shows a picture of the page and takes no drawing input.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { PAPER_STYLES, pageSize, type Page } from '../lib/whiteboard';
import { paintPage } from './whiteboardPaint';

// Props for one read-only page: its content, its folio number and what a click does.
interface StaticPageProps {
  page: Page;
  number: number;
  onActivate: () => void;
}

// Paint the page into its own canvas. A click or Enter on the frame makes it the active page.
export function StaticPage({ page, number, onActivate }: StaticPageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = pageSize(page);
  const isPortrait = size.height > size.width;

  // Repaint only when this page object changes. Untouched pages keep their identity, so they skip the work.
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) paintPage(ctx, page, null);
  }, [page]);

  // Keyboard users get the same action as a click: Enter or Space opens the page.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate();
    }
  };

  return (
    <div
      className="book-page book-page--static"
      data-paper={PAPER_STYLES[page.paper].dark ? 'dark' : 'light'}
      role="button"
      tabIndex={0}
      aria-label={`Open page ${number}`}
      onClick={onActivate}
      onKeyDown={onKeyDown}
    >
      <canvas
        ref={canvasRef}
        className="wb-canvas"
        width={size.width}
        height={size.height}
        aria-hidden="true"
        style={{
          aspectRatio: `${size.width} / ${size.height}`,
          ...(isPortrait ? { height: '75vh', width: 'auto', maxWidth: '100%' } : {}),
        }}
      />
      <span className="book-page__number" aria-hidden="true">{number}</span>
    </div>
  );
}
