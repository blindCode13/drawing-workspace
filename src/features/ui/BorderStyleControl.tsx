"use client";

import type { BorderStyle } from "@/engine";
import { LineIcon, Segmented } from "./Segmented";
import { SliderField } from "./SliderField";

const STYLES = (["solid", "dashed", "dotted"] as const).map((id) => ({
  id,
  label: id[0].toUpperCase() + id.slice(1),
  icon: <LineIcon dash={id} />,
}));

/** Solid / dashed / dotted, with dash length and gap. Used by every border setting. */
export function BorderStyleControl({
  value, width, onChange,
}: {
  value: BorderStyle;
  width: number;
  onChange: (change: BorderStyle) => void;
}) {
  const dash = value.dash ?? "solid";
  return (
    <div className="flex flex-col gap-4">
      <Segmented label="Border style" options={STYLES} value={dash} onChange={(id) => onChange({ dash: id })} />
      {dash === "dashed" && (
        <SliderField label="Dash length" unit="px" value={value.dashLength ?? width * 3} min={1} max={80}
          onChange={(dashLength) => onChange({ dashLength })} />
      )}
      {dash !== "solid" && (
        <SliderField label="Gap" unit="px" value={value.gap ?? (dash === "dashed" ? width * 2 : width)} min={1} max={80}
          onChange={(gap) => onChange({ gap })} />
      )}
    </div>
  );
}
