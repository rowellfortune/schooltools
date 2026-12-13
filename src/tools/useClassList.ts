// Shared class list for the name picker and group maker. It is kept in one place for the whole page,
// and saved on this device, so it survives a reload.
import { useSyncExternalStore } from 'react';

// Where the class list is kept in localStorage.
const STORAGE_KEY = 'schooltools.classList';

// The list in memory. It stays null until the first read, which loads it from storage.
let current: string | null = null;

// Functions to call when the list changes, so every panel using it re-renders.
const listeners = new Set<() => void>();

// Read the saved list, or an empty string when nothing is saved or storage is unavailable.
function loadClassList(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

// Return the current list, loading it from storage the first time.
function getSnapshot(): string {
  if (current === null) current = loadClassList();
  return current;
}

// Register a listener and return the function that removes it again.
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Store a new list, save it, and tell every panel that uses it.
function setClassList(text: string): void {
  current = text;
  try {
    window.localStorage.setItem(STORAGE_KEY, text);
  } catch {
    /* Storage is full or blocked. The list still works in memory for this session. */
  }
  listeners.forEach((listener) => listener());
}

// The class list text, and a setter that updates it for every panel.
export function useClassList(): [string, (text: string) => void] {
  const text = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return [text, setClassList];
}
