"use client";

import { ArrowLeft, ArrowRight, CornerDownLeft, Delete, GripHorizontal, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useIsMobile } from "@/features/layout/useIsMobile";
import { updateSettings, useSettings } from "@/features/settings/settings";
import { card } from "@/features/ui/kit";
import { usePresence } from "@/features/ui/motion";
import { PAGES, type KeyGroup } from "./keyboardLayout";
import { useKeyboard, type Keyboard } from "./keyboardStore";
import { Tex } from "./tex";

const MIN = { width: 320, height: 236 };
const MAX = { width: 1100, height: 520 };
const EDGE = 8;
/** Narrowest a key column gets before groups wrap under each other. */
const COLUMN = 38;
/** Phones get one short, fixed size: the groups stay side by side instead of stacking. */
const PHONE_HEIGHT = 224;

type Box = { width: number; height: number; x: number; y: number };
/** Which edges are being resized. */
type Grip = { x: number; y: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Keeps the keyboard fully on screen, whatever size the window is now. */
function fit({ width, height, x, y }: Box, view: { width: number; height: number }): Box {
  const w = clamp(width, Math.min(MIN.width, view.width - EDGE * 2), Math.min(MAX.width, view.width - EDGE * 2));
  const h = clamp(height, MIN.height, Math.max(MIN.height, Math.min(MAX.height, view.height - EDGE * 2)));
  const side = (view.width - w) / 2 - EDGE;
  return { width: w, height: h, x: clamp(x, -side, side), y: clamp(y, EDGE, Math.max(EDGE, view.height - h - EDGE)) };
}

/** Sits above the toolbar when that is docked along the bottom. */
function restingHeight(): number {
  const bar = document.querySelector("[data-toolbar-bar]")?.getBoundingClientRect();
  return bar && bar.width > bar.height && bar.top > innerHeight / 2 ? innerHeight - bar.top + 12 : 12;
}

const key =
  "flex min-h-9 min-w-0 items-center justify-center overflow-hidden rounded-lg border max-sm:min-h-8 max-sm:rounded-md border-zinc-200 text-zinc-900 hover:bg-zinc-200 active:bg-zinc-300";

function Group({ group, size, onKey, compact }: {
  group: KeyGroup; size: number; onKey: (latex: string) => void; compact: boolean;
}) {
  return (
    <div
      className="grid min-w-0 auto-rows-fr gap-1 max-sm:gap-0.5"
      style={{ flex: `${group.columns} 1 ${compact ? 0 : group.columns * COLUMN}px`, gridTemplateColumns: `repeat(${group.columns}, minmax(0, 1fr))` }}
    >
      {group.keys.map(([label, latex]) => (
        <button key={label} type="button" aria-label={latex} className={`${key} ${group.solid ? "bg-zinc-100" : "bg-white"}`} onClick={() => onKey(latex)}>
          <Tex latex={label} size={Math.round(size * (group.scale ?? 1))} />
        </button>
      ))}
    </div>
  );
}

function Action({ label, onClick, children, className = "" }: {
  label: string; onClick: () => void; children: ReactNode; className?: string;
}) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`${key} bg-zinc-100 ${className}`}>
      {children}
    </button>
  );
}

function Panel({ keyboard, motion }: { keyboard: Keyboard; motion: string }) {
  const { keyboard: stored } = useSettings();
  const [page, setPage] = useState(0);
  const [view, setView] = useState({ width: innerWidth, height: innerHeight });
  const mobile = useIsMobile();
  const [resting] = useState(restingHeight);
  const [live, setLive] = useState<Box | null>(null);
  const drag = useRef<{ px: number; py: number; box: Box; grip: Grip | null } | null>(null);
  const wanted = live ?? { ...stored, y: stored.y ?? resting };
  // On a phone only the position can change, and it is not saved over the desktop layout.
  const box = mobile
    ? { width: view.width - EDGE, height: PHONE_HEIGHT, x: 0, y: clamp(live?.y ?? resting, EDGE, view.height - PHONE_HEIGHT - EDGE) }
    : fit(wanted, view);
  const { target } = keyboard;

  useEffect(() => {
    const onResize = () => setView({ width: innerWidth, height: innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /** The header moves the keyboard; an edge marked with data-x / data-y resizes it. */
  const start = (e: PointerEvent<HTMLElement>) => {
    const { x, y } = e.currentTarget.dataset;
    const grip = x || y ? { x: Number(x ?? 0), y: Number(y ?? 0) } : null;
    if (e.button !== 0 || (!grip && (e.target as Element).closest("button"))) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, box, grip };
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const from = drag.current;
    if (!from || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - from.px;
    const dy = e.clientY - from.py;
    if (mobile) return setLive({ ...from.box, y: from.box.y - dy });
    if (!from.grip) return setLive(fit({ ...from.box, x: from.box.x + dx, y: from.box.y - dy }, view));
    const side = from.grip.x;
    const width = clamp(from.box.width + dx * side, MIN.width, Math.min(MAX.width, view.width - EDGE * 2));
    const height = from.grip.y ? from.box.height - dy : from.box.height;
    // The keyboard is centred, so shift it by half the change to hold the opposite edge still.
    setLive(fit({ width, height, x: from.box.x + ((width - from.box.width) / 2) * side, y: from.box.y }, view));
  };
  const end = () => {
    drag.current = null;
    if (mobile) return;
    if (live) updateSettings({ keyboard: live });
    setLive(null);
  };
  const handlers = { onPointerDown: start, onPointerMove: move, onPointerUp: end, onPointerCancel: end };

  const size = mobile ? 13 : clamp(Math.round(Math.min(box.height / 17, box.width / 36)), 14, 24);
  const grip = "absolute touch-none";

  return (
    <div
      role="group"
      aria-label="Equation keyboard"
      data-floating
      data-text-ui
      data-toolbar-ui
      // Keys must not take the focus away from the equation.
      onPointerDown={(e) => e.preventDefault()}
      className="fixed z-[45]"
      style={{ left: (view.width - box.width) / 2 + box.x, bottom: box.y, width: box.width, height: box.height } as CSSProperties}
    >
      <div className={`${motion} ${card} flex h-full flex-col gap-2 p-2 max-sm:gap-1 max-sm:p-1.5`}>
        <div
          className="flex shrink-0 cursor-grab touch-none items-center gap-2 active:cursor-grabbing"
          onDoubleClick={(e) => {
            if (!(e.target as Element).closest("button")) updateSettings({ keyboard: { width: 760, height: 292, x: 0, y: null } });
          }}
          {...handlers}
        >
          <div role="tablist" aria-label="Key sets" className="flex min-w-0 gap-0.5 overflow-x-auto rounded-xl bg-zinc-100 p-0.5 [scrollbar-width:none]">
            {PAGES.map(({ name }, i) => (
              <button key={name} type="button" role="tab" aria-selected={page === i} onClick={() => setPage(i)}
                className={`h-7 shrink-0 rounded-lg px-3 text-xs max-sm:h-6 max-sm:px-2 max-sm:text-[11px] ${page === i ? "bg-zinc-300 font-medium text-zinc-900" : "text-zinc-600 hover:bg-zinc-200"}`}>
                {name}
              </button>
            ))}
          </div>
          <GripHorizontal size={16} aria-hidden className="mx-auto shrink-0 text-zinc-400" />
          <button type="button" aria-label="Close keyboard" title="Close keyboard" onClick={keyboard.close}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">
            <X size={16} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 gap-2 max-sm:gap-1">
          <div key={page} role="tabpanel" className="anim-tab flex min-w-0 flex-1 flex-wrap content-stretch gap-2 overflow-y-auto max-sm:flex-nowrap max-sm:gap-1">
            {PAGES[page].groups.map((group, i) => (
              <Group key={i} group={group} size={size} onKey={target.insert} compact={mobile} />
            ))}
          </div>
          {/* The same place on every page. */}
          <div className="grid w-[84px] shrink-0 auto-rows-fr grid-cols-2 gap-1 border-l border-zinc-200 pl-2 max-sm:w-14 max-sm:gap-0.5 max-sm:pl-1">
            <Action label="Move left" onClick={() => target.command("moveToPreviousChar")}><ArrowLeft size={17} /></Action>
            <Action label="Move right" onClick={() => target.command("moveToNextChar")}><ArrowRight size={17} /></Action>
            <Action label="Backspace" className="col-span-2" onClick={() => target.command("deleteBackward")}><Delete size={19} /></Action>
            {PAGES[page].name === "Matrix" && (
              <>
                <Action label="Add row" className="text-[11px] max-sm:text-[8.5px]" onClick={() => target.command("addRowAfter")}>+Row</Action>
                <Action label="Add column" className="text-[11px] max-sm:text-[8.5px]" onClick={() => target.command("addColumnAfter")}>+Col</Action>
              </>
            )}
            <Action label="Clear all" className="col-span-2 !text-red-500" onClick={target.clear}><Trash2 size={17} /></Action>
            <Action label="Done" className="col-span-2 !bg-zinc-300" onClick={target.done}><CornerDownLeft size={19} /></Action>
          </div>
        </div>
      </div>

      {/* Resize from the sides, the top and the top corners (not on phones). */}
      {!mobile && (<>
      <span aria-hidden data-x="-1" {...handlers} className={`${grip} inset-y-4 -left-1 w-2 cursor-ew-resize`} />
      <span aria-hidden data-x="1" {...handlers} className={`${grip} inset-y-4 -right-1 w-2 cursor-ew-resize`} />
      <span aria-hidden data-y="1" {...handlers} className={`${grip} inset-x-4 -top-1 h-2 cursor-ns-resize`} />
      <span aria-hidden data-x="-1" data-y="1" {...handlers} className={`${grip} -left-1 -top-1 h-5 w-5 cursor-nwse-resize`} />
      <span aria-hidden data-x="1" data-y="1" {...handlers} className={`${grip} -right-1 -top-1 h-5 w-5 cursor-nesw-resize`} />
      </>)}
    </div>
  );
}

/** The one equation keyboard, shared by the board and the graph panel. */
export function EquationKeyboard() {
  const keyboard = useKeyboard();
  const [shown, setShown] = useState(keyboard);
  if (keyboard && keyboard !== shown) setShown(keyboard);
  const { mounted, motion } = usePresence(!!keyboard);
  if (!mounted || !shown || typeof document === "undefined") return null;
  return createPortal(<Panel keyboard={keyboard ?? shown} motion={motion} />, document.body);
}
