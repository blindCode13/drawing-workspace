"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

const TRANSPARENT = "linear-gradient(135deg, #fff 44%, #ef4444 45%, #ef4444 55%, #fff 56%)";

/** Swatches that scroll by wheel or drag; soft shadows show there is more on that side. */
export function SwatchRow({
  colors, value, onPick,
}: {
  colors: readonly string[];
  value: string;
  onPick: (color: string) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const measure = () => {
    const el = row.current;
    if (!el) return;
    const next = { left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 };
    setMore((old) => (old.left === next.left && old.right === next.right ? old : next));
  };
  useEffect(measure);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      el.scrollLeft += event.deltaY || event.deltaX;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || !(event.buttons & 1)) return;
    const dx = event.clientX - state.x;
    if (!state.moved && Math.abs(dx) > 4) {
      state.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (state.moved) event.currentTarget.scrollLeft = state.scroll - dx;
  };

  const shade = "pointer-events-none absolute inset-y-0 w-6 transition-opacity";

  return (
    <div className="relative min-w-0 flex-1">
      <div
        ref={row}
        onScroll={measure}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        // A drag must not also pick the swatch it ends on.
        onClickCapture={(e) => {
          if (drag.current?.moved) e.stopPropagation();
          drag.current = null;
        }}
        className="flex touch-pan-x gap-2 overflow-x-auto p-1.5 [scrollbar-width:none]"
      >
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color === "transparent" ? "Transparent" : `Color ${color}`}
            title={color === "transparent" ? "Transparent" : color}
            aria-pressed={value.toLowerCase() === color}
            onClick={() => onPick(color)}
            className="h-7 w-7 shrink-0 rounded-full border border-zinc-300 aria-pressed:ring-2 aria-pressed:ring-zinc-900 aria-pressed:ring-offset-2"
            style={{ background: color === "transparent" ? TRANSPARENT : color }}
          />
        ))}
      </div>
      <span className={`${shade} left-0 bg-gradient-to-r from-black/15 to-transparent ${more.left ? "" : "opacity-0"}`} />
      <span className={`${shade} right-0 bg-gradient-to-l from-black/15 to-transparent ${more.right ? "" : "opacity-0"}`} />
    </div>
  );
}
