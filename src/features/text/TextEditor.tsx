"use client";

import { useEffect, useRef } from "react";
import { paint, type DrawingEngine } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";

/** The on-canvas text input, placed exactly where the text object will be, plus its style panel. */
export function TextEditor({ engine }: { engine: DrawingEngine }) {
  const { textDraft: draft } = useEngineState(engine);
  const ref = useRef<HTMLTextAreaElement>(null);
  const open = draft !== null;

  useEffect(() => {
    if (!open) return;
    const input = ref.current;
    const frame = requestAnimationFrame(() => input?.focus());
    // A press anywhere outside the editor and its panels submits the text.
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (target === input || target.closest("[data-text-ui], [data-toolbar-ui]")) return;
      if (event.button === 1) return; // middle drag still pans while typing
      if (engine.isPickingColor()) return;
      if (target.closest("[data-canvas]")) {
        event.preventDefault();
        event.stopPropagation(); // this click only submits
      }
      engine.commitText();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [engine, open]);

  if (!draft) return null;
  const { font, matrix, text } = draft;
  const lines = text.split("\n");

  return (
    <>
      <textarea
        ref={ref}
        data-text-ui
        aria-label="Text"
        value={text}
        wrap={font.boxWidth ? "soft" : "off"}
        spellCheck={false}
        rows={lines.length}
        cols={Math.max(2, ...lines.map((line) => line.length + 2))}
        onChange={(e) => engine.setDraftText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) {
            e.preventDefault();
            e.stopPropagation();
            engine.commitText();
          }
        }}
        className="absolute left-0 top-0 resize-none overflow-hidden border-0 bg-transparent p-0 outline-1 outline-dashed outline-zinc-400"
        style={{
          transformOrigin: "0 0",
          transform: `matrix(${matrix.join(",")})`,
          color: paint(draft.color),
          textAlign: font.align ?? "left",
          fontFamily: `"${font.family}", sans-serif`,
          fontWeight: font.weight,
          fontStyle: font.italic ? "italic" : "normal",
          fontSize: font.size,
          lineHeight: font.lineHeight,
          letterSpacing: font.letterSpacing,
          // Grows with the text in browsers that support it; rows/cols cover the rest.
          ...(font.boxWidth
            ? ({ fieldSizing: "content", width: font.boxWidth } as object)
            : ({ fieldSizing: "content", minWidth: "2ch" } as object)),
        }}
      />
    </>
  );
}
