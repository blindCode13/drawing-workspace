"use client";

import { useSyncExternalStore } from "react";
import { readDocument, removeDocument, writeDocument } from "./storage";

export interface Board {
  id: string;
  name: string;
  starred?: boolean;
  /** Times in ms; boards saved before the dashboard have none. */
  updatedAt?: number;
  openedAt?: number;
  pages?: number;
}

interface BoardIndex {
  /** The board opened last. */
  current: string;
  list: Board[];
}

const KEY = "workspace-boards";
const FIRST: BoardIndex = { current: "main", list: [{ id: "main", name: "Board 1" }] };

/** The first board keeps the original storage key, so earlier drawings carry over. */
export const documentKey = (id: string) => (id === "main" ? "workspace-document" : `workspace-document:${id}`);

let cached: { raw: string | null; index: BoardIndex } | null = null;
const listeners = new Set<() => void>();

/** The same object until storage changes, as React's external stores require. */
export function readBoards(): BoardIndex {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    if (cached?.raw !== raw) cached = { raw, index: raw ? (JSON.parse(raw) as BoardIndex) : FIRST };
    return cached.index;
  } catch {
    return FIRST;
  }
}

function write(index: BoardIndex): void {
  localStorage.setItem(KEY, JSON.stringify(index));
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener); // another tab
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

/** The boards; null until the browser's storage can be read. */
export const useBoards = (): Board[] | null => useSyncExternalStore(subscribe, () => readBoards().list, () => null);

export function updateBoard(id: string, change: Partial<Board>): void {
  const index = readBoards();
  if (!index.list.some((b) => b.id === id)) return;
  write({ ...index, list: index.list.map((b) => (b.id === id ? { ...b, ...change } : b)) });
}

export function markOpened(id: string): void {
  updateBoard(id, { openedAt: Date.now() });
  write({ ...readBoards(), current: id });
}

export function renameBoard(id: string, name: string): void {
  if (name.trim()) updateBoard(id, { name: name.trim() });
}

/** Adds a board, optionally holding a saved document, and returns its id. */
export async function createBoard(name?: string, document?: string): Promise<string> {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  if (document) await writeDocument(documentKey(id), document);
  const index = readBoards();
  const board = { id, name: name?.trim() || `Board ${index.list.length + 1}`, updatedAt: Date.now() };
  write({ ...index, list: [...index.list, board] });
  return id;
}

export async function duplicateBoard(board: Board): Promise<void> {
  const saved = await readDocument(documentKey(board.id));
  await createBoard(`${board.name} copy`, saved ?? undefined);
}

export async function deleteBoard(id: string): Promise<void> {
  await removeDocument(documentKey(id));
  const index = readBoards();
  write({ ...index, list: index.list.filter((b) => b.id !== id) });
}
