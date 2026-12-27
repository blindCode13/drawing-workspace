"use client";

import { Orbit, PencilRuler, Plus } from "lucide-react";
import { useState } from "react";
import type { BrushSettings, DrawingEngine, PenKind, ToolId } from "@/engine";
import { ColorDot, ColorPicker } from "@/features/color/ColorControls";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { ChevronRight, Eraser, Trash2 } from "lucide-react";
import { BorderStyleControl } from "@/features/ui/BorderStyleControl";
import { card, useClickPanel } from "@/features/ui/kit";
import { Floating } from "@/features/ui/motion";
import { Segmented } from "@/features/ui/Segmented";
import { SliderField } from "@/features/ui/SliderField";
import { SHAPES, type ShapeId } from "./shapeCatalog";
import { TOOL_BY_ID } from "./toolCatalog";

const PEN_STYLES: readonly [PenKind, string][] = [
  ["solid", "Default"],
  ["dynamic", "Dynamic"],
  ["fountain", "Fountain"],
  ["soft-pencil", "Soft pencil"],
  ["hard-pencil", "Hard pencil"],
  ["marker", "Marker"],
  ["dashed", "Dashed"],
  ["dotted", "Dotted"],
  ["fill", "Fill"],
];

/** A wavy sample of each pen, drawn the way it paints. */
function PenSample({ kind }: { kind: PenKind }) {
  const wave = "M3 12C10 2 17 2 24 9s14 8 21-3";
  const dash = kind === "dashed" ? "6 5" : kind === "dotted" ? "0 6" : undefined;
  if (kind === "dynamic" || kind === "fountain") {
    const d = kind === "dynamic" ? "M3 12C10 2 17 1 24 8s14 7 21-3c-6 14-15 10-22 5S11 6 3 12Z" : "M3 13C9 1 18 1 24 7s13 9 21-5c-4 12-12 17-22 8S9 6 3 13Z";
    return <svg width="48" height="18" viewBox="0 0 48 18" aria-hidden><path d={d} fill="currentColor" stroke="currentColor" strokeWidth="0.8" /></svg>;
  }
  return (
    <svg width="48" height="18" viewBox="0 0 48 18" aria-hidden fill={kind === "fill" ? "currentColor" : "none"} stroke="currentColor" strokeLinecap={kind === "marker" ? "butt" : "round"}>
      <path d={wave} strokeDasharray={dash ?? (kind === "soft-pencil" ? "1 0.6" : undefined)}
        strokeWidth={kind === "marker" ? 6 : kind === "soft-pencil" ? 4 : kind === "hard-pencil" ? 1.2 : 2.4}
        opacity={kind === "marker" ? 0.45 : kind === "soft-pencil" ? 0.6 : 1} />
    </svg>
  );
}

const ERASERS = [
  { id: "object", label: "Whole object", icon: <Trash2 size={18} strokeWidth={1.8} /> },
  { id: "partial", label: "Partial", icon: <Eraser size={18} strokeWidth={1.8} /> },
] as const;

/** A pen's settings: line style, color, then sliders. */
export function PenOptions({
  engine,
  brush,
  onChange,
}: {
  engine: DrawingEngine;
  brush: BrushSettings;
  onChange: (change: Partial<BrushSettings>) => void;
}) {
  const styles = useClickPanel();
  const [trigger, setTrigger] = useState<HTMLDivElement | null>(null);
  return (
    <div className="flex max-h-[75vh] w-[288px] flex-col gap-5 overflow-y-auto p-4">
      <div ref={(node) => { styles.anchor.current = node; setTrigger(node); }}>
        <button type="button" aria-label="Stroke type" aria-expanded={styles.open} onClick={() => styles.setOpen((o) => !o)}
          className="flex h-11 w-full items-center gap-3 rounded-xl bg-zinc-100 px-3 text-[13px] hover:bg-zinc-200">
          <PenSample kind={brush.kind ?? "solid"} />
          <span className="flex-1 text-left">{PEN_STYLES.find(([id]) => id === (brush.kind ?? "solid"))![1]}</span>
          <ChevronRight size={15} className="text-zinc-400" />
        </button>
      </div>
      {/* Opens beside the settings, on whichever side of the screen has room. */}
      <Floating anchor={trigger} open={styles.open} side={trigger && trigger.getBoundingClientRect().left > innerWidth / 2 ? "left" : "right"} className={card}>
        <div role="menu" className="flex w-44 flex-col p-1.5">
          {PEN_STYLES.map(([id, label]) => (
            <button key={id} type="button" role="menuitem" onClick={() => { onChange({ kind: id }); styles.setOpen(false); }}
              className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-[13px] ${(brush.kind ?? "solid") === id ? "bg-zinc-200" : "hover:bg-zinc-100"}`}>
              <PenSample kind={id} />
              {label}
            </button>
          ))}
        </div>
      </Floating>
      <ColorPicker engine={engine} value={brush.color} onChange={(color) => onChange({ color })} />
      <SliderField label="Width" unit="px" value={brush.width} min={1} max={100}
        onChange={(width) => onChange({ width })} />
      <SliderField label="Opacity" unit="%" value={Math.round(brush.opacity * 100)} min={5} max={100}
        onChange={(percent) => onChange({ opacity: percent / 100 })} />
      <SliderField label="Smoothing" unit="%" value={Math.round((brush.streamline / 0.9) * 100)} min={0} max={100}
        onChange={(percent) => onChange({ streamline: (percent / 100) * 0.9 })} />
    </div>
  );
}

/** Object eraser removes whole items; partial erases only what it passes over. */
export function EraserOptions({ engine }: { engine: DrawingEngine }) {
  const { mode, width } = useEngineState(engine).eraser;
  return (
    <div className="flex w-[288px] flex-col gap-4 p-4">
      <Segmented label="Eraser type" options={ERASERS} value={mode} onChange={(id) => engine.setEraser({ mode: id })} />
      {mode === "partial" ? (
        <SliderField label="Width" unit="px" value={width} min={4} max={120}
          onChange={(next) => engine.setEraser({ width: next })} />
      ) : (
        <p className="text-xs text-zinc-500">Removes anything the eraser touches.</p>
      )}
    </div>
  );
}

/** The shape picker for a Shape tool, with the border and fill colors new shapes get. */
export function ShapeOptions({
  value,
  onSelect,
  engine,
}: {
  value: ShapeId;
  onSelect: (shape: ShapeId) => void;
  engine: DrawingEngine;
}) {
  const settings = useEngineState(engine).shapeSettings;
  const { color, fill, width } = settings;
  const [target, setTarget] = useState<"color" | "fill">("color");
  const tab = (id: "color" | "fill", label: string, current: string) => (
    <button
      type="button"
      tabIndex={-1}
      aria-pressed={target === id}
      onClick={() => setTarget(id)}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-1 text-sm ${
        target === id ? "bg-zinc-200/80" : "hover:bg-zinc-100"
      }`}
    >
      <ColorDot color={current} ring={id === "color"} />
      {label}
    </button>
  );

  return (
    <div className="max-h-[75vh] w-[288px] overflow-y-auto p-4">
    <div className="grid max-h-[180px] grid-cols-5 gap-1 overflow-y-auto">
      {SHAPES.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          tabIndex={-1}
          title={label}
          aria-label={label}
          aria-pressed={value === id}
          onClick={() => onSelect(id)}
          className={`flex h-10 w-10 items-center justify-center rounded-lg text-zinc-900 transition-colors ${
            value === id ? "bg-zinc-200/80" : "hover:bg-zinc-100"
          }`}
        >
          <Icon size={19} strokeWidth={1.8} />
        </button>
      ))}
    </div>
      <div className="my-4 h-px bg-zinc-200" />
      <div className="mb-4 flex gap-1">
        {tab("color", "Border", color)}
        {tab("fill", "Fill", fill)}
      </div>
      <div className="flex flex-col items-center gap-5">
        <ColorPicker
          engine={engine}
          value={target === "color" ? color : fill}
          allowTransparent
          onChange={(next) => engine.setShapeSettings({ [target]: next })}
        />
        <div className="flex w-full flex-col gap-4">
          <SliderField label="Thickness" unit="px" value={width} min={1} max={60}
            onChange={(next) => engine.setShapeSettings({ width: next })} />
          <BorderStyleControl value={settings} width={width}
            onChange={({ dash, ...rest }) =>
              engine.setShapeSettings(dash ? { ...rest, dash: dash === "solid" ? undefined : dash } : rest)
            } />
        </div>
      </div>
    </div>
  );
}

const menuItem =
  "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:text-zinc-400 disabled:hover:bg-transparent";

/** The "..." menu. */
export function MoreMenu({ onEdit }: { onEdit: () => void }) {
  return (
    <div className="w-56 p-1.5">
      <button type="button" tabIndex={-1} disabled className={menuItem}>
        <Orbit size={18} strokeWidth={1.8} />
        Radial toolbar
        <span className="ml-auto text-xs font-normal">Soon</span>
      </button>
      <button type="button" tabIndex={-1} onClick={onEdit} className={menuItem}>
        <PencilRuler size={18} strokeWidth={1.8} />
        Edit toolbar
      </button>
    </div>
  );
}

const sectionLabel = "px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-400";

/** The "+" panel (edit mode): pens, any single-instance tool that was removed, and every shape. */
export function AddToolMenu({
  missing,
  onAddTool,
  onAddShape,
}: {
  missing: readonly ToolId[];
  onAddTool: (toolId: ToolId) => void;
  onAddShape: (shape: ShapeId) => void;
}) {
  const tools: ToolId[] = ["pen", ...missing.filter((id) => id !== "shape")];
  return (
    <div className="w-64 p-1.5">
      <p className={sectionLabel}>Tools</p>
      {tools.map((id) => {
        const { label, Icon } = TOOL_BY_ID[id];
        return (
          <button key={id} type="button" tabIndex={-1} onClick={() => onAddTool(id)} className={menuItem}>
            <Icon size={18} strokeWidth={1.8} />
            {label}
            {id === "pen" && <span className="ml-auto text-xs font-normal text-zinc-400">another color</span>}
          </button>
        );
      })}
      <p className={sectionLabel}>Shapes</p>
      <div className="grid max-h-[132px] grid-cols-4 gap-1 overflow-y-auto px-1 pb-1">
        {SHAPES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            tabIndex={-1}
            title={label}
            aria-label={`Add ${label}`}
            onClick={() => onAddShape(id)}
            className="flex h-10 items-center justify-center rounded-lg text-zinc-900 transition-colors hover:bg-zinc-100"
          >
            <Icon size={19} strokeWidth={1.8} />
          </button>
        ))}
      </div>
    </div>
  );
}
