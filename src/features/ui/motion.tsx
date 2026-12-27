"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

const EXIT_MS = 150;

/** Keeps something mounted long enough to play its closing animation. */
export function usePresence(open: boolean) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted) return;
    const timer = setTimeout(() => setMounted(false), EXIT_MS);
    return () => clearTimeout(timer);
  }, [open, mounted]);
  return { mounted: open || mounted, motion: open ? "anim-in" : "anim-out" };
}

export type Side = "top" | "bottom" | "left" | "right";

/** An element to sit beside, or just a place such as the pointer. */
export interface Anchor {
  getBoundingClientRect(): DOMRect;
  parentElement?: Element | null;
}

/**
 * When the anchor is inside a panel or bar, clear the whole of it: keep the anchor's position along
 * one axis and the panel's edges along the other, so nothing overlaps.
 */
function clearOf(anchor: Anchor, side: Side): DOMRect {
  const rect = anchor.getBoundingClientRect();
  const host = anchor.parentElement?.closest("[data-panel], [data-floating]")?.getBoundingClientRect();
  if (!host || !host.width) return rect;
  return side === "left" || side === "right"
    ? new DOMRect(host.x, rect.y, host.width, rect.height)
    : new DOMRect(rect.x, host.y, rect.width, host.height);
}

const OPPOSITE: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };
const GAP = 12;
const EDGE = 8;

function place(anchor: DOMRect, width: number, height: number, side: Side) {
  const room: Record<Side, number> = {
    top: anchor.top - height - GAP,
    bottom: innerHeight - anchor.bottom - height - GAP,
    left: anchor.left - width - GAP,
    right: innerWidth - anchor.right - width - GAP,
  };
  // Flip to the other side when it doesn't fit and the other side has more room.
  const use = room[side] < EDGE && room[OPPOSITE[side]] > room[side] ? OPPOSITE[side] : side;
  const x = use === "left" ? anchor.left - width - GAP : use === "right" ? anchor.right + GAP : anchor.left + anchor.width / 2 - width / 2;
  const y = use === "top" ? anchor.top - height - GAP : use === "bottom" ? anchor.bottom + GAP : anchor.top + anchor.height / 2 - height / 2;
  const clamp = (v: number, max: number) => Math.max(EDGE, Math.min(v, max - EDGE));
  const origin = { top: "bottom center", bottom: "top center", left: "right center", right: "left center" }[use];
  return { left: clamp(x, innerWidth - width), top: clamp(y, innerHeight - height), origin };
}

/**
 * A panel drawn above everything, beside its anchor, always kept on screen.
 * It animates both in and out.
 */
export function Floating({
  anchor, open, side, children, className = "",
}: {
  anchor: Anchor | null;
  open: boolean;
  side: Side;
  children: ReactNode;
  className?: string;
}) {
  const { mounted, motion } = usePresence(open);
  if (!mounted || typeof document === "undefined") return null;
  return createPortal(
    <Positioned anchor={anchor} side={side} motion={motion} className={className}>{children}</Positioned>,
    document.body,
  );
}

function Positioned({ anchor, side, motion, className, children }: {
  anchor: Anchor | null; side: Side; motion: string; className: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ left: 0, top: 0, visibility: "hidden" });
  const [, resize] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(() => resize((n) => n + 1));
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  // Runs after every render so the panel follows an anchor that moves.
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !anchor) return;
    const next = place(clearOf(anchor, side), element.offsetWidth, element.offsetHeight, side);
    if (next.left !== style.left || next.top !== style.top || style.visibility) {
      setStyle({ left: next.left, top: next.top, transformOrigin: next.origin });
    }
  });

  return (
    <div ref={ref} data-floating data-text-ui data-toolbar-ui className="fixed z-[55] w-max" style={style}>
      <div className={`${motion} ${className}`} style={{ transformOrigin: style.transformOrigin }}>{children}</div>
    </div>
  );
}

/** Smoothly opens and closes content of unknown height. */
export function Collapsible({ open, children }: { open: boolean; children: ReactNode }) {
  const { mounted } = usePresence(open);
  const [grown, setGrown] = useState(open);
  useEffect(() => {
    // A frame at zero height first, so opening has something to animate from.
    const frame = requestAnimationFrame(() => setGrown(open));
    return () => cancelAnimationFrame(frame);
  }, [open]);
  if (!mounted) return null;
  return (
    <div className="grid transition-[grid-template-rows,opacity] duration-150 ease-out"
      style={{ gridTemplateRows: grown && open ? "1fr" : "0fr", opacity: grown && open ? 1 : 0 }}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/** Fades a whole layer in and out. */
export function Appear({ show, children }: { show: boolean; children: ReactNode }) {
  const { mounted, motion } = usePresence(show);
  if (!mounted) return null;
  return <div className={`${motion === "anim-in" ? "anim-grid" : "anim-fade-out"} pointer-events-none absolute inset-0`}>{children}</div>;
}
