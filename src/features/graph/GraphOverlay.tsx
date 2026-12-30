"use client";

import { useEffect, useState, type RefObject } from "react";
import { GRAPH_UNIT, type GraphExpression, type DrawingEngine, type GraphProbe } from "@/engine";
import { bend, canBend } from "@/engine/graph/bend";
import { tip, vectorLatex } from "@/engine/graph/vector";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { coordinate, EQUATION_DRAG, putOnBoard } from "./GraphPanel";

/**
 * The point that follows the pointer along a curve, and the points locked by right-clicking.
 * Also receives equations dragged from the panel.
 */
export function GraphOverlay({ engine, containerRef }: { engine: DrawingEngine; containerRef: RefObject<HTMLElement | null> }) {
  const { graphs, analyses, zoom, pan, graphCursor } = useEngineState(engine);
  const [hover, setHover] = useState<GraphProbe | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const local = (e: { clientX: number; clientY: number }) => {
      const rect = container.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onBoard = (e: Event) => e.target instanceof Element && !!e.target.closest("[data-canvas]");
    // The point shows with any tool, so curves can be read while drawing.
    const move = (e: PointerEvent) => setHover(onBoard(e) && !e.buttons ? engine.probeGraph(local(e)) : null);
    // Right-click near a curve locks a point; elsewhere the menu opens as usual. Fingers place points
    // with two taps instead, so a long press must not lock one by accident.
    let finger = false;
    const press = (e: PointerEvent) => (finger = e.pointerType === "touch");
    const lock = (e: MouseEvent) => {
      const found = !finger && onBoard(e) ? engine.probeGraph(local(e)) : null;
      if (!found) return;
      e.preventDefault();
      e.stopPropagation();
      if (found.note === "intersection") engine.pinIntersection({ x: found.x, y: found.y });
      else engine.togglePin(found.id, { x: found.x, y: found.y });
    };
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes(EQUATION_DRAG)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      const latex = e.dataTransfer?.getData(EQUATION_DRAG);
      if (!latex) return;
      e.preventDefault();
      putOnBoard(engine, latex, local(e));
    };
    container.addEventListener("pointerdown", press, true);
    container.addEventListener("pointermove", move);
    container.addEventListener("contextmenu", lock, true);
    container.addEventListener("dragover", over);
    container.addEventListener("drop", drop);
    return () => {
      container.removeEventListener("pointerdown", press, true);
      container.removeEventListener("pointermove", move);
      container.removeEventListener("contextmenu", lock, true);
      container.removeEventListener("dragover", over);
      container.removeEventListener("drop", drop);
    };
  }, [engine, containerRef]);

  const scale = zoom * GRAPH_UNIT;
  const place = (x: number, y: number) => ({ left: pan.x + x * scale, top: pan.y - y * scale });
  const point = (x: number, y: number, color: string, locked: boolean, note: string, key: string) => (
    <div key={key} className="absolute" style={place(x, y)}>
      <span className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${locked ? "h-3.5 w-3.5" : "h-3 w-3"}`}
        style={{ background: color }} />
      {/* Near the right edge of the screen the label opens leftwards. */}
      <span className={`${locked ? "" : "anim-in"} absolute bottom-2.5 ${place(x, y).left > innerWidth - 200 ? "right-2.5" : "left-2.5"} whitespace-nowrap rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs tabular-nums text-zinc-900 shadow-lg`}>
        ({coordinate(x)}, {coordinate(y)}){note && <span className="ml-1.5 text-zinc-400">{note}</span>}
      </span>
    </div>
  );
  /** Move and rotate handles for one equation. */
  const handles = (g: GraphExpression) => {
    const plot = analyses.get(g.id)?.plot;
    if (!plot) return null;
    const move = g.move ?? { x: 0, y: 0, deg: 0 };
    const center = plot.kind === "vector" ? plot.at : move;
    const a = (move.deg * Math.PI) / 180;
    const knob = plot.kind === "vector" ? tip(plot) : { x: move.x + (90 / scale) * Math.cos(a), y: move.y + (90 / scale) * Math.sin(a) };
    const drag = (turn: boolean) => (event: React.PointerEvent<HTMLButtonElement>) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const rect = containerRef.current!.getBoundingClientRect();
      const x = (event.clientX - rect.left - pan.x) / scale, y = (pan.y - event.clientY + rect.top) / scale;
      const near = (v: number) => (Math.abs(v - Math.round(v)) * scale < 9 ? Math.round(v) : Number(v.toFixed(2)));
      if (plot.kind === "vector") {
        // Dragging the tip turns and stretches; z stays as it is.
        const next = turn
          ? { ...plot, x: near(x - plot.at.x + 0.354 * plot.z), y: near(y - plot.at.y + 0.354 * plot.z) }
          : { ...plot, at: { x: near(x), y: near(y) } };
        engine.updateExpression(g.id, { latex: vectorLatex(next), origin: g.origin ?? g.latex });
      } else {
        const deg = Math.round((Math.atan2(y - move.y, x - move.x) * 180) / Math.PI);
        engine.updateExpression(g.id, { move: turn ? { ...move, deg } : { ...move, x: near(x), y: near(y) } });
      }
    };
    /** A locked point drags its curve along with it. */
    const pinned = plot.kind === "vector" ? [] : g.pins.map((p, i) => (
      <button key={`${g.id}p${i}`} type="button" aria-label="Drag point" title="Drag to reshape the curve"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const rect = containerRef.current!.getBoundingClientRect();
          const x = (e.clientX - rect.left - pan.x) / scale, y = (pan.y - e.clientY + rect.top) / scale;
          const source = g.bend?.base ?? g.latex;
          if ((plot.kind === "y" || plot.kind === "x") && !g.move && canBend(source)) {
            // Only the dragged point moves; the others hold the curve where they are.
            const flip = (q: { x: number; y: number }) => (plot.kind === "x" ? { x: q.y, y: q.x } : q);
            const to = { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
            const next = bend(g, plot.f, plot.kind === "x" ? "y" : "x", g.pins.filter((_, j) => j !== i).map(flip), flip(to));
            if (next) engine.updateExpression(g.id, { ...next, origin: g.origin ?? g.latex, pins: g.pins.map((q, j) => (j === i ? to : q)) });
            return;
          }
          engine.updateExpression(g.id, { move: { ...move, x: Number((move.x + x - p.x).toFixed(2)), y: Number((move.y + y - p.y).toFixed(2)) } });
        }}
        style={{ ...place(p.x, p.y), background: g.color }}
        className="pointer-events-auto absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 touch-none cursor-grab rounded-full border-2 border-white shadow" />
    ));
    return pinned.concat([false, true].map((turn) => {
      const at = turn ? knob : center;
      return (
        <button key={`${g.id}${turn}`} type="button" aria-label={turn ? "Rotate" : "Move"} title={turn ? "Rotate" : "Move"}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag(turn)}
          style={{ ...place(at.x, at.y), borderColor: g.color }}
          className="pointer-events-auto absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 touch-none cursor-grab items-center justify-center rounded-full border-2 bg-white text-sm text-zinc-900 shadow-lg">
          {turn ? "↻" : "✥"}
        </button>
      );
    }));
  };
  const plotted = (p: GraphProbe | null) => (p && graphs.some((g) => g.id === p.id && g.plotted) ? p : null);
  const touched = plotted(graphCursor);
  const shown = touched ?? plotted(hover);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {graphs.filter((g) => g.plotted && g.editing).map(handles)}
      {engine.graphIntersections().map((p) => (
        <span key={`x${p.x},${p.y}`} title="Intersection" style={place(p.x, p.y)}
          className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-zinc-900 bg-amber-300 shadow" />
      ))}
      {graphs.filter((g) => g.plotted).flatMap((g) => g.pins.map((p) => point(p.x, p.y, g.color, true, "", `${g.id}:${p.x},${p.y}`)))}
      {shown && point(shown.x, shown.y, shown.color, false, touched ? "tap again to place" : shown.note === "point" ? "" : shown.note, "hover")}
    </div>
  );
}
