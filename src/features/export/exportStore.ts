"use client";

import { useSyncExternalStore } from "react";

export type ExportRequest =
  | { scope: "board" }
  | { scope: "page"; pageId: string }
  | { scope: "objects"; ids: string[] };

let request: ExportRequest | null = null;
const listeners = new Set<() => void>();

function set(next: ExportRequest | null) {
  request = next;
  for (const listener of listeners) listener();
}

export const openExport = (next: ExportRequest) => set(next);
export const closeExport = () => set(null);
export const useExportRequest = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => request,
    () => null,
  );
