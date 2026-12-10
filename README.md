# School Tools

A browser whiteboard for students, with a floating timer. Everything runs in the browser, so there is no backend and no account.

## Features

- **Whiteboard:** several named boards, each with pages. Includes pen, highlighter, eraser, shapes, text, and paper styles (grid, lined, black, and chalk). Also includes geometry templates (ruler, protractor, number line, compass, and graph sheet), undo and redo, and PNG or JSON export.
- **Floating timer:** a countdown or stopwatch on every screen. A chime plays when a countdown ends.
- **Full window:** the app fills the browser window. Use More, then Full screen, for a larger board.

## Getting started

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the URL Vite prints, usually `http://localhost:5173`.

## Scripts

| Command             | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Start the dev server with hot reload.               |
| `npm test`          | Run the unit tests for the pure logic.              |
| `npm run typecheck` | Check TypeScript types without building.            |
| `npm run build`     | Type-check, then produce a static build in `dist/`. |
| `npm run preview`   | Serve the production build locally.                 |

## Project layout

```
src/
  App.tsx             Shell: whiteboard and floating timer
  main.tsx            Entry point
  styles.css          Global styles
  lib/                Pure logic with no React (tested)
    whiteboard.ts     Pages, items, undo history, hit testing
    boards.ts         Board library and saved storage
    tools.ts          Geometry templates
    timer.ts          Timer step and time formatting
    chime.ts          End-of-countdown sound
    ids.ts            Id generation
  tools/              React components
    Whiteboard.tsx    Toolbar and drawing canvas
    whiteboardPaint.ts Canvas drawing
    Icon.tsx          Toolbar icons
    FloatingTimer.tsx Floating timer panel
```

Keep logic in `src/lib` and UI in `src/tools`. That split makes each rule testable without a browser.

## Data and privacy

Boards are saved in this browser's local storage only. Nothing is sent to a server. Clearing site data removes your boards, so use Export board to keep a copy.
