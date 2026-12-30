"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import type { DrawingEngine } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { card } from "@/features/ui/kit";

const ZOOM_STEPS = [0.05, 0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32];

/** Object count and zoom. */
export function ZoomIsland({ engine, className, compact }: {
  engine: DrawingEngine; className: string;
  /** Phones drop the object count. */
  compact: boolean;
}) {
  const state = useEngineState(engine);
  const [draft, setDraft] = useState<string | null>(null);
  const percent = Math.round(state.zoom * 100);

  const step = (direction: 1 | -1) => {
    const next =
      direction > 0
        ? ZOOM_STEPS.find((z) => z > state.zoom * 1.001)
        : [...ZOOM_STEPS].reverse().find((z) => z < state.zoom * 0.999);
    // Past the usual steps (graph grids with axes), double or halve.
    engine.setZoom(next ?? state.zoom * (direction > 0 ? 2 : 0.5));
  };
  const apply = () => {
    if (draft !== null) engine.setZoom(Number.parseFloat(draft) / 100);
    setDraft(null);
  };
  const button = "flex h-8 w-8 items-center justify-center rounded-xl hover:bg-zinc-100";

  return (
    <div data-dock="zoom" className={`anim-in z-20 ${className} flex h-11 items-center gap-1 px-1.5 text-[13px] ${card}`}>
        {!compact && <span className="px-2 tabular-nums text-zinc-500">{state.objectCount} objects</span>}
        <button type="button" title="Zoom out" aria-label="Zoom out" onClick={() => step(-1)} className={button}>
          <Minus size={16} />
        </button>
        <input
          type="text"
          inputMode="decimal"
          aria-label="Zoom percentage"
          value={draft ?? (percent >= 100000 || percent < 1 ? `${(state.zoom * 100).toExponential(1)}%` : `${percent}%`)}
          onFocus={(e) => {
            setDraft(String(percent || state.zoom * 100));
            const input = e.currentTarget;
            requestAnimationFrame(() => input.select());
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={apply}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className={`${compact ? "w-14" : "w-20"} h-8 rounded-xl bg-zinc-100 text-center font-medium tabular-nums outline-none focus:ring-2 focus:ring-zinc-400`}
        />
        <button type="button" title="Zoom in" aria-label="Zoom in" onClick={() => step(1)} className={button}>
          <Plus size={16} />
        </button>
    </div>
  );
}
