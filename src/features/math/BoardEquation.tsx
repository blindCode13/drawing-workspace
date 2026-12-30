"use client";

import { useEffect, useRef } from "react";
import { paint, type DrawingEngine } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { attachKeyboard, type KeyboardTarget } from "./keyboardStore";
import { MathEditor } from "./MathEditor";
import { typeset } from "./tex";

/**
 * The equation tool on the board. Choosing the tool brings up the keyboard; the equation is typed in
 * place, like text, and becomes an object when you press outside it.
 */
export function BoardEquation({ engine }: { engine: DrawingEngine }) {
  const { activeTool, mathDraft: draft } = useEngineState(engine);
  const active = activeTool === "equation";
  const open = draft !== null;
  const field = useRef<KeyboardTarget | null>(null);
  /** Keys pressed before there was anywhere to type them. */
  const queued = useRef<string[]>([]);

  useEffect(() => {
    if (!active) return;
    void typeset("x"); // warm up, so the first equation can't be lost to a slow load
    const finish = () => {
      engine.commitEquation();
      if (engine.getState().activeTool === "equation") engine.setTool("select");
    };
    return attachKeyboard({
      close: finish,
      target: {
        insert: (latex) => {
          if (field.current) return field.current.insert(latex);
          queued.current.push(latex);
          engine.startEquation();
        },
        clear: () => field.current?.clear(),
        command: (name) => field.current?.command(name),
        done: () => engine.commitEquation(),
      },
    });
  }, [engine, active]);

  // Keep the engine's typeset copy current: it is what gets committed.
  const latex = draft?.latex;
  useEffect(() => {
    if (latex) typeset(latex).then((art) => engine.setEquationArt(art), () => {});
  }, [engine, latex]);

  useEffect(() => {
    if (!open) return;
    // A press anywhere outside the equation and its keyboard submits it, as with text.
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (target.closest("[data-text-ui], [data-toolbar-ui]") || event.button === 1) return;
      if (target.closest("[data-canvas]")) {
        event.preventDefault();
        event.stopPropagation(); // this click only submits
      }
      engine.commitEquation();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [engine, open]);

  if (!draft) return null;
  return (
    <div
      data-text-ui
      className="absolute left-0 top-0 flex w-max min-w-24 outline-1 outline-dashed outline-zinc-400"
      style={{ transformOrigin: "0 0", transform: `matrix(${draft.matrix.join(",")})`, color: paint("#111827") }}
    >
      <div className="math-board flex">
        <MathEditor
          key={draft.id ?? "new"}
          value={draft.latex}
          onChange={(next) => engine.setEquationDraft(next)}
          onDone={() => engine.commitEquation()}
          onReady={(target) => {
            field.current = target;
            for (const key of queued.current.splice(0)) target.insert(key);
            return () => {
              field.current = null;
            };
          }}
        />
      </div>
    </div>
  );
}
