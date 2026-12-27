"use client";

import type { DrawingEngine, SelectMode } from "@/engine";
import { ColorSwatches } from "./ColorSwatches";
import { BoxIcon, LassoIcon, PasteIcon, TapIcon, TrashIcon } from "./icons";
import { useEngineState } from "./useDrawingEngine";

const SELECT_MODES: { id: SelectMode; label: string; Icon: typeof TapIcon }[] = [
  { id: "tap", label: "Tap", Icon: TapIcon },
  { id: "box", label: "Box", Icon: BoxIcon },
  { id: "lasso", label: "Lasso", Icon: LassoIcon },
];

const panelClass =
  "pointer-events-auto rounded-2xl border border-zinc-200 bg-white/95 px-4 py-3 text-sm shadow-lg backdrop-blur";

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-16 text-zinc-600">{props.label}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="h-1.5 w-40 cursor-pointer accent-blue-600"
      />
      <span className="w-10 text-right tabular-nums text-zinc-500">{props.display}</span>
    </label>
  );
}

/** Contextual options for whichever tool is active. */
export function ToolOptionsPanel({ engine }: { engine: DrawingEngine }) {
  const state = useEngineState(engine);
  const { brushSettings } = state;

  if (state.activeTool === "pen") {
    return (
      <div className={`${panelClass} flex flex-col gap-3`}>
        <ColorSwatches value={brushSettings.color} onChange={(color) => engine.setBrushSettings({ color })} />

        <div className="flex items-center gap-4">
          <div className="flex flex-col gap-2">
            <Slider label="Width" value={brushSettings.width} min={1} max={40} step={1}
              display={`${brushSettings.width}px`} onChange={(width) => engine.setBrushSettings({ width })} />
            <Slider label="Opacity" value={brushSettings.opacity} min={0.1} max={1} step={0.05}
              display={`${Math.round(brushSettings.opacity * 100)}%`} onChange={(opacity) => engine.setBrushSettings({ opacity })} />
            <Slider label="Smoothing" value={brushSettings.streamline} min={0} max={0.9} step={0.05}
              display={`${Math.round((brushSettings.streamline / 0.9) * 100)}%`} onChange={(streamline) => engine.setBrushSettings({ streamline })} />
          </div>
          {/* Live brush preview */}
          <div className="flex h-24 w-24 items-center justify-center rounded-xl border border-zinc-200 bg-white">
            <div
              className="rounded-full"
              style={{
                width: Math.min(brushSettings.width, 56),
                height: Math.min(brushSettings.width, 56),
                backgroundColor: brushSettings.color,
                opacity: brushSettings.opacity,
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (state.activeTool === "eraser") {
    return (
      <div className={panelClass}>
        <span className="font-medium">Eraser</span>
        <span className="ml-2 text-zinc-500">Drag across a stroke to remove it entirely.</span>
      </div>
    );
  }

  return (
    <div className={`${panelClass} flex items-center gap-4`}>
      <div role="group" aria-label="Selection mode" className="flex rounded-xl bg-zinc-100 p-1">
        {SELECT_MODES.map(({ id, label, Icon }) => {
          const active = state.selectMode === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => engine.setSelectMode(id)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                active ? "bg-white text-blue-600 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Icon width={16} height={16} />
              {label}
            </button>
          );
        })}
      </div>

      {state.hasClipboard && (
        <button
          type="button"
          onClick={() => engine.paste()}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100"
        >
          <PasteIcon width={16} height={16} />
          Paste
        </button>
      )}

      {state.selectionCount > 0 ? (
        <div className="flex items-center gap-3 border-l border-zinc-200 pl-4">
          <span className="tabular-nums text-zinc-700">{state.selectionCount} selected</span>
          <button
            type="button"
            onClick={() => engine.deleteSelection()}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-red-600 hover:bg-red-50"
          >
            <TrashIcon width={16} height={16} />
            Delete
          </button>
        </div>
      ) : (
        <span className="border-l border-zinc-200 pl-4 text-zinc-500">
          Shift adds to the selection · Shift+corner keeps ratio
        </span>
      )}
    </div>
  );
}
