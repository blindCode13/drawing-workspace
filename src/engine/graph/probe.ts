import type { Vec2 } from "../geometry/types";
import type { Analysis } from "./analyze";
import { intersections, residual } from "./intersections";
import { tip } from "./vector";
import { sample, type GraphView } from "./sample";
import { GRAPH_UNIT, type GraphExpression } from "./types";

export interface GraphProbe {
  id: string;
  color: string;
  /** Graph units. */
  x: number;
  y: number;
  /** What kind of special point it is, if any. */
  note: "" | "zero" | "y-intercept" | "point" | "intersection";
}

/** How far (screen px) the pointer can be from a curve and still pick it up. */
const REACH = 32;
/** How close (screen px) a value must be to an integer to snap to it. */
const SNAP = 9;

/** Moves a curve point to a whole X, or else a whole Y, when one is very near. */
function snap(G: (x: number, y: number) => number, x: number, y: number, scale: number) {
  const near = Math.min(SNAP, scale * 0.3) / scale;
  /** Secant solve for the other coordinate. */
  const solve = (g: (t: number) => number, start: number) => {
    let a = start, b = start + 1e-5;
    for (let i = 0; i < 12; i++) {
      const ga = g(a), gb = g(b);
      if (ga === gb) break;
      [a, b] = [b, b - (gb * (b - a)) / (gb - ga)];
    }
    return Math.abs(g(b)) < 1e-7 && Math.abs(b - start) <= near * 3 ? b : null;
  };
  const n = Math.round(x), m = Math.round(y);
  if (Math.abs(x - n) <= near) {
    const other = solve((t) => G(n, t), y);
    if (other !== null) return { x: n, y: Math.abs(other - Math.round(other)) < 1e-7 ? Math.round(other) : other };
  }
  if (Math.abs(y - m) <= near) {
    const other = solve((t) => G(t, m), x);
    if (other !== null) return { x: other, y: m };
  }
  return { x, y };
}

/** Finds the curve point under the pointer, preferring zeros and intercepts close by. */
export function probe(
  expressions: readonly GraphExpression[],
  analyses: ReadonlyMap<string, Analysis>,
  view: GraphView,
  pointer: Vec2,
): GraphProbe | null {
  const scale = view.zoom * GRAPH_UNIT;
  const ux = (pointer.x - view.panX) / scale;
  let best: (GraphProbe & { d: number }) | null = null;
  const offer = (e: GraphExpression, x: number, y: number, note: GraphProbe["note"], bonus = 0) => {
    const d = Math.hypot(view.panX + x * scale - pointer.x, view.panY - y * scale - pointer.y) - bonus;
    if (d <= REACH && (!best || d < best.d)) best = { id: e.id, color: e.color, x, y, note, d };
  };

  for (const p of intersections(expressions, analyses, view)) {
    const owner = expressions.find((e) => e.plotted && analyses.get(e.id)?.plot);
    if (owner) offer(owner, p.x, p.y, "intersection", 16);
  }
  for (const e of expressions) {
    const plot = analyses.get(e.id)?.plot;
    if (!e.plotted || !plot) continue;
    if (plot.kind === "points") {
      for (const p of plot.points) offer(e, p.x, p.y, "point", 4);
      continue;
    }
    if (plot.kind === "vector") {
      const end = tip(plot);
      offer(e, end.x, end.y, "point", 4);
      offer(e, plot.at.x, plot.at.y, "point", 4);
      continue;
    }
    const within = (x: number, y: number) =>
      Number.isFinite(x) && Number.isFinite(y) &&
      !(x < (e.limits.xMin ?? -Infinity) || x > (e.limits.xMax ?? Infinity) ||
        y < (e.limits.yMin ?? -Infinity) || y > (e.limits.yMax ?? Infinity));

    if (plot.kind === "y") {
      if (within(0, plot.f(0))) offer(e, 0, plot.f(0), "y-intercept", 4);
      // A sign change nearby is a zero: close in by halving.
      let a = ux - REACH / scale, b = ux + REACH / scale;
      let fa = plot.f(a);
      if (fa * plot.f(b) <= 0) {
        for (let i = 0; i < 40; i++) {
          const m = (a + b) / 2, fm = plot.f(m);
          if (fa * fm <= 0) b = m;
          else [a, fa] = [m, fm];
        }
        const zero = Number(((a + b) / 2).toPrecision(12));
        if (Math.abs(plot.f(zero)) * scale < 1 && within(zero, 0)) offer(e, zero, 0, "zero", 4);
      }
    }
    // Nearest point on the drawn curve, then the exact value there.
    for (const line of sample(plot, e.limits, view).lines) {
      for (let i = 1; i < line.length; i++) {
        const p = line[i - 1], q = line[i];
        const dx = q.x - p.x, dy = q.y - p.y;
        const t = Math.max(0, Math.min(1, ((pointer.x - p.x) * dx + (pointer.y - p.y) * dy) / (dx * dx + dy * dy || 1)));
        const sx = p.x + dx * t, sy = p.y + dy * t;
        if (Math.hypot(sx - pointer.x, sy - pointer.y) > REACH) continue;
        if (plot.kind === "y") {
          const x = (sx - view.panX) / scale;
          const y = plot.f(x);
          if (within(x, y)) offer(e, x, y, "");
        } else if (plot.kind === "implicit") {
          const x = (sx - view.panX) / scale, y = (view.panY - sy) / scale;
          if (within(x, y)) offer(e, x, y, "");
        } else {
          const y = (view.panY - sy) / scale;
          const x = plot.f(y);
          if (within(x, y)) offer(e, x, y, "");
        }
      }
    }
  }
  if (!best) return null;
  const { d, ...found } = best as GraphProbe & { d: number };
  void d;
  const plot = analyses.get(found.id)?.plot;
  if (found.note === "" && plot && plot.kind !== "points" && plot.kind !== "vector") {
    return { ...found, ...snap(residual(plot), found.x, found.y, scale) };
  }
  return found;
}
