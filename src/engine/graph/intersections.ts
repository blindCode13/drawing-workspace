import type { Analysis, Plot } from "./analyze";
import { sample, type GraphView } from "./sample";
import { GRAPH_UNIT, type GraphExpression } from "./types";

export type Residual = (x: number, y: number) => number;

/** Every curve as G(x, y) = 0, so all kinds can be solved the same way. */
export function residual(plot: Exclude<Plot, { kind: "points" | "vector" }>): Residual {
  if (plot.kind === "y") return (x, y) => y - plot.f(x);
  if (plot.kind === "x") return (x, y) => x - plot.f(y);
  return plot.F;
}

/** Newton's method for the point where both are zero. */
function solve(F: Residual, G: Residual, x: number, y: number) {
  const h = 1e-6;
  for (let i = 0; i < 20; i++) {
    const f = F(x, y), g = G(x, y);
    const fx = (F(x + h, y) - f) / h, fy = (F(x, y + h) - f) / h;
    const gx = (G(x + h, y) - g) / h, gy = (G(x, y + h) - g) / h;
    const det = fx * gy - fy * gx;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) break;
    x -= (f * gy - g * fy) / det;
    y -= (g * fx - f * gx) / det;
  }
  return Math.abs(F(x, y)) < 1e-6 && Math.abs(G(x, y)) < 1e-6 ? { x, y } : null;
}

const tidy = (v: number) => (Math.abs(v - Math.round(v)) < 1e-7 ? Math.round(v) : v);
let cache: { list: readonly GraphExpression[]; key: string; found: { x: number; y: number }[] } | null = null;

/** Where two plotted curves cross inside the view, in graph units. */
export function intersections(list: readonly GraphExpression[], analyses: ReadonlyMap<string, Analysis>, view: GraphView) {
  const key = [view.zoom, view.panX, view.panY, view.width, view.height].join();
  if (cache && cache.list === list && cache.key === key) return cache.found;
  const scale = view.zoom * GRAPH_UNIT;
  const curves = list.flatMap((e) => {
    const plot = analyses.get(e.id)?.plot;
    return e.plotted && plot && plot.kind !== "points" && plot.kind !== "vector"
      ? [{ G: residual(plot), lines: sample(plot, e.limits, view).lines }] : [];
  });
  const found: { x: number; y: number }[] = [];
  const segments = (lines: (typeof curves)[number]["lines"]) => lines.flatMap((l) => l.slice(1).map((q, i) => [l[i], q] as const));
  for (let a = 0; a < curves.length; a++) {
    for (let b = a + 1; b < curves.length; b++) {
      const others = segments(curves[b].lines);
      for (const [p, q] of segments(curves[a].lines)) {
        for (const [r, s] of others) {
          if (Math.max(p.x, q.x) < Math.min(r.x, s.x) || Math.min(p.x, q.x) > Math.max(r.x, s.x) ||
              Math.max(p.y, q.y) < Math.min(r.y, s.y) || Math.min(p.y, q.y) > Math.max(r.y, s.y)) continue;
          const dx = q.x - p.x, dy = q.y - p.y, ex = s.x - r.x, ey = s.y - r.y;
          const det = dx * ey - dy * ex;
          if (!det) continue;
          const t = ((r.x - p.x) * ey - (r.y - p.y) * ex) / det, u = ((r.x - p.x) * dy - (r.y - p.y) * dx) / det;
          if (t < 0 || t > 1 || u < 0 || u > 1 || found.length >= 100) continue;
          const sx = (p.x + dx * t - view.panX) / scale, sy = (view.panY - p.y - dy * t) / scale;
          const hit = solve(curves[a].G, curves[b].G, sx, sy);
          if (!hit || Math.hypot(hit.x - sx, hit.y - sy) * scale > 6) continue;
          if (!found.some((o) => Math.hypot(o.x - hit.x, o.y - hit.y) * scale < 3)) found.push({ x: tidy(hit.x), y: tidy(hit.y) });
        }
      }
    }
  }
  cache = { list, key, found };
  return found;
}
