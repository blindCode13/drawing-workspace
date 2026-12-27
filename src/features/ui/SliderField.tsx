"use client";

import { useState, type CSSProperties } from "react";

/** The one slider used across the app: label and typed value in a pill, filled track below. */
export function SliderField({
  label, value, min, max, step = 1, unit = "", disabled, onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = Math.round(value * 100) / 100;
  const fill = `${Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))}%`;

  return (
    <div className={disabled ? "opacity-40" : ""}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium text-zinc-700">{label}</span>
        <span className="flex h-7 items-center rounded-lg bg-zinc-100 px-2 text-xs text-zinc-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-zinc-900">
          <input
            type="number"
            aria-label={label}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            value={draft ?? shown}
            onChange={(e) => {
              setDraft(e.target.value);
              const next = Number(e.target.value);
              if (e.target.value !== "" && next >= min && next <= max) onChange(next);
            }}
            onBlur={() => setDraft(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="ws-number w-10 bg-transparent text-right text-[13px] tabular-nums text-zinc-900 outline-none"
          />
          {unit && <span className="ml-1">{unit}</span>}
        </span>
      </div>
      <input
        type="range"
        aria-label={`${label} slider`}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value}
        onChange={(e) => {
          setDraft(null);
          onChange(Number(e.target.value));
        }}
        className="ws-range"
        style={{ "--fill": fill } as CSSProperties}
      />
    </div>
  );
}
