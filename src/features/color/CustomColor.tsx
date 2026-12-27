"use client";

import { useState, type PointerEvent } from "react";

type Hsv = { h: number; s: number; v: number };

function toHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) || 0) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: max ? d / max : 0, v: max };
}

function toHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

/** Saturation/brightness square, hue bar and hex field. */
export function CustomColor({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [hsv, setHsv] = useState(() => toHsv(value));
  const [draft, setDraft] = useState<string | null>(null);
  // Keep the hue while the color is gray; resync only if the value changed elsewhere.
  const current = toHex(hsv) === value.toLowerCase() ? hsv : toHsv(value);

  const update = (next: Hsv) => {
    setHsv(next);
    setDraft(null);
    onChange(toHex(next));
  };
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === "pointerdown") event.currentTarget.setPointerCapture(event.pointerId);
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = event.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    update({ h: current.h, s: clamp((event.clientX - box.left) / box.width), v: 1 - clamp((event.clientY - box.top) / box.height) });
  };

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div
        onPointerDown={pick}
        onPointerMove={pick}
        className="relative h-28 cursor-crosshair touch-none rounded-lg"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${current.h} 100% 50%))` }}
      >
        <span
          className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ring-1 ring-black/30"
          style={{ left: `${current.s * 100}%`, top: `${(1 - current.v) * 100}%` }}
        />
      </div>
      <input
        type="range"
        aria-label="Hue"
        min={0}
        max={359}
        value={Math.round(current.h)}
        onChange={(e) => update({ ...current, h: Number(e.target.value) })}
        className="h-2 w-full appearance-none rounded-full"
        style={{ background: "linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)" }}
      />
      <input
        type="text"
        aria-label="Hex color"
        value={draft ?? value}
        onChange={(e) => {
          setDraft(e.target.value);
          if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase());
        }}
        onBlur={() => setDraft(null)}
        className="w-full rounded-md border border-zinc-200 px-2 py-1 font-mono text-xs outline-none focus:border-zinc-400"
      />
    </div>
  );
}
