"use client";

import { useState } from "react";
import type { DrawingEngine, GraphLimits } from "@/engine";
import { Dialog, field } from "@/features/ui/kit";

const round = (v: number) => String(Math.round(v * 100) / 100);

function Body({ engine, id, onClose }: { engine: DrawingEngine; id: string; onClose: () => void }) {
  // The curve's own limits where set, otherwise what is on screen: always a finite piece.
  const [box, setBox] = useState(() => {
    const view = engine.visibleGraphBox();
    const limits = engine.getState().graphs.find((g) => g.id === id)?.limits ?? {};
    const pick = (k: keyof GraphLimits) => round(limits[k] ?? view[k]);
    return { xMin: pick("xMin"), xMax: pick("xMax"), yMin: pick("yMin"), yMax: pick("yMax") };
  });
  const [error, setError] = useState("");
  const apply = () => {
    const number = (v: string) => (v.trim() === "" ? NaN : Number(v));
    const message = engine.bindOut(id, {
      xMin: number(box.xMin), xMax: number(box.xMax), yMin: number(box.yMin), yMax: number(box.yMax),
    });
    if (message) setError(message);
    else onClose();
  };
  const input = (k: keyof typeof box, label: string) => (
    <label className="flex flex-1 flex-col gap-1 text-xs text-zinc-500">
      {label}
      <input type="number" step="any" value={box[k]} className={`${field} w-full`}
        onChange={(e) => setBox({ ...box, [k]: e.target.value })} onKeyDown={(e) => e.key === "Enter" && apply()} />
    </label>
  );
  return (
    <>
      <p className="text-[13px] text-zinc-500">
        The part inside this window becomes an ordinary drawing you can move, restyle and erase. It no longer follows the equation.
      </p>
      <div className="flex gap-2">{input("xMin", "x from")}{input("xMax", "x to")}</div>
      <div className="flex gap-2">{input("yMin", "y from")}{input("yMax", "y to")}</div>
      {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
      <button type="button" onClick={apply} className="h-10 rounded-xl bg-zinc-200 text-[13px] font-medium hover:bg-zinc-300">
        Bind out
      </button>
    </>
  );
}

export function BindDialog({ engine, id, onClose }: { engine: DrawingEngine; id: string | null; onClose: () => void }) {
  const [shown, setShown] = useState(id);
  if (id && id !== shown) setShown(id);
  return (
    <Dialog open={!!id} title="Bind out" onClose={onClose}>
      {shown && <Body key={shown} engine={engine} id={shown} onClose={onClose} />}
    </Dialog>
  );
}
