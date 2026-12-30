"use client";

import { ChevronDown, Link2, Unlink2 } from "lucide-react";
import { useState } from "react";
import type { DrawingEngine } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { usePresence } from "@/features/ui/motion";

const PX_PER_PT = 4 / 3;
const round = (n: number) => Math.round(n * 10) / 10;

/** A value box that applies on Enter or blur. */
function Field({ label, value, disabled, onCommit }: { label: string; value: number; disabled: boolean; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="flex h-9 flex-1 items-center gap-2 rounded-lg bg-zinc-100 px-2.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-zinc-900">
      <span className="text-xs font-semibold text-zinc-400">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        disabled={disabled}
        value={draft ?? round(value)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const next = Number.parseFloat(draft ?? "");
          if (Number.isFinite(next)) onCommit(next);
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className="w-full min-w-0 bg-transparent text-sm tabular-nums outline-none disabled:text-zinc-400"
      />
    </label>
  );
}

const chip = "flex-1 rounded-lg border border-zinc-200 py-1.5 text-xs text-zinc-600 enabled:hover:bg-zinc-100 disabled:opacity-40";
const heading = "text-[11px] font-semibold uppercase tracking-wide text-zinc-400";

/** Size and rotation of the selection: a summary pill that opens into editable values. */
export function MeasurePanel({ engine, place }: {
  engine: DrawingEngine;
  /** Moves to the bottom when the toolbar takes the top. */
  place: "top" | "bottom";
}) {
  const state = useEngineState(engine);
  const { textDraft, selectionKey } = state;
  // Remember the last values, so the panel can fade away after deselecting.
  const [measure, setMeasure] = useState(state.measure);
  const live = state.measure;
  if (live && (!measure || live.width !== measure.width || live.height !== measure.height ||
      live.rotation !== measure.rotation || live.locked !== measure.locked)) {
    setMeasure(live);
  }
  const [open, setOpen] = useState(false);
  // An opened panel belongs to one selection; a different one starts closed.
  const [openFor, setOpenFor] = useState(selectionKey);
  if (openFor !== selectionKey) {
    setOpenFor(selectionKey);
    setOpen(false);
  }
  const panel = usePresence(open);
  const whole = usePresence(!!live && !textDraft);
  const [unit, setUnit] = useState<"px" | "pt">("px");
  const [keepRatio, setKeepRatio] = useState(true);
  if (!whole.mounted || !measure) return null;

  const { width, height, rotation, locked } = measure;
  const factor = unit === "pt" ? 1 / PX_PER_PT : 1;
  const flat = height < 0.5; // straight lines have no height to set
  const resize = (side: "w" | "h", shown: number) => {
    const next = shown / factor;
    if (side === "w") engine.setSize(next, keepRatio && width > 0 ? (height * next) / width : height);
    else engine.setSize(keepRatio && height > 0 ? (width * next) / height : width, next);
  };

  return (
    // At the bottom the column is reversed, so the values still open into the screen.
    <div key={place} className={`${whole.motion} absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 ${
      place === "top" ? "top-3 flex-col max-sm:top-16" : "bottom-3 flex-col-reverse max-sm:bottom-16"
    }`}>
      <button
        type="button"
        aria-expanded={open}
        aria-label="Measurements"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-4 whitespace-nowrap rounded-2xl border border-zinc-200 bg-white/95 px-4 text-[13px] tabular-nums shadow-lg backdrop-blur"
      >
        <span><span className="text-zinc-400">W </span>{round(width * factor)}</span>
        <span><span className="text-zinc-400">H </span>{round(height * factor)}</span>
        <span><span className="text-zinc-400">∠ </span>{round(rotation)}°</span>
        <ChevronDown size={14} className={open ? "rotate-180" : ""} />
      </button>

      {panel.mounted && (
        <div className={`${panel.motion} ${place === "top" ? "origin-top" : "origin-bottom"} flex max-h-[70dvh] w-72 flex-col overflow-y-auto gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl`}>
          <div className="flex items-center justify-between">
            <span className={heading}>Measurement</span>
            <span className="flex rounded-lg bg-zinc-100 p-0.5">
              {(["px", "pt"] as const).map((id) => (
                <button key={id} type="button" aria-pressed={unit === id} onClick={() => setUnit(id)}
                  className={`rounded-md px-2 py-0.5 text-xs ${unit === id ? "bg-white shadow-sm" : "text-zinc-500"}`}>
                  {id}
                </button>
              ))}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Field label="W" value={width * factor} disabled={locked} onCommit={(n) => resize("w", n)} />
            <button type="button" aria-label="Keep ratio" title="Keep ratio" aria-pressed={keepRatio}
              onClick={() => setKeepRatio((k) => !k)}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${keepRatio ? "bg-zinc-200 text-zinc-900" : "hover:bg-zinc-100"}`}>
              {keepRatio ? <Link2 size={16} /> : <Unlink2 size={16} />}
            </button>
            <Field label="H" value={height * factor} disabled={locked || flat} onCommit={(n) => resize("h", n)} />
          </div>
          <div className="flex gap-1.5">
            {[25, 50, 200, 400].map((percent) => (
              <button key={percent} type="button" disabled={locked} className={chip}
                onClick={() => engine.setSize((width * percent) / 100, (height * percent) / 100)}>
                {percent}%
              </button>
            ))}
          </div>

          <span className={`${heading} mt-1`}>Rotation</span>
          <div className="flex">
            <Field label="∠" value={rotation} disabled={locked} onCommit={(n) => engine.setRotation(n)} />
          </div>
          <div className="flex gap-1.5">
            {[0, 90, 180, 270].map((angle) => (
              <button key={angle} type="button" disabled={locked} className={chip} onClick={() => engine.setRotation(angle)}>
                {angle}°
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
