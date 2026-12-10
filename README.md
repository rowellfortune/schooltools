# School Tools

A small set of browser tools for teachers. Everything runs in the browser, so there is no backend and no account.

## Tools

- **Grade calculator**: weighted average across graded items, with a letter grade.
- **Name picker**: paste a class list and draw names at random. Names do not repeat within a round.
- **Class timer**: a countdown with pause, resume and reset.

## Getting started

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the URL Vite prints, usually `http://localhost:5173`.

## Scripts

| Command           | What it does                              |
| ----------------- | ----------------------------------------- |
| `npm run dev`     | Start the dev server with hot reload.     |
| `npm test`        | Run the unit tests for the pure logic.    |
| `npm run typecheck` | Check TypeScript types without building. |
| `npm run build`   | Type-check, then produce a static build in `dist/`. |
| `npm run preview` | Serve the production build locally.       |

## Project layout

```
src/
  App.tsx             Tab shell that switches between tools
  main.tsx            Entry point
  styles.css          Global styles
  lib/                Pure logic with no React (tested)
    grades.ts         Weighted average and letter grades
    picker.ts         Name parsing and random draws
    timer.ts          Time formatting
    lib.test.ts       Unit tests for the lib folder
  tools/              One React component per tool
    GradeCalculator.tsx
    NamePicker.tsx
    CountdownTimer.tsx
```

Keep logic in `src/lib` and UI in `src/tools`. That split makes each rule testable without a browser.

## Adding a tool

1. Write the pure logic in `src/lib/<tool>.ts` and add tests to `src/lib/lib.test.ts`.
2. Build the UI in `src/tools/<Tool>.tsx`.
3. Add a key, label and render branch in `src/App.tsx`.

## Data and privacy

Nothing leaves the browser. Grades and class lists exist only in memory and disappear on refresh. Persisting data would need a storage decision first, which this version does not make.
