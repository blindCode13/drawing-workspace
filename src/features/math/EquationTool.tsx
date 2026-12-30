"use client";

import { useState } from "react";
import type { DrawingEngine } from "@/engine";
import { EQUATION_DRAG, putOnBoard } from "@/features/graph/GraphPanel";
import { Floating } from "./Floating";
import { MathEditor } from "./MathEditor";

/** Toolbar button that writes an equation straight onto the board. */
export function EquationTool({ engine }: { engine: DrawingEngine }) {
  const [open, setOpen] = useState(false);
  const [latex, setLatex] = useState("");
  const place = () => {
    putOnBoard(engine, latex);
    setLatex("");
  };
  return (
    <>
      <button type="button" title="Equation" aria-label="Equation" aria-pressed={open} onClick={() => setOpen((o) => !o)}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-2xl ${open ? "bg-blue-600 text-white" : "text-zinc-600 hover:bg-zinc-100"}`}>
        ∑
      </button>
      {open && (
        <Floating title="New equation" start={{ right: 16, bottom: 420 }} onClose={() => setOpen(false)}>
          <MathEditor value={latex} onChange={setLatex} onDone={place} />
          <button type="button" disabled={!latex} draggable={!!latex} onClick={place}
            onDragStart={(e) => e.dataTransfer.setData(EQUATION_DRAG, latex)}
            className="mt-2 h-10 w-full rounded-xl bg-zinc-200 text-[13px] font-medium disabled:opacity-40">
            Place (or drag onto the board)
          </button>
        </Floating>
      )}
    </>
  );
}
