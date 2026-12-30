"use client";

import { ChevronRight } from "lucide-react";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Floating, usePresence, type Side } from "./motion";

export const card = "rounded-2xl border border-zinc-200 bg-white shadow-xl";
export const heading = "text-[11px] font-semibold uppercase tracking-wider text-zinc-400";
export const field =
  "h-9 rounded-xl bg-zinc-100 px-3 text-[13px] text-zinc-900 outline-none focus:ring-2 focus:ring-zinc-400";

export const Divider = () => (
  <span className="mx-1 h-6 w-px shrink-0 bg-zinc-200 group-data-[vertical]/bar:mx-0 group-data-[vertical]/bar:my-1 group-data-[vertical]/bar:h-px group-data-[vertical]/bar:w-6" />
);

export type { Side };

/** Open state for a click-activated panel: closes on an outside press or Escape. */
export function useClickPanel() {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      // Presses inside any floating panel belong to it (menus nest).
      if (!anchor.current?.contains(target) && !target.closest("[data-floating]")) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  return { open, setOpen, anchor };
}

/** A bar button. Clicking opens its `panel`; hovering only shows its name. */
export function BarItem({
  label, children, panel, side = "top", onClick, disabled, pressed, danger, wide,
}: {
  label: string;
  children: ReactNode;
  panel?: ReactNode;
  side?: Side;
  onClick?: () => void;
  disabled?: boolean;
  pressed?: boolean;
  danger?: boolean;
  wide?: boolean;
}) {
  const { open, setOpen, anchor } = useClickPanel();
  const [hover, setHover] = useState(false);
  // State, not the ref, so the floating layer can read the element while rendering.
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const shown = open && !disabled;
  return (
    <div
      ref={(node) => {
        anchor.current = node;
        setElement(node);
      }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        aria-expanded={panel ? shown : undefined}
        disabled={disabled}
        onClick={() => {
          if (panel) setOpen((o) => !o);
          setHover(false);
          onClick?.();
        }}
        className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-[13px] transition-colors disabled:opacity-30 ${
          wide ? "px-3" : "min-w-9 px-2"
        } ${pressed || shown ? "bg-zinc-200 " : ""}${
          danger ? "text-red-500 enabled:hover:bg-red-500/10" : "text-zinc-800 enabled:hover:bg-zinc-100"
        }`}
      >
        {children}
      </button>
      {panel && (
        <Floating anchor={element} open={shown} side={side} className={card}>{panel}</Floating>
      )}
      <Floating anchor={element} open={hover && !shown && !disabled} side={side}
        className="pointer-events-none whitespace-nowrap rounded-lg bg-zinc-900 px-2 py-1 text-xs text-white">
        {label}
      </Floating>
    </div>
  );
}

interface Level {
  open: string | null;
  hover: (id: string | null) => void;
  hold: (id: string) => void;
}

const MenuLevel = createContext<Level | null>(null);

/**
 * One level of a menu: at most one submenu is open. Clicking holds it open (the only way on touch);
 * with a mouse, hovering previews it until something is held.
 */
export function MenuList({ children }: { children: ReactNode }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const level = {
    open: held ?? hovered,
    hover: setHovered,
    hold: (id: string) => {
      setHovered(null);
      setHeld((current) => (current === id ? null : id));
    },
  };
  return <MenuLevel.Provider value={level}>{children}</MenuLevel.Provider>;
}

/** A menu line; `children` become a submenu. */
export function MenuRow({
  icon, label, hint, checked, disabled, danger, onClick, children,
}: {
  icon?: ReactNode;
  label: string;
  hint?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  onClick?: () => void;
  children?: ReactNode;
}) {
  const level = useContext(MenuLevel);
  const id = useId();
  const expanded = !!children && !disabled && level?.open === id;
  return (
    <div
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && level?.hover(children ? id : null)}
    >
      <button
        type="button"
        role="menuitem"
        aria-expanded={children ? expanded : undefined}
        disabled={disabled}
        onClick={() => (children ? level?.hold(id) : onClick?.())}
        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] disabled:opacity-30 ${
          expanded ? "bg-zinc-100 " : ""
        }${danger ? "text-red-500 enabled:hover:bg-red-500/10" : "text-zinc-800 enabled:hover:bg-zinc-100"}`}
      >
        {icon && <span className="flex w-4 justify-center">{icon}</span>}
        <span className="flex-1 whitespace-nowrap">{label}</span>
        {hint && <span className="text-xs text-zinc-400">{hint}</span>}
        {checked !== undefined && <SwitchTrack checked={checked} />}
        {children && <ChevronRight size={14} className={`text-zinc-400 transition-transform ${expanded ? "rotate-90" : ""}`} />}
      </button>
      {children && <Submenu open={expanded}>{children}</Submenu>}
    </div>
  );
}

export function SwitchTrack({ checked }: { checked: boolean }) {
  return (
    <span className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors duration-200 ${checked ? "bg-zinc-500" : "bg-zinc-300"}`}>
      <span className={`block h-4 w-4 rounded-full bg-[#fff] shadow transition-transform duration-200 ${checked ? "translate-x-4" : ""}`} />
    </span>
  );
}

export function Switch({ label, checked, onChange, disabled }: {
  label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 text-left text-[13px] disabled:opacity-40">
      {label}
      <SwitchTrack checked={checked} />
    </button>
  );
}

/** A card of its own: beside its row where one fits, otherwise under or above the menu it came from. */
function Submenu({ open, children }: { open: boolean; children: ReactNode }) {
  const { mounted, motion } = usePresence(open);
  if (!mounted) return null;
  return <SubmenuBody motion={motion}>{children}</SubmenuBody>;
}

/** Space kept between the card and its row, and between the card and the screen's edge. */
const GAP = 6;
const EDGE = 8;

function SubmenuBody({ motion, children }: { motion: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    const row = element?.parentElement?.getBoundingClientRect();
    if (!element || !row) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    let x = row.right + GAP;
    let y = row.top - GAP;
    if (x + width > innerWidth - EDGE) x = row.left - GAP - width;
    if (x < EDGE) {
      // Neither side has room (a phone): clear of the whole menu, so none of its rows are hidden.
      const menu = element.parentElement!.closest('[role="menu"]')?.getBoundingClientRect() ?? row;
      x = Math.min(menu.left, innerWidth - width - EDGE);
      y = menu.bottom + GAP;
      if (y + height > innerHeight - EDGE) y = menu.top - GAP - height;
    }
    x = Math.max(EDGE, x);
    y = Math.max(EDGE, Math.min(y, innerHeight - height - EDGE));
    setPlace({ left: x - row.left, top: y - row.top });
  }, []);
  return (
    <div ref={ref} className={`absolute z-50 w-max ${place ? "" : "invisible left-0 top-0"}`} style={place ?? undefined}>
      <div role="menu" className={`${motion} min-w-44 p-1.5 ${card}`}>
        <MenuList>{children}</MenuList>
      </div>
    </div>
  );
}

export function Dialog({
  open, title, onClose, children, wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const { mounted, motion } = usePresence(open);
  if (!mounted || typeof document === "undefined") return null;
  return createPortal(
    <div data-dialog data-floating className={`${motion === "anim-in" ? "anim-dim-in" : "anim-dim-out"} fixed inset-0 z-[50] flex items-center justify-center bg-black/40 p-4`} onPointerDown={onClose}>
      <div role="dialog" aria-label={title} onPointerDown={(e) => e.stopPropagation()}
        className={`${motion} flex max-h-[88vh] max-w-full flex-col gap-4 overflow-y-auto p-5 ${wide ? "w-[760px]" : "w-[420px]"} ${card}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 hover:bg-zinc-200">✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
