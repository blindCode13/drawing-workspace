"use client";

import type { DrawingEngine, ShapeParams } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { BorderStyleControl } from "@/features/ui/BorderStyleControl";
import { SliderField } from "@/features/ui/SliderField";

type Control = Exclude<keyof ShapeParams, "radius" | "radii">;

const CONTROLS: Record<Control, { label: string; min: number; max: number; scale: number; unit: string }> = {
  sides: { label: "Points / sides", min: 3, max: 24, scale: 1, unit: "" },
  inner: { label: "Inner size", min: 5, max: 95, scale: 100, unit: "%" },
  sweep: { label: "Arc", min: 10, max: 360, scale: 1, unit: "°" },
  hole: { label: "Hole", min: 0, max: 90, scale: 100, unit: "%" },
  depth: { label: "Depth", min: 5, max: 45, scale: 100, unit: "%" },
};

/**
 * Appears only when there is something to adjust: a picked corner or edge, or (in edit mode) the
 * shape's own settings.
 */
export function ShapeEditPanel({ engine }: { engine: DrawingEngine }) {
  const { shapeEdit: edit, gestureActive } = useEngineState(engine);
  if (!edit || (!edit.active && edit.cornerRadius === null) || (gestureActive && !edit.active)) return null;

  return (
    <div className="absolute right-3 top-20 z-20 flex max-h-[70vh] w-72 flex-col gap-5 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl">
      <div className="flex items-center justify-between text-sm font-semibold">
        {edit.label}
        {edit.active && (
          <button type="button" onClick={() => engine.toggleShapeEdit()}
            className="rounded-lg bg-zinc-900 px-3 py-1 text-xs font-medium text-white">
            Done
          </button>
        )}
      </div>

      {edit.cornerRadius !== null && (
        <SliderField label="This corner" unit="px" value={edit.cornerRadius} min={0} max={200}
          onChange={(radius) => engine.updateShapeParams({ radius })} />
      )}

      {edit.active && (
        <>
          {edit.controls.map((key) => {
            if (key === "radius" || key === "radii") return null;
            const { label, min, max, scale, unit } = CONTROLS[key];
            return (
              <SliderField key={key} label={label} unit={unit} min={min} max={max}
                value={Math.round((edit.params[key] ?? 0) * scale)}
                onChange={(value) => engine.updateShapeParams({ [key]: value / scale })} />
            );
          })}
          {edit.points && (
            <div className="flex flex-col gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                {edit.edgePicked ? "Selected edge" : "Whole border"}
              </p>
              <BorderStyleControl value={edit.border} width={edit.border.width}
                onChange={(change) => engine.setBorder(change)} />
              <p className="text-xs leading-relaxed text-zinc-500">
                Click an edge to style it alone. Drag points or edges to move them.
                {edit.canAddPoints && " Double-click an edge to add a point, or a point to remove it."}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
