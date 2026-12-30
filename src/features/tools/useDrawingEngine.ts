"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DrawingEngine, type EngineState } from "@/engine";
import { documentKey, updateBoard } from "@/features/boards/boards";
import { readDocument, writeDocument } from "@/features/boards/storage";

/** Restores the board from the browser's database and saves it again shortly after every change. */
function useDocumentCache(engine: DrawingEngine, boardId: string) {
  useEffect(() => {
    const key = documentKey(boardId);
    let timer: ReturnType<typeof setTimeout> | null = null;
    let unsubscribe: (() => void) | null = null;
    let cancelled = false;
    let content = "";
    const save = () => {
      // Nothing is written until the saved board has been read, so it can't be overwritten.
      if (!unsubscribe) return;
      if (timer) clearTimeout(timer);
      timer = null;
      const file = engine.exportDocument();
      // Panning and zooming are saved too, but don't count as editing the board.
      const next = JSON.stringify(file.pages.map((p) => [p.name, p.layers, p.graphs]));
      if (next !== content) {
        content = next;
        updateBoard(boardId, { updatedAt: Date.now(), pages: file.pages.length });
      }
      writeDocument(key, JSON.stringify(file)).catch((error) =>
        console.warn("Could not save the drawing (storage full or blocked)", error),
      );
    };
    const start = () => {
      if (cancelled) return;
      content = JSON.stringify(engine.exportDocument().pages.map((p) => [p.name, p.layers, p.graphs]));
      unsubscribe = engine.subscribe(() => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(save, 400);
      });
    };
    readDocument(key)
      .then((saved) => {
        if (saved && !cancelled) engine.importDocument(JSON.parse(saved));
        start();
      })
      // If it can't be read, stay read-only rather than replace it with a blank board.
      .catch((error) => console.warn("Could not restore the saved drawing", error));
    window.addEventListener("pagehide", save);
    return () => {
      cancelled = true;
      if (timer) save(); // leaving for the dashboard must not lose the last change
      unsubscribe?.();
      window.removeEventListener("pagehide", save);
    };
  }, [engine, boardId]);
}

/** Creates one engine per workspace instance. The constructor has no side effects. */
export function useDrawingEngine(boardId: string): DrawingEngine {
  const [engine] = useState(() => new DrawingEngine());
  useDocumentCache(engine, boardId);
  return engine;
}

/** Subscribes a component to the engine's observable state snapshot. */
export function useEngineState(engine: DrawingEngine): EngineState {
  return useSyncExternalStore(engine.subscribe, engine.getState, engine.getState);
}
