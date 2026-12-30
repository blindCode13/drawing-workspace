"use client";

import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** A small window that can be dragged anywhere and minimized. */
export function Floating({ title, children, start, onClose }: {
  title: string; children: ReactNode; start: { right: number; bottom: number }; onClose: () => void;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [small, setSmall] = useState(false);
  const last = useRef({ x: 0, y: 0 });
  const [width, setWidth] = useState(360);
  const sizing = useRef({ x: 0, width: 360 });
  return createPortal(
    <div role="group" aria-label={title} style={{ ...start, width, transform: `translate(${offset.x}px, ${offset.y}px)` }}
      onPointerDown={(e) => e.stopPropagation()} onPointerMove={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed z-[70] max-w-[94vw] rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl">
      <div className="flex touch-none cursor-move items-center gap-1 px-3 py-1.5 text-xs font-medium"
        onPointerDown={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) setOffset({ x: e.clientX - last.current.x, y: e.clientY - last.current.y });
        }}>
        <span role="separator" aria-label="Resize" title="Drag to resize" className="-ml-1 cursor-nwse-resize touch-none px-1 text-base text-zinc-400"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            sizing.current = { x: e.clientX, width };
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) setWidth(Math.min(760, Math.max(280, sizing.current.width + sizing.current.x - e.clientX)));
          }}>⤡</span>
        <span className="pointer-events-none mr-auto">⠿ {title}</span>
        <button type="button" aria-label={small ? "Expand" : "Minimize"} className="h-7 w-7 rounded-lg hover:bg-zinc-100"
          onPointerDown={(e) => e.preventDefault()} onClick={() => setSmall((s) => !s)}>{small ? "▢" : "—"}</button>
        <button type="button" aria-label="Close" className="h-7 w-7 rounded-lg hover:bg-zinc-100" onClick={onClose}>×</button>
      </div>
      {!small && <div className="max-h-[75vh] overflow-auto p-2"><div style={{ zoom: width / 360 }}>{children}</div></div>}
    </div>,
    document.body,
  );
}
