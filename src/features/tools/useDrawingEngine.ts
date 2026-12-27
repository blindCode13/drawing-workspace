"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DrawingEngine, type EngineState } from "@/engine";
import { documentKey, readBoards } from "@/features/boards/boards";
import { readDocument, writeDocument } from "@/features/boards/storage";

/** Restores the board from the browser's database and saves it again shortly after every change. */
function useDocumentCache(engine: DrawingEngine) {
  useEffect(() => {
    // Read once: switching boards reloads the page.
    const key = documentKey(readBoards().current);
    let timer: ReturnType<typeof setTimeout> | null = null;
    let unsubscribe: (() => void) | null = null;
    let cancelled = false;
    const save = () => {
      // Nothing is written until the saved board has been read, so it can't be overwritten.
      if (!unsubscribe) return;
      writeDocument(key, JSON.stringify(engine.exportDocument())).catch((error) =>
        console.warn("Could not save the drawing (storage full or blocked)", error),
      );
    };
    const start = () => {
      if (cancelled) return;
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
      if (timer) clearTimeout(timer);
      unsubscribe?.();
      window.removeEventListener("pagehide", save);
    };
  }, [engine]);
}

/** Creates one engine per workspace instance. The constructor has no side effects. */
export function useDrawingEngine(): DrawingEngine {
  const [engine] = useState(() => new DrawingEngine());
  useDocumentCache(engine);
  return engine;
}

/** Subscribes a component to the engine's observable state snapshot. */
export function useEngineState(engine: DrawingEngine): EngineState {
  return useSyncExternalStore(engine.subscribe, engine.getState, engine.getState);
}
