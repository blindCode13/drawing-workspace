"use client";

import { removeDocument, writeDocument } from "./storage";

export interface Board {
  id: string;
  name: string;
}

interface BoardIndex {
  current: string;
  list: Board[];
}

const KEY = "workspace-boards";
const FIRST: BoardIndex = { current: "main", list: [{ id: "main", name: "Board 1" }] };

/** The first board keeps the original storage key, so earlier drawings carry over. */
export const documentKey = (id: string) => (id === "main" ? "workspace-document" : `workspace-document:${id}`);

export function readBoards(): BoardIndex {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") ?? FIRST;
  } catch {
    return FIRST;
  }
}

/**
 * Saves the new board list and reloads, which gives the next board a clean engine and history.
 * The open board is saved by the cache as the page unloads.
 */
function commit(index: BoardIndex): void {
  localStorage.setItem(KEY, JSON.stringify(index));
  location.reload();
}

export function openBoard(id: string): void {
  commit({ ...readBoards(), current: id });
}

export async function createBoard(copy?: string, title?: string): Promise<void> {
  const { list, current } = readBoards();
  const id = Date.now().toString(36);
  const source = list.find((b) => b.id === current)?.name;
  if (copy) await writeDocument(documentKey(id), copy);
  const name = title ?? (copy ? `${source} copy` : `Board ${list.length + 1}`);
  commit({ current: id, list: [...list, { id, name }] });
}

export function renameBoard(name: string): void {
  const index = readBoards();
  index.list = index.list.map((b) => (b.id === index.current ? { ...b, name } : b));
  localStorage.setItem(KEY, JSON.stringify(index));
}

export async function deleteCurrentBoard(): Promise<void> {
  const { list, current } = readBoards();
  const rest = list.filter((b) => b.id !== current);
  if (rest.length === 0) return;
  await removeDocument(documentKey(current));
  commit({ current: rest[0].id, list: rest });
}
