"use client";

import { useState } from "react";
import { isAxisGraph, type DrawingEngine, type GridType } from "@/engine";
import { ColorPicker } from "@/features/color/ColorControls";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { card, heading, Switch, useClickPanel } from "@/features/ui/kit";
import { Collapsible, Floating } from "@/features/ui/motion";
import { SliderField } from "@/features/ui/SliderField";

/** Path data for each grid type's picture, on a 40 × 30 card. */
const ICONS: Record<GridType, string> = {
  dots: [6, 15, 24].flatMap((y) => [8, 16, 24, 32].map((x) => `M${x} ${y}h0`)).join(""),
  horizontal: "M5 6H35M5 12H35M5 18H35M5 24H35",
  vertical: "M8 4V26M16 4V26M24 4V26M32 4V26",
  box: "M5 9H35M5 15H35M5 21H35M11 3V27M20 3V27M29 3V27",
  graph: "M5 8H35M5 22H35M12 3V27M28 3V27M5 15H35M20 3V27",
  radial: "M20 3a12 12 0 1 0 .1 0M20 9a6 6 0 1 0 .1 0M5 15H35M20 1V29",
  triangle: "M5 7H35M5 23H35M5 15H35M8 27L22 3M18 27L32 3M32 27L18 3M22 27L8 3",
  isometric: "M10 3V27M20 3V27M30 3V27M5 9L35 27M5 21L35 3M5 3l30 18M5 27l30-18",
};

const LABELS: [GridType, string][] = [
  ["dots", "Dotted"], ["horizontal", "Horizontal"], ["vertical", "Vertical"], ["box", "Box"],
  ["graph", "Graph"], ["radial", "Radial"], ["triangle", "Triangle"], ["isometric", "Isometric"],
];

export function GridPanel({ engine }: { engine: DrawingEngine }) {
  const { grid, showGrid, snapToGrid } = useEngineState(engine);
  const color = useClickPanel();
  const [trigger, setTrigger] = useState<HTMLDivElement | null>(null);
  const axes = isAxisGraph(grid);

  return (
    <div className="flex flex-col gap-5 px-2 py-1">
      <div className="flex flex-col gap-3">
        <Switch label="Show grid" checked={showGrid} onChange={() => engine.toggleGrid()} />
        <Switch label="Snap to grid" checked={snapToGrid} onChange={() => engine.toggleSnap()} />
      </div>

      <div>
        <p className={`${heading} mb-2`}>Type</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-2">
          {LABELS.map(([type, label]) => (
            <button key={type} type="button" aria-pressed={grid.type === type}
              onClick={() => {
                engine.setGrid({ type });
                if (!showGrid) engine.toggleGrid();
              }}
              className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-[11px] ${
                grid.type === type ? "border-zinc-300 bg-zinc-200 text-zinc-900" : "border-zinc-200 text-zinc-500 hover:bg-zinc-100"
              }`}>
              <svg width="40" height="30" viewBox="0 0 40 30" fill="none" stroke="currentColor" aria-hidden
                strokeWidth={type === "dots" ? 2.5 : 1} strokeLinecap="round">
                <path d={ICONS[type]} />
              </svg>
              {label}
            </button>
          ))}
        </div>
      </div>

      <SliderField label="Cell size" unit="px" value={grid.size} min={4} max={200} disabled={axes}
        onChange={(size) => engine.setGrid({ size })} />

      <Collapsible open={grid.type === "graph" || grid.type === "radial"}>
        <div className="flex flex-col gap-4">
          {grid.type === "graph" && (
            <SliderField label="Bold line every" value={grid.majorEvery} min={2} max={20} disabled={axes}
              onChange={(majorEvery) => engine.setGrid({ majorEvery: Math.round(majorEvery) })} />
          )}
          <Switch label="Numbered axes" checked={grid.axis} onChange={(axis) => engine.setGrid({ axis })} />
          {axes && <p className="anim-in text-xs text-zinc-500">Spacing follows the zoom, with a bold line every 5.</p>}
        </div>
      </Collapsible>

      <Switch label="Dynamic spacing" checked={grid.dynamic || axes} disabled={axes}
        onChange={(dynamic) => engine.setGrid({ dynamic })} />

      <div ref={(node) => { color.anchor.current = node; setTrigger(node); }}>
        <button type="button" aria-expanded={color.open} onClick={() => color.setOpen((o) => !o)}
          className="flex h-10 w-full items-center justify-between rounded-xl bg-zinc-100 px-3 text-[13px] hover:bg-zinc-200">
          Grid color
          <span className="h-5 w-5 rounded-full border border-zinc-300" style={{ background: grid.color || "var(--grid-strong)" }} />
        </button>
      </div>
      <Floating anchor={trigger} open={color.open} side="left" className={card}>
        <div className="flex flex-col gap-1 p-2">
          <ColorPicker engine={engine} value={grid.color || "#9ca3af"} onChange={(next) => engine.setGrid({ color: next })} />
          <button type="button" onClick={() => engine.setGrid({ color: "" })} className="rounded-lg py-1.5 text-xs hover:bg-zinc-100">
            Use theme color
          </button>
        </div>
      </Floating>
    </div>
  );
}
