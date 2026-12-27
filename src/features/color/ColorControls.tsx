"use client";

import { Dices, Pipette, Plus } from "lucide-react";
import { useState } from "react";
import { INK, paint, type DrawingEngine } from "@/engine";
import { card, heading, useClickPanel } from "@/features/ui/kit";
import { Floating } from "@/features/ui/motion";
import { CustomColor } from "./CustomColor";
import { getMostUsed, recordColor } from "./recentColors";

const COMMON = [INK, "#ffffff", "#ef4444", "#facc15", "#22c55e", "#3b82f6"];
const MORE = [
  "#6b7280", "#d1d5db", "#7f1d1d", "#fca5a5", "#f97316", "#fdba74", "#92400e", "#fef08a",
  "#65a30d", "#bbf7d0", "#065f46", "#0d9488", "#06b6d4", "#bae6fd", "#1e3a8a", "#6366f1",
  "#7c3aed", "#c4b5fd", "#86198f", "#db2777", "#f9a8d4", "#78716c", "#334155", "#000000",
];
const CHECKER = "repeating-conic-gradient(#c4c4cc 0 25%, #ffffff 0 50%) 50% / 8px 8px";

/** Fill is a solid disc, border a ring. Transparent shows a checkerboard. */
export function ColorDot({ color, ring = false, size = 20 }: { color: string; ring?: boolean; size?: number }) {
  return (
    <span
      aria-hidden
      className="relative inline-block shrink-0 rounded-full border border-zinc-300"
      style={{ width: size, height: size, background: color === "transparent" ? CHECKER : paint(color) }}
    >
      {ring && <span className="absolute inset-[4px] rounded-full border border-zinc-300 bg-white" />}
    </span>
  );
}

function Swatch({ color, value, onPick }: { color: string; value: string; onPick: (color: string) => void }) {
  return (
    <button
      type="button"
      aria-label={color === "transparent" ? "Transparent" : `Color ${color}`}
      title={color === "transparent" ? "Transparent" : color}
      aria-pressed={value.toLowerCase() === color}
      onClick={() => onPick(color)}
      className="flex rounded-full transition-transform hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-zinc-400 aria-pressed:ring-offset-2 aria-pressed:ring-offset-white"
    >
      <ColorDot color={color} size={24} />
    </button>
  );
}

const randomColor = () =>
  `#${Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, "0")}`;

const round = "flex h-6 w-6 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 hover:bg-zinc-200";

/**
 * The color system used everywhere: one compact row of common colors (the ones you use move to
 * the front), a random color, and a custom panel with more colors, a mixer and an eyedropper.
 */
export function ColorPicker({
  value,
  onChange,
  engine,
  allowTransparent = false,
}: {
  value: string;
  onChange: (color: string) => void;
  engine: DrawingEngine;
  allowTransparent?: boolean;
}) {
  const { open: custom, setOpen: setCustom, anchor } = useClickPanel();
  const [trigger, setTrigger] = useState<HTMLDivElement | null>(null);
  // Read once when the picker opens, so swatches never move while you are choosing.
  const [row] = useState(() => [...new Set([...getMostUsed(), ...COMMON])].slice(0, allowTransparent ? 5 : 6));

  const pick = (color: string) => {
    recordColor(color);
    onChange(color);
  };
  // The browser's eyedropper reads any pixel; elsewhere, click an object on the board.
  const eyedrop = async () => {
    const Dropper = (window as { EyeDropper?: new () => { open(): Promise<{ sRGBHex: string }> } }).EyeDropper;
    const picked = Dropper
      ? await new Dropper().open().then((result) => result.sRGBHex, () => null)
      : await engine.pickColor();
    if (picked) pick(picked);
  };

  return (
    <div className="w-64" ref={(node) => { anchor.current = node; setTrigger(node); }}>
      <div className="flex items-center gap-2 p-1">
        {allowTransparent && <Swatch color="transparent" value={value} onPick={onChange} />}
        {row.map((color) => (
          <Swatch key={color} color={color} value={value} onPick={pick} />
        ))}
        <span className="h-5 w-px bg-zinc-200" />
        <button type="button" title="Random color" aria-label="Random color" className={round} onClick={() => pick(randomColor())}>
          <Dices size={14} />
        </button>
        <button type="button" title="Custom color" aria-label="Custom color" aria-expanded={custom} className={round} onClick={() => setCustom((o) => !o)}>
          <Plus size={14} />
        </button>
      </div>

      {/* A panel of its own, beside whatever holds the swatches. */}
      <Floating anchor={trigger} open={custom} className={card}
        side={trigger && trigger.getBoundingClientRect().left > innerWidth / 2 ? "left" : "right"}>
        <div className="flex w-64 flex-col gap-3 p-4">
          <div className="flex gap-2">
            <button type="button" onClick={() => pick(randomColor())} className="flex h-8 flex-1 items-center justify-center gap-2 rounded-lg bg-zinc-100 text-xs hover:bg-zinc-200">
              <Dices size={14} /> Random
            </button>
            <button type="button" onClick={() => void eyedrop()} aria-label="Eyedropper" className="flex h-8 flex-1 items-center justify-center gap-2 rounded-lg bg-zinc-100 text-xs hover:bg-zinc-200">
              <Pipette size={14} /> Pick
            </button>
          </div>
          <span className={heading}>More colors</span>
          <div className="grid grid-cols-8 justify-items-center gap-2">
            {MORE.map((color) => (
              <Swatch key={color} color={color} value={value} onPick={pick} />
            ))}
          </div>
          <CustomColor value={value === "transparent" ? "#ffffff" : value} onChange={pick} />
        </div>
      </Floating>
    </div>
  );
}
