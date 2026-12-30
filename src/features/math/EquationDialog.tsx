"use client";

import { useState, useSyncExternalStore } from "react";
import type { DrawingEngine } from "@/engine";
import { Dialog } from "@/features/ui/kit";
import { MathEditor } from "./MathEditor";
import { Tex, typeset } from "./tex";

let target: string | null = null;
const listeners = new Set<() => void>();
const set = (id: string | null) => {
  target = id;
  for (const listener of listeners) listener();
};
/** Opens the editor for an equation on the board. */
export const openEquation = (id: string) => set(id);
const useTarget = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => target,
    () => null,
  );

function Body({ engine, id, initial }: { engine: DrawingEngine; id: string; initial: string }) {
  const [latex, setLatex] = useState(initial);
  const [error, setError] = useState("");
  const apply = () =>
    typeset(latex).then(
      (art) => {
        engine.updateMath(id, art);
        set(null);
      },
      () => setError("Couldn’t typeset that. Check the equation."),
    );
  return (
    <>
      <div className="flex min-h-20 items-center justify-center overflow-auto rounded-xl bg-zinc-100 p-4">
        <Tex latex={latex} size={24} />
      </div>
      <MathEditor docked value={latex} onChange={setLatex} onDone={() => void apply()} />
      {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
      <button type="button" onClick={() => void apply()} className="h-10 shrink-0 rounded-xl bg-zinc-200 text-[13px] font-medium hover:bg-zinc-300">
        Save equation
      </button>
    </>
  );
}

export function EquationDialog({ engine }: { engine: DrawingEngine }) {
  const id = useTarget();
  const [shown, setShown] = useState<{ id: string; latex: string } | null>(null);
  const math = id ? engine.getMath(id) : null;
  const [opened, setOpened] = useState(0);
  const [was, setWas] = useState(id);
  if (was !== id) {
    setWas(id);
    if (id) setOpened((n) => n + 1);
  }
  if (math && shown?.id !== math.id) setShown({ id: math.id, latex: math.latex });
  return (
    <Dialog open={!!id} title="Edit equation" onClose={() => set(null)}>
      {shown && <Body key={`${shown.id}:${opened}`} engine={engine} id={shown.id} initial={math?.latex ?? shown.latex} />}
    </Dialog>
  );
}
