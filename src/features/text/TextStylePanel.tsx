"use client";

import { ChevronDown, Italic } from "lucide-react";
import { useEffect, useState } from "react";
import type { FontFamily } from "@/app/api/fonts/route";
import type { DrawingEngine } from "@/engine";
import { ColorPicker } from "@/features/color/ColorControls";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { SliderField } from "@/features/ui/SliderField";
import { FontPicker, loadCatalog } from "./FontPicker";

const WEIGHTS: Record<number, string> = {
  100: "Thin", 200: "Extra light", 300: "Light", 400: "Regular", 500: "Medium",
  600: "Semibold", 700: "Bold", 800: "Extra bold", 900: "Black",
};

const nearest = (weights: number[], wanted: number) =>
  weights.reduce((best, w) => (Math.abs(w - wanted) < Math.abs(best - wanted) ? w : best), weights[0]);

/** Font, weight, size, spacing and color for the text being edited, selected, or typed next. */
export function TextStylePanel({ engine }: { engine: DrawingEngine }) {
  const { textStyle } = useEngineState(engine);
  const { font, color } = textStyle;
  const [fonts, setFonts] = useState<FontFamily[]>([]);
  const [picking, setPicking] = useState(false);
  const [unit, setUnit] = useState<"px" | "pt">("px");

  useEffect(() => {
    loadCatalog().then(setFonts, () => {});
  }, []);

  const info = fonts.find((f) => f.family === font.family);
  const factor = unit === "pt" ? 0.75 : 1;
  const round = (v: number) => Math.round(v * 100) / 100;

  return (
    <div data-text-ui className="max-h-[70vh] w-[288px] overflow-y-auto p-4 text-zinc-900">
      <button
        type="button"
        aria-expanded={picking}
        onClick={() => setPicking((open) => !open)}
        className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm hover:bg-zinc-50"
      >
        <span className="truncate" style={{ fontFamily: `"${font.family}", sans-serif` }}>{font.family}</span>
        <ChevronDown size={14} />
      </button>

      {picking ? (
        <div className="mt-2">
          <FontPicker
            value={font.family}
            onSelect={(next) => {
              engine.setTextStyle({
                family: next.family,
                weight: nearest(next.weights, font.weight),
                italic: font.italic && next.italic,
              });
              setPicking(false);
            }}
          />
        </div>
      ) : (
        <>
          <div className="mt-2 flex gap-2">
            <select
              aria-label="Font weight"
              value={font.weight}
              onChange={(e) => engine.setTextStyle({ weight: Number(e.target.value) })}
              className="min-w-0 flex-1 cursor-pointer rounded-lg border border-zinc-200 bg-white px-2 py-1 text-sm"
            >
              {(info?.weights ?? [font.weight]).map((w) => (
                <option key={w} value={w}>{WEIGHTS[w] ?? w}</option>
              ))}
            </select>
            <button
              type="button"
              title={info?.italic === false ? "This font has no italic" : "Italic"}
              aria-pressed={font.italic}
              disabled={info?.italic === false}
              onClick={() => engine.setTextStyle({ italic: !font.italic })}
              className={`rounded-lg px-2 disabled:opacity-30 ${font.italic ? "bg-zinc-200/80" : "hover:bg-zinc-100"}`}
            >
              <Italic size={16} />
            </button>
          </div>

          <div className="my-4 flex flex-col gap-4">
            <div className="flex items-center justify-end gap-1">
              {(["px", "pt"] as const).map((id) => (
                <button key={id} type="button" aria-pressed={unit === id} onClick={() => setUnit(id)}
                  className={`rounded-md px-2 text-xs ${unit === id ? "bg-zinc-200/80" : "hover:bg-zinc-100"}`}>
                  {id}
                </button>
              ))}
            </div>
            <SliderField key={unit} label="Size" unit={unit} value={round(font.size * factor)} min={4} max={400}
              onChange={(v) => engine.setTextStyle({ size: v / factor })} />
            <SliderField label="Line height" value={font.lineHeight} min={0.6} max={4} step={0.1}
              onChange={(lineHeight) => engine.setTextStyle({ lineHeight })} />
            <SliderField label="Letter spacing" unit="px" value={font.letterSpacing} min={-10} max={100} step={0.5}
              onChange={(letterSpacing) => engine.setTextStyle({ letterSpacing })} />
          </div>

          <div className="flex justify-center pt-1">
            <ColorPicker engine={engine} value={color} onChange={(next) => engine.setTextStyle({ color: next })} />
          </div>
        </>
      )}
    </div>
  );
}
