"use client";

export const PALETTE = [
  "#111827", "#6b7280", "#dc2626", "#ea580c", "#facc15",
  "#16a34a", "#0d9488", "#2563eb", "#7c3aed", "#db2777",
];

/** Preset color dots plus a custom color picker. Shared by the pen options and the selection bar. */
export function ColorSwatches({
  value,
  onChange,
  className = "flex items-center gap-2",
}: {
  value: string;
  onChange: (color: string) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      {PALETTE.map((color) => {
        const active = value.toLowerCase() === color;
        return (
          <button
            key={color}
            type="button"
            aria-label={`Color ${color}`}
            aria-pressed={active}
            onClick={() => onChange(color)}
            className={`h-6 w-6 shrink-0 rounded-full border border-black/10 transition-transform hover:scale-110 ${
              active ? "ring-2 ring-blue-600 ring-offset-2" : ""
            }`}
            style={{ backgroundColor: color }}
          />
        );
      })}
      <label
        title="Custom color"
        className="relative h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded-full border border-zinc-300"
        style={{ background: "conic-gradient(#ef4444, #facc15, #22c55e, #06b6d4, #6366f1, #ec4899, #ef4444)" }}
      >
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}
