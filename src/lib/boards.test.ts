// Unit tests for the board library: add, select, rename, delete, saving and migration.
import { describe, expect, it } from 'vitest';
import {
  activeBoard,
  addBoard,
  createLibrary,
  deleteBoard,
  migrateLegacy,
  nextBoardName,
  parseLibrary,
  renameBoard,
  selectBoard,
  setActiveDoc,
} from './boards';
import { addPage, createDoc } from './whiteboard';

describe('board library', () => {
  // A new library always starts with one active board.
  it('starts with one active board', () => {
    const lib = createLibrary();
    expect(lib.boards).toHaveLength(1);
    expect(activeBoard(lib).name).toBe('Board 1');
  });

  // Adding a board makes it active and gives it the next number.
  it('adds a board and makes it active', () => {
    const lib = addBoard(createLibrary());
    expect(lib.boards).toHaveLength(2);
    expect(activeBoard(lib).name).toBe('Board 2');
  });

  // After a deletion, the next name must not reuse a number that is still taken.
  it('picks the next free number after deletions', () => {
    let lib = addBoard(addBoard(createLibrary()));
    lib = deleteBoard(lib, lib.boards[0].id);
    expect(nextBoardName(lib)).toBe('Board 4');
  });

  // Each board keeps its own pages: editing one must not change the other.
  it('keeps pages separate between boards', () => {
    let lib = addBoard(createLibrary());
    const firstId = lib.boards[0].id;
    lib = setActiveDoc(lib, addPage(activeBoard(lib).doc));
    lib = selectBoard(lib, firstId);
    expect(activeBoard(lib).doc.pages).toHaveLength(1);
  });

  // Renaming trims the name and ignores blanks.
  it('renames a board and ignores blank names', () => {
    const lib = createLibrary();
    const id = lib.boards[0].id;
    expect(renameBoard(lib, id, '  Maths  ').boards[0].name).toBe('Maths');
    expect(renameBoard(lib, id, '   ')).toBe(lib);
  });

  // Deleting the active board should move the selection to a neighbour, not leave it dangling.
  it('moves the selection to a neighbour when the active board is deleted', () => {
    let lib = addBoard(addBoard(createLibrary()));
    const middleId = lib.boards[1].id;
    lib = selectBoard(lib, middleId);
    lib = deleteBoard(lib, middleId);
    expect(lib.boards).toHaveLength(2);
    expect(lib.boards.some((b) => b.id === lib.activeId)).toBe(true);
  });

  // The last board is cleared, not removed, so there is always something to draw on.
  it('clears instead of deleting the last board', () => {
    const lib = createLibrary();
    const after = deleteBoard(lib, lib.boards[0].id);
    expect(after.boards).toHaveLength(1);
    expect(activeBoard(after).doc.pages).toHaveLength(1);
    expect(activeBoard(after).doc.pages[0].items).toHaveLength(0);
  });

  // Saving and loading must round-trip every board and the active choice.
  it('round-trips a saved library', () => {
    let lib = addBoard(createLibrary());
    lib = renameBoard(lib, lib.boards[0].id, 'Science');
    const parsed = parseLibrary(JSON.stringify(lib));
    expect(parsed?.boards.map((b) => b.name)).toEqual(['Science', 'Board 2']);
    expect(parsed?.activeId).toBe(lib.activeId);
  });

  // Corrupt storage must return null so the app starts fresh instead of crashing.
  it('rejects corrupt saved data', () => {
    expect(parseLibrary(null)).toBeNull();
    expect(parseLibrary('nope')).toBeNull();
    expect(parseLibrary(JSON.stringify({ boards: [] }))).toBeNull();
  });

  // One broken board must not throw away the others.
  it('keeps good boards when one is corrupt', () => {
    const good = createLibrary();
    const raw = JSON.stringify({
      boards: [{ id: 'bad', name: 'Bad', doc: { pages: [] } }, ...good.boards],
      activeId: 'bad',
    });
    const parsed = parseLibrary(raw);
    expect(parsed?.boards).toHaveLength(1);
    expect(parsed?.activeId).toBe(good.boards[0].id);
  });

  // An old single-board save must open as a library with that board named Board 1.
  it('migrates an old single-board save', () => {
    const migrated = migrateLegacy(JSON.stringify(createDoc()));
    expect(migrated?.boards[0].name).toBe('Board 1');
    expect(migrateLegacy(null)).toBeNull();
  });
});
