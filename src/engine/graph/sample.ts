import type { Vec2 } from "../geometry/types";
import type { Plot } from "./analyze";
import { GRAPH_UNIT, type GraphLimits } from "./types";

export interface GraphView {
  zoom: number;
  panX: number;
  panY: number;
  width: number;
  height: number;
}

/** Longest time spent on one curve before drawing it more coarsely. */
const BUDGET_MS = 40;

/** A curve as screen polylines. Gaps (undefined values, asymptotes, limits) split it. */
export function sample(plot: Plot, limits: GraphLimits, view: GraphView): { lines: Vec2[][]; coarse: boolean } {
  if (plot.kind === "points" || plot.kind === "vector") return { lines: [], coarse: false };
  const scale = view.zoom * GRAPH_UNIT;
  if (plot.kind === "implicit") return contour(plot.F, limits, view);
  const alongX = plot.kind === "y";
  const length = alongX ? view.width : view.height;
  const across = alongX ? view.height : view.width;
  const toUnit = (s: number) => (alongX ? (s - view.panX) / scale : (view.panY - s) / scale);
  const toScreen = (v: number) => (alongX ? view.panY - v * scale : view.panX + v * scale);
  const [inLow, inHigh] = alongX ? [limits.xMin, limits.xMax] : [limits.yMin, limits.yMax];
  const [outLow, outHigh] = alongX ? [limits.yMin, limits.yMax] : [limits.xMin, limits.xMax];

  // Screen range covered by the independent variable, after limits.
  const a = inLow === undefined ? undefined : alongX ? view.panX + inLow * scale : view.panY - inLow * scale;
  const b = inHigh === undefined ? undefined : alongX ? view.panX + inHigh * scale : view.panY - inHigh * scale;
  const from = Math.max(0, (alongX ? a : b) ?? 0);
  const to = Math.min(length, (alongX ? b : a) ?? length);
  if (!(to > from)) return { lines: [], coarse: false };

  for (let step = 1; ; step *= 4) {
    const started = performance.now();
    const lines: Vec2[][] = [];
    let line: Vec2[] = [];
    let previous: { s: number; v: number; value: number } | null = null;
    const cut = () => {
      if (line.length > 1) lines.push(line);
      line = [];
    };
    let late = false;
    const count = Math.ceil((to - from) / step);
    for (let i = 0; i <= count; i++) {
      if (i % 64 === 0 && step < 16 && performance.now() - started > BUDGET_MS) {
        late = true;
        break;
      }
      const s = Math.min(to, from + i * step);
      const value = plot.f(toUnit(s));
      const inside = Number.isFinite(value) && (outLow === undefined || value >= outLow) && (outHigh === undefined || value <= outHigh);
      if (!inside) {
        cut();
        previous = null;
        continue;
      }
      const v = toScreen(value);
      // A big jump whose midpoint isn't in between is an asymptote, not a steep line.
      if (previous && Math.abs(v - previous.v) > across / 2) {
        const middle = toScreen(plot.f(toUnit((s + previous.s) / 2)));
        const low = Math.min(v, previous.v), high = Math.max(v, previous.v);
        const jumps = !(middle >= low && middle <= high) || (Math.sign(value) !== Math.sign(previous.value) && high - low > across * 4);
        if (jumps) cut();
      }
      const clamped = Math.max(-across, Math.min(across * 2, v));
      line.push(alongX ? { x: s, y: clamped } : { x: clamped, y: s });
      previous = { s, v, value };
    }
    if (late) continue;
    cut();
    return { lines, coarse: step > 1 };
  }
}

/** Marching squares over the screen for F(x, y) = 0, joined into polylines. */
function contour(F: (x: number, y: number) => number, limits: GraphLimits, view: GraphView) {
  const scale = view.zoom * GRAPH_UNIT;
  const left = Math.max(0, view.panX + (limits.xMin ?? -Infinity) * scale);
  const right = Math.min(view.width, view.panX + (limits.xMax ?? Infinity) * scale);
  const top = Math.max(0, view.panY - (limits.yMax ?? Infinity) * scale);
  const bottom = Math.min(view.height, view.panY - (limits.yMin ?? -Infinity) * scale);
  if (!(right > left && bottom > top)) return { lines: [] as Vec2[][], coarse: false };
  const at = (x: number, y: number) => F((x - view.panX) / scale, (view.panY - y) / scale);
  const cell = Math.max(4, Math.sqrt(((right - left) * (bottom - top)) / 60000));
  const nx = Math.ceil((right - left) / cell), ny = Math.ceil((bottom - top) / cell);
  const xs = Array.from({ length: nx + 1 }, (_, i) => Math.min(right, left + i * cell));
  const ys = Array.from({ length: ny + 1 }, (_, j) => Math.min(bottom, top + j * cell));
  const values = ys.map((y) => xs.map((x) => at(x, y)));

  const points = new Map<string, Vec2>();
  const links = new Map<string, string[]>();
  /** Where the curve crosses one cell edge, if it does. */
  const cross = (key: string, x1: number, y1: number, a: number, x2: number, y2: number, b: number) => {
    if (!Number.isFinite(a) || !Number.isFinite(b) || a >= 0 === b >= 0) return null;
    const t = a / (a - b);
    const p = { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t };
    // A sign flip through infinity is an asymptote, not part of the curve.
    if (!(Math.abs(at(p.x, p.y)) <= Math.max(Math.abs(a), Math.abs(b)))) return null;
    points.set(key, p);
    return key;
  };
  const link = (a: string, b: string) => {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const [x1, x2, y1, y2] = [xs[i], xs[i + 1], ys[j], ys[j + 1]];
      const a = values[j][i], b = values[j][i + 1], c = values[j + 1][i + 1], d = values[j + 1][i];
      const hits = [
        cross(`h${i},${j}`, x1, y1, a, x2, y1, b),
        cross(`v${i + 1},${j}`, x2, y1, b, x2, y2, c),
        cross(`h${i},${j + 1}`, x1, y2, d, x2, y2, c),
        cross(`v${i},${j}`, x1, y1, a, x1, y2, d),
      ].filter((h): h is string => h !== null);
      for (let k = 0; k + 1 < hits.length; k += 2) link(hits[k], hits[k + 1]);
    }
  }
  const lines: Vec2[][] = [];
  const seen = new Set<string>();
  const walk = (start: string) => {
    const line: Vec2[] = [];
    let key: string | undefined = start;
    while (key && !seen.has(key)) {
      seen.add(key);
      line.push(points.get(key)!);
      key = links.get(key)!.find((n) => !seen.has(n));
    }
    // Close loops such as circles.
    if (line.length > 2 && links.get(start)!.length > 1 && links.get(start)!.every((n) => seen.has(n))) line.push(points.get(start)!);
    if (line.length > 1) lines.push(line);
  };
  for (const [key, to] of links) if (to.length === 1 && !seen.has(key)) walk(key);
  for (const key of links.keys()) if (!seen.has(key)) walk(key);
  return { lines, coarse: false };
}
