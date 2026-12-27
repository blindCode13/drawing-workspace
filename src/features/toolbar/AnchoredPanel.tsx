"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { placePanel, type Box, type Side, type Size } from "./toolbarLayout";
import { useElementSize } from "./useElementSize";

/**
 * A floating panel placed next to an anchor box (coordinates relative to the workspace).
 * Closes on Escape and on any press outside it, except presses on the toolbar itself,
 * which handles its own toggling.
 */
/** Slides in from the direction of the anchor, so the panel visibly grows out of its tool. */
const ORIGINS: Record<Side, { origin: string; shiftX: string; shiftY: string }> = {
  top: { origin: "bottom center", shiftX: "0px", shiftY: "10px" },
  bottom: { origin: "top center", shiftX: "0px", shiftY: "-10px" },
  left: { origin: "right center", shiftX: "10px", shiftY: "0px" },
  right: { origin: "left center", shiftX: "-10px", shiftY: "0px" },
};

export function AnchoredPanel({
  anchor,
  side,
  area,
  closing = false,
  onClose,
  children,
}: {
  anchor: Box;
  side: Side;
  area: Size;
  /** Plays the exit animation (the parent unmounts it afterwards). */
  closing?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (ref.current?.contains(target) || target.closest("[data-toolbar-ui]")) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const measured = size.width > 0;
  const position = measured ? placePanel(anchor, size, area, side) : { x: 0, y: 0 };
  const motion = ORIGINS[side];

  return (
    <div
      ref={ref}
      data-toolbar-ui
      data-panel
      className={`absolute z-40 rounded-xl border border-zinc-200/70 bg-white shadow-[0_6px_24px_rgba(0,0,0,0.12)] ${
        closing ? "anim-panel-out pointer-events-none" : "anim-panel-in"
      }`}
      style={
        {
          left: position.x,
          top: position.y,
          visibility: measured ? "visible" : "hidden",
          transformOrigin: motion.origin,
          "--shift-x": motion.shiftX,
          "--shift-y": motion.shiftY,
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
}
