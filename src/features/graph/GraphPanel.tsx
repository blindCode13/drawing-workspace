"use client";

import {
  ClipboardCopy, CopyPlus, Keyboard, LineChart, MoreHorizontal, Move, PinOff, Plus, RotateCcw, SquarePlus, Trash2, Unlink,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { Analysis, DrawingEngine, GraphExpression, GraphLimits } from "@/engine";
import { Tex, typeset } from "@/features/math/tex";
import { attachKeyboard, type KeyboardTarget } from "@/features/math/keyboardStore";
import { MathEditor } from "@/features/math/MathEditor";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { card, MenuList, MenuRow, useClickPanel } from "@/features/ui/kit";
import { Collapsible, Floating } from "@/features/ui/motion";
import { movedLatex } from "@/engine/graph/move";
import { ColorPicker } from "@/features/color/ColorControls";
import { BindDialog } from "./BindDialog";

/** Drag data type for putting an equation on the board. */
export const EQUATION_DRAG = "application/x-equation";

export const coordinate = (v: number) => String(Number(v.toPrecision(6)));

export function putOnBoard(engine: DrawingEngine, latex: string, at?: { x: number; y: number }) {
  if (!latex.trim()) return;
  typeset(latex).then((art) => engine.addMath(art, at), () => console.warn("Couldn't typeset the equation"));
}

const action =
  "flex h-8 min-w-0 flex-1 @max-[15rem]:flex-none items-center justify-center gap-1.5 rounded-lg px-2 text-xs enabled:hover:bg-zinc-200 disabled:opacity-30";
const iconButton = "flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900";

function Menu({ engine, expression, plottable, onBind, onLimits }: {
  engine: DrawingEngine; expression: GraphExpression; plottable: boolean; onBind: () => void; onLimits: () => void;
}) {
  const { open, setOpen, anchor } = useClickPanel();
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const run = (work: () => void) => () => {
    setOpen(false);
    work();
  };
  return (
    <div ref={(node) => { anchor.current = node; setElement(node); }} className="shrink-0">
      <button type="button" aria-label="Equation options" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${iconButton} ${open ? "bg-zinc-200 text-zinc-900" : ""}`}>
        <MoreHorizontal size={15} />
      </button>
      <Floating anchor={element} open={open} side="left" className={card}>
        <div role="menu" className="w-48 p-1.5">
          <MenuList>
            <MenuRow icon={<LineChart size={15} />} label="Set limits" onClick={run(onLimits)} />
            <MenuRow icon={<Unlink size={15} />} label="Bind out" disabled={!plottable} onClick={run(onBind)} />
            <MenuRow icon={<ClipboardCopy size={15} />} label="Copy points" disabled={!expression.pins.length}
              onClick={run(() => void navigator.clipboard?.writeText(
                expression.pins.map((p) => `${coordinate(p.x)}\t${coordinate(p.y)}`).join("\n")))} />
            <MenuRow icon={<PinOff size={15} />} label="Unlock all points" disabled={!expression.pins.length}
              onClick={run(() => engine.updateExpression(expression.id, { pins: [] }))} />
            <MenuRow icon={<Trash2 size={15} />} label="Delete" danger onClick={run(() => engine.removeExpression(expression.id))} />
          </MenuList>
        </div>
      </Floating>
    </div>
  );
}

function Limits({ engine, expression }: { engine: DrawingEngine; expression: GraphExpression }) {
  const set = (key: keyof GraphLimits, text: string) => {
    const value = text.trim() === "" ? undefined : Number(text);
    if (value === undefined || Number.isFinite(value)) {
      engine.updateExpression(expression.id, { limits: { ...expression.limits, [key]: value } });
    }
  };
  const input = (key: keyof GraphLimits, label: string) => (
    <input type="number" step="any" aria-label={label} placeholder={label} defaultValue={expression.limits[key] ?? ""}
      onBlur={(e) => set(key, e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="ws-number h-8 w-full min-w-0 rounded-lg bg-white px-2 text-xs ring-1 ring-zinc-200 outline-none focus:ring-2 focus:ring-zinc-400" />
  );
  return (
    <div className="grid grid-cols-2 gap-1.5 pt-2">
      {input("xMin", "x from")}{input("xMax", "x to")}{input("yMin", "y from")}{input("yMax", "y to")}
    </div>
  );
}

/** The field being edited, with the equation keyboard serving it. */
function Editor({ value, onChange, onDone, active }: {
  value: string; onChange: (latex: string) => void; onDone: () => void; active: boolean;
}) {
  const [target, setTarget] = useState<KeyboardTarget | null>(null);
  const [keyboard, setKeyboard] = useState(true);
  useEffect(() => {
    if (target && keyboard && active) return attachKeyboard({ target, close: () => setKeyboard(false) });
  }, [target, keyboard, active]);
  return (
    <div data-text-ui className="flex min-w-0 flex-1 items-center @max-[15rem]:order-last @max-[15rem]:basis-full rounded-lg bg-white ring-1 ring-zinc-300">
      <MathEditor value={value} onChange={onChange} onDone={onDone} onReady={setTarget} />
      <button type="button" aria-label="Equation keyboard" title="Equation keyboard" aria-pressed={keyboard}
        onClick={() => setKeyboard((k) => !k)} className={`${iconButton} mr-1 ${keyboard ? "bg-zinc-200 text-zinc-900" : ""}`}>
        <Keyboard size={15} />
      </button>
    </div>
  );
}

function Row({ engine, expression, analysis, editing, active, onEdit, onDone, onBind }: {
  engine: DrawingEngine;
  expression: GraphExpression;
  analysis: Analysis | undefined;
  editing: boolean;
  active: boolean;
  onEdit: () => void;
  onDone: () => void;
  onBind: () => void;
}) {
  const limited = Object.values(expression.limits).some((v) => v !== undefined);
  const [limits, setLimits] = useState(limited);
  const { id, latex, color, plotted, pins } = expression;
  const plottable = !!analysis?.plot;
  const slider = analysis?.slider;
  const picker = useClickPanel();
  const [swatch, setSwatch] = useState<HTMLDivElement | null>(null);
  const shown = expression.move ? movedLatex(latex, expression.move) : latex;
  const changed = !!expression.move || expression.origin !== undefined;
  const reset = () => engine.updateExpression(id, { latex: expression.origin ?? latex, move: undefined, origin: undefined, bend: undefined });

  return (
    <div className={`anim-row shrink-0 rounded-xl border p-2 ${editing ? "border-zinc-300 bg-zinc-100" : "border-zinc-200"}`}>
      {/* Color, equation, options. */}
      {/* In a narrow panel the equation takes a line of its own, under the color and menu. */}
      <div className="flex items-center gap-1.5 @max-[15rem]:flex-wrap @max-[15rem]:justify-between">
        <div ref={(node) => { picker.anchor.current = node; setSwatch(node); }} className="shrink-0">
          <button type="button" title="Curve color" aria-label="Curve color" aria-expanded={picker.open}
            onClick={() => picker.setOpen((o) => !o)}
            className="block h-6 w-6 rounded-full border border-zinc-300 aria-expanded:ring-2 aria-expanded:ring-zinc-400"
            style={{ background: color }} />
        </div>
        {editing ? (
          <Editor value={shown} active={active} onDone={onDone}
            onChange={(next) => {
              if (next !== shown) engine.updateExpression(id, expression.move ? { latex: next, move: undefined, origin: expression.origin ?? latex } : { latex: next });
            }} />
        ) : (
          <button type="button" onClick={onEdit} aria-label="Edit equation"
            className="flex min-h-10 min-w-0 flex-1 items-center overflow-x-auto @max-[15rem]:order-last @max-[15rem]:basis-full rounded-lg px-2 text-left hover:bg-zinc-100">
            {latex ? <Tex latex={shown} /> : <span className="text-[13px] text-zinc-400">Tap to type an equation</span>}
          </button>
        )}
        <Menu engine={engine} expression={expression} plottable={plottable} onBind={onBind} onLimits={() => setLimits((l) => !l)} />
      </div>

      {/* A panel of its own, outside the sidebar, level with the color button. */}
      <Floating anchor={swatch} open={picker.open && active} side="left" className={card}>
        <div className="p-2">
          <ColorPicker engine={engine} value={color}
            onChange={(next) => /^#[0-9a-f]{6}/i.test(next) && engine.updateExpression(id, { color: next.slice(0, 7) })} />
        </div>
      </Floating>

      {analysis?.message && <p className="anim-in px-1 pt-1.5 text-xs text-zinc-500">{analysis.message}</p>}
      {analysis?.value !== null && analysis?.value !== undefined && !slider && (
        <p className="px-1 pt-1.5 text-right text-xs tabular-nums text-zinc-500">= {coordinate(analysis.value)}</p>
      )}
      {!!analysis?.missing.length && (
        <div className="flex flex-wrap gap-1 pt-1.5">
          {analysis.missing.map((name) => (
            <button key={name} type="button" onClick={() => engine.addExpression(`${name.length > 1 && !name.includes("_") ? `\\${name}` : name}=1`)}
              className="rounded-lg bg-zinc-200 px-2 py-1 text-xs hover:bg-zinc-300">
              Add slider: {name}
            </button>
          ))}
        </div>
      )}
      {slider && (
        <input type="range" aria-label={`${slider.name} slider`} min={-10} max={10} step={0.1} value={slider.value}
          className="ws-range mt-1.5" style={{ "--fill": `${Math.min(100, Math.max(0, (slider.value + 10) * 5))}%` } as React.CSSProperties}
          onChange={(e) => engine.updateExpression(id, { latex: `${latex.slice(0, latex.indexOf("="))}=${e.target.value}` })} />
      )}

      <Collapsible open={limits}>
        <Limits engine={engine} expression={expression} />
      </Collapsible>

      {pins.length > 0 && (
        <ul className="anim-in flex flex-wrap gap-1 pt-2">
          {pins.map((p) => (
            <li key={`${p.x},${p.y}`}>
              <button type="button" title="Unlock point" onClick={() => engine.togglePin(id, p)}
                className="rounded-md bg-zinc-200 px-1.5 py-0.5 text-[11px] tabular-nums hover:bg-zinc-300">
                ({coordinate(p.x)}, {coordinate(p.y)}) ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 flex gap-1 @max-[15rem]:flex-col border-t border-zinc-200 pt-2">
        <button type="button" aria-pressed={plotted} disabled={!plottable && !plotted}
          onClick={() => {
            engine.updateExpression(id, { plotted: !plotted });
            // Ready to read the curve: hover shows points, click locks them.
            if (!plotted) engine.setTool("select");
          }} className={`${action} ${plotted ? "bg-zinc-200 font-medium" : ""}`}>
          <LineChart size={14} /> {plotted ? "Plotted" : "Plot"}
        </button>
        <button type="button" draggable={!!latex} disabled={!latex} title="Click, or drag onto the board"
          onClick={() => putOnBoard(engine, latex)}
          onDragStart={(e) => {
            e.dataTransfer.setData(EQUATION_DRAG, latex);
            e.dataTransfer.effectAllowed = "copy";
          }}
          className={action}>
          <SquarePlus size={14} /> Place
        </button>
        {plotted && plottable && (
          <button type="button" aria-pressed={!!expression.editing} onClick={() => engine.updateExpression(id, { editing: !expression.editing })}
            className={`${action} ${expression.editing ? "bg-zinc-200 font-medium" : ""}`}>
            <Move size={14} /> {expression.editing ? "Done" : "Move"}
          </button>
        )}
      </div>

      {changed && (
        <div className="anim-in mt-1 flex gap-1">
          <button type="button" className={action} onClick={reset}>
            <RotateCcw size={14} /> Reset
          </button>
          <button type="button" className={action} title="Keep this as a new equation and restore the original"
            onClick={() => {
              engine.addExpression(shown, true);
              reset();
            }}>
            <CopyPlus size={14} /> Keep as new
          </button>
        </div>
      )}
    </div>
  );
}

/** `active` is false while the side panel is closed. */
export function GraphPanel({ engine, active }: { engine: DrawingEngine; active: boolean }) {
  const { graphs, analyses } = useEngineState(engine);
  const [editing, setEditing] = useState<string | null>(null);
  const [binding, setBinding] = useState<string | null>(null);

  return (
    <div className="flex min-h-full flex-col gap-2">
      {!graphs.length && <p className="px-2 py-6 text-center text-xs text-zinc-500">Add an equation to plot it or place it on the board.</p>}
      {graphs.map((expression) => (
        <Row key={expression.id} engine={engine} expression={expression} analysis={analyses.get(expression.id)}
          editing={editing === expression.id} active={active} onEdit={() => setEditing(expression.id)} onDone={() => setEditing(null)} onBind={() => setBinding(expression.id)} />
      ))}
      <button type="button" onClick={() => setEditing(engine.addExpression())}
        className="sticky bottom-0 mt-auto flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-zinc-100 text-[13px] font-medium hover:bg-zinc-200">
        <Plus size={16} /> Add equation
      </button>
      <BindDialog engine={engine} id={binding} onClose={() => setBinding(null)} />
    </div>
  );
}
