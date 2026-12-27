"use client";

import { Redo2, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { DrawingEngine } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { card } from "@/features/ui/kit";
import { usePresence } from "@/features/ui/motion";

const LONG = 100;
const SHORT = 54;
const GAP = 8;

/** Where the island sits: right after the toolbar, or under it when the toolbar stands upright. */
function beside(bar: DOMRect, right: number) {
  const upright = bar.height > bar.width;
  if (upright) {
    const below = bar.bottom + GAP + LONG <= innerHeight;
    return { left: bar.left + (bar.width - SHORT) / 2, top: below ? bar.bottom + GAP : bar.top - GAP - LONG, upright };
  }
  const after = bar.right + GAP + LONG <= right;
  return { left: after ? bar.right + GAP : bar.left - GAP - LONG, top: bar.top + (bar.height - SHORT) / 2, upright };
}

/** Undo and redo on their own island, which travels with the toolbar. */
export function HistoryIsland({ engine, show, covered }: { engine: DrawingEngine; show: boolean; covered: number }) {
  const { canUndo, canRedo } = useEngineState(engine);
  const [place, setPlace] = useState<{ left: number; top: number; upright: boolean } | null>(null);
  const presence = usePresence(show);

  // The toolbar can be dragged, docked and resized, so follow it frame by frame.
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      const bar = document.querySelector("[data-toolbar-bar]")?.getBoundingClientRect();
      if (bar && bar.width > 0) {
        const next = beside(bar, innerWidth - covered);
        setPlace((old) =>
          old && old.left === next.left && old.top === next.top && old.upright === next.upright ? old : next,
        );
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [covered]);

  if (!presence.mounted || !place) return null;
  const button = "flex h-10 w-10 items-center justify-center rounded-xl hover:bg-zinc-100 disabled:opacity-30";
  return (
    <div data-toolbar-ui className={`${presence.motion} fixed z-30 flex gap-1 p-1.5 ${place.upright ? "flex-col" : ""} ${card}`}
      style={{ left: place.left, top: place.top }}>
      <button type="button" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={() => engine.undo()} className={button}><Undo2 size={19} /></button>
      <button type="button" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={() => engine.redo()} className={button}><Redo2 size={19} /></button>
    </div>
  );
}
