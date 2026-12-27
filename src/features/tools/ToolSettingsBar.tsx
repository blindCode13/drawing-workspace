"use client";

import type { DrawingEngine } from "@/engine";
import { useEngineState } from "./useDrawingEngine";

const buttonClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40";

export function ToolSettingsBar({ engine }: { engine: DrawingEngine }) {
  const state = useEngineState(engine);
  const { brushSettings } = state;

  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-zinc-200 bg-zinc-50 px-4 py-2 text-sm">
      <span className="font-semibold tracking-tight">Drawing Workplace</span>

      <div className="flex items-center gap-2">
        <button type="button" className={buttonClass} disabled={!state.canUndo} onClick={() => engine.undo()}>
          Undo
        </button>
        <button type="button" className={buttonClass} disabled={!state.canRedo} onClick={() => engine.redo()}>
          Redo
        </button>
      </div>

      <span className="rounded bg-zinc-200 px-2 py-1 text-xs font-medium uppercase tracking-wide text-zinc-700">
        Monoline
      </span>

      <label className="flex items-center gap-2">
        Color
        <input
          type="color"
          value={brushSettings.color}
          onChange={(e) => engine.setBrushSettings({ color: e.target.value })}
          className="h-7 w-9 cursor-pointer rounded border border-zinc-300 bg-white p-0.5"
        />
      </label>

      <label className="flex items-center gap-2">
        Width
        <input
          type="range"
          min={1}
          max={40}
          step={1}
          value={brushSettings.width}
          onChange={(e) => engine.setBrushSettings({ width: Number(e.target.value) })}
        />
        <span className="w-6 tabular-nums">{brushSettings.width}</span>
      </label>

      <label className="flex items-center gap-2">
        Opacity
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={brushSettings.opacity}
          onChange={(e) => engine.setBrushSettings({ opacity: Number(e.target.value) })}
        />
      </label>

      <label className="flex items-center gap-2">
        Smoothing
        <input
          type="range"
          min={0}
          max={0.9}
          step={0.05}
          value={brushSettings.streamline}
          onChange={(e) => engine.setBrushSettings({ streamline: Number(e.target.value) })}
        />
      </label>

      <div className="ml-auto flex items-center gap-3 text-zinc-600">
        <span className="tabular-nums">{state.objectCount} strokes</span>
        <button type="button" className={buttonClass} onClick={() => engine.resetViewport()} title="Reset pan and zoom">
          {Math.round(state.zoom * 100)}%
        </button>
      </div>
    </header>
  );
}
