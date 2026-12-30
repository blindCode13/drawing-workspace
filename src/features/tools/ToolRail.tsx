"use client";

import type { DrawingEngine, ToolId } from "@/engine";
import { EquationTool } from "@/features/math/EquationTool";
import { EraserIcon, PenIcon, SelectIcon } from "./icons";
import { useEngineState } from "./useDrawingEngine";

const TOOLS: { id: ToolId; label: string; shortcut: string; Icon: typeof PenIcon }[] = [
  { id: "select", label: "Select", shortcut: "V", Icon: SelectIcon },
  { id: "pen", label: "Pen", shortcut: "P", Icon: PenIcon },
  { id: "eraser", label: "Eraser", shortcut: "E", Icon: EraserIcon },
];

/** Vertical tool picker floating on the left edge of the canvas. */
export function ToolRail({ engine }: { engine: DrawingEngine }) {
  const { activeTool, brushSettings } = useEngineState(engine);

  return (
    <nav
      aria-label="Tools"
      className="pointer-events-auto flex flex-col gap-1 rounded-2xl border border-zinc-200 bg-white/95 p-1.5 shadow-lg backdrop-blur"
    >
      {TOOLS.map(({ id, label, shortcut, Icon }) => {
        const active = activeTool === id;
        return (
          <button
            key={id}
            type="button"
            title={`${label} (${shortcut})`}
            aria-label={label}
            aria-pressed={active}
            onClick={() => engine.setTool(id)}
            className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
              active ? "bg-blue-600 text-white shadow-sm" : "text-zinc-600 hover:bg-zinc-100"
            }`}
          >
            <Icon width={22} height={22} />
            {id === "pen" && (
              <span
                className="absolute bottom-1 right-1 h-2.5 w-2.5 rounded-full border border-white ring-1 ring-zinc-300"
                style={{ backgroundColor: brushSettings.color }}
              />
            )}
          </button>
        );
      })}
      <EquationTool engine={engine} />
    </nav>
  );
}
