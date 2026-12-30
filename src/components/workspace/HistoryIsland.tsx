"use client";

import { Redo2, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { DrawingEngine } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { card } from "@/features/ui/kit";
import { usePresence } from "@/features/ui/motion";

const GAP = 8;

/** Where the island sits: right after the toolbar (under it when upright), else wherever it fits. */
function beside(bar: DOMRect) {
  // The island's size follows the root font size, which is smaller on phones.
  const unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  const long = 100 * unit, short = 54 * unit;
  const upright = bar.height > bar.width;
  const centered = bar.left + (bar.width - short) / 2;
  if (upright) {
    const below = bar.bottom + GAP + long <= innerHeight;
    return { left: centered, top: below ? bar.bottom + GAP : bar.top - GAP - long, upright };
  }
  const top = bar.top + (bar.height - short) / 2;
  if (bar.right + GAP + long <= innerWidth) return { left: bar.right + GAP, top, upright };
  if (bar.left - GAP - long >= 0) return { left: bar.left - GAP - long, top, upright };
  // No room on either side: above the bar, or below it at the top of the screen.
  return {
    left: bar.right - long,
    top: bar.top - GAP - short >= 0 ? bar.top - GAP - short : bar.bottom + GAP,
    upright,
  };
}

/** Undo and redo on their own island, which travels with the toolbar. */
export function HistoryIsland({ engine, show }: { engine: DrawingEngine; show: boolean }) {
  const { canUndo, canRedo } = useEngineState(engine);
  const [place, setPlace] = useState<{ left: number; top: number; upright: boolean } | null>(null);
  const presence = usePresence(show);

  // The toolbar can be dragged, docked and resized, so follow it frame by frame.
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      const bar = document.querySelector("[data-toolbar-bar]")?.getBoundingClientRect();
      if (bar && bar.width > 0) {
        const next = beside(bar);
        setPlace((old) =>
          old && old.left === next.left && old.top === next.top && old.upright === next.upright ? old : next,
        );
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!presence.mounted || !place) return null;
  const button = "flex h-10 w-10 items-center justify-center rounded-xl hover:bg-zinc-100 disabled:opacity-30";
  return (
    <div data-toolbar-ui data-history className={`${presence.motion} fixed z-30 flex gap-1 p-1.5 ${place.upright ? "flex-col" : ""} ${card}`}
      style={{ left: place.left, top: place.top }}>
      <button type="button" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={() => engine.undo()} className={button}><Undo2 size={19} /></button>
      <button type="button" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={() => engine.redo()} className={button}><Redo2 size={19} /></button>
    </div>
  );
}
