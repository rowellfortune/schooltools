// Board library: several named boards, one of them active. Pure rules plus safe storage helpers.
import { createId } from './ids';
import { createDoc, parseDoc, type Doc } from './whiteboard';

// Longest name a board may have. Longer names are cut so menus stay readable.
const MAX_NAME_LENGTH = 40;

// Storage key for the library. The v1 key held a single board and is migrated on first load.
export const LIBRARY_KEY = 'schooltools.whiteboards.v2';
const LEGACY_KEY = 'schooltools.whiteboard.v1';

// One named board with its own pages.
export interface Board {
  id: string;
  name: string;
  doc: Doc;
}

// All boards, plus the id of the one on screen.
export interface BoardLibrary {
  boards: Board[];
  activeId: string;
}

// Create a board with an empty page and the given name.
export function newBoard(name: string): Board {
  return { id: createId(), name, doc: createDoc() };
}

// Create a library holding one board, so the app always has something to show.
export function createLibrary(): BoardLibrary {
  const first = newBoard('Board 1');
  return { boards: [first], activeId: first.id };
}

// Return the board on screen. Falls back to the first board if the id is stale.
export function activeBoard(library: BoardLibrary): Board {
  return library.boards.find((b) => b.id === library.activeId) ?? library.boards[0];
}

// Pick the next free "Board N" name, one above the highest number already used.
export function nextBoardName(library: BoardLibrary): string {
  let highest = 0;
  for (const board of library.boards) {
    const match = /^Board (\d+)$/.exec(board.name);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `Board ${highest + 1}`;
}

// Add a new board and make it the active one.
export function addBoard(library: BoardLibrary): BoardLibrary {
  const board = newBoard(nextBoardName(library));
  return { boards: [...library.boards, board], activeId: board.id };
}

// Make another board active. Unknown ids are ignored.
export function selectBoard(library: BoardLibrary, id: string): BoardLibrary {
  if (!library.boards.some((b) => b.id === id)) return library;
  return { ...library, activeId: id };
}

// Rename a board. Blank names are ignored and long names are cut.
export function renameBoard(library: BoardLibrary, id: string, name: string): BoardLibrary {
  const clean = name.trim().slice(0, MAX_NAME_LENGTH);
  if (clean === '') return library;
  return { ...library, boards: library.boards.map((b) => (b.id === id ? { ...b, name: clean } : b)) };
}

// Delete a board. The last board is cleared instead, so the library never becomes empty.
// If the active board is deleted, the board that took its place becomes active.
export function deleteBoard(library: BoardLibrary, id: string): BoardLibrary {
  if (library.boards.length === 1) {
    const only = library.boards[0];
    return { boards: [{ ...only, doc: createDoc() }], activeId: only.id };
  }

  const index = library.boards.findIndex((b) => b.id === id);
  if (index === -1) return library;

  const boards = library.boards.filter((b) => b.id !== id);
  const activeId =
    id === library.activeId ? boards[Math.min(index, boards.length - 1)].id : library.activeId;
  return { boards, activeId };
}

// Store the document on screen into the active board. Returns the same library if nothing changed.
export function setActiveDoc(library: BoardLibrary, doc: Doc): BoardLibrary {
  const active = activeBoard(library);
  if (active.doc === doc) return library;
  return {
    ...library,
    boards: library.boards.map((b) => (b.id === active.id ? { ...b, doc } : b)),
  };
}

// Check a saved library and rebuild it. Returns null when the text is missing or unusable.
export function parseLibrary(raw: string | null): BoardLibrary | null {
  if (!raw) return null;

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;

  const candidate = value as { boards?: unknown; activeId?: unknown };
  if (!Array.isArray(candidate.boards) || candidate.boards.length === 0) return null;

  // Keep only boards whose document still parses. A single bad board must not lose the rest.
  const boards: Board[] = [];
  for (const entry of candidate.boards) {
    if (typeof entry !== 'object' || entry === null) continue;
    const board = entry as { id?: unknown; name?: unknown; doc?: unknown };
    if (typeof board.id !== 'string' || typeof board.name !== 'string') continue;
    const doc = parseDoc(JSON.stringify(board.doc ?? null));
    if (doc) boards.push({ id: board.id, name: board.name, doc });
  }
  if (boards.length === 0) return null;

  const activeId =
    typeof candidate.activeId === 'string' && boards.some((b) => b.id === candidate.activeId)
      ? candidate.activeId
      : boards[0].id;
  return { boards, activeId };
}

// Turn a single-board save from the old format into a library with one board.
export function migrateLegacy(raw: string | null): BoardLibrary | null {
  const doc = parseDoc(raw);
  if (!doc) return null;
  const board: Board = { id: createId(), name: 'Board 1', doc };
  return { boards: [board], activeId: board.id };
}

// Load the library from local storage, migrating the old single-board save if needed.
// Any storage failure falls back to a fresh library, so the app always opens.
export function loadLibrary(): BoardLibrary {
  try {
    return (
      parseLibrary(localStorage.getItem(LIBRARY_KEY)) ??
      migrateLegacy(localStorage.getItem(LEGACY_KEY)) ??
      createLibrary()
    );
  } catch {
    return createLibrary();
  }
}

// Save the library to local storage. A full or blocked store must not break drawing.
export function saveLibrary(library: BoardLibrary): void {
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
  } catch (error) {
    console.warn('whiteboard: could not save boards', error);
  }
}
