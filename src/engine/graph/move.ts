import type { Plot } from "./analyze";
import { tokenize } from "./parse";
import type { GraphMove } from "./types";

/** The curve after turning about the origin, then shifting. */
export function movePlot(plot: Plot, move: GraphMove): Plot {
  if (plot.kind === "vector") return plot;
  const a = (move.deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  if (plot.kind === "points") {
    return { kind: "points", points: plot.points.map((p) => ({ x: p.x * c - p.y * s + move.x, y: p.x * s + p.y * c + move.y })) };
  }
  const F = plot.kind === "y" ? (x: number, y: number) => y - plot.f(x) : plot.kind === "x" ? (x: number, y: number) => x - plot.f(y) : plot.F;
  return { ...(plot.kind === "implicit" ? plot : {}), kind: "implicit", F: (x, y) => F((x - move.x) * c + (y - move.y) * s, (y - move.y) * c - (x - move.x) * s) };
}

/** The equation of the moved curve, for display. */
export function movedLatex(latex: string, { x, y, deg }: GraphMove): string {
  if (!x && !y && !deg) return latex;
  const shift = (name: string, by: number) => (by ? `${name}${by > 0 ? "-" : "+"}${Math.abs(by)}` : name);
  const c = Number(Math.cos((deg * Math.PI) / 180).toFixed(4)), s = Number(Math.sin((deg * Math.PI) / 180).toFixed(4));
  const X = shift("x", x), Y = shift("y", y);
  const turned = deg
    ? { x: `\\left(${c}(${X})+${s}(${Y})\\right)`, y: `\\left(${c}(${Y})-${s}(${X})\\right)` }
    : { x: `\\left(${X}\\right)`, y: `\\left(${Y}\\right)` };
  let source = latex.replace(/^\s*[a-zA-Z]\s*(\\left)?\(\s*x\s*(\\right)?\)\s*=/, "y=");
  if (!source.includes("=")) source = `y=${source}`;
  return tokenize(source).map((t) => (t === "x" || t === "y" ? turned[t] : t)).join(" ");
}

/** Carries locked points along when a curve goes from one placement to another. */
export function repin(pins: readonly { x: number; y: number }[], from: GraphMove = { x: 0, y: 0, deg: 0 }, to: GraphMove = { x: 0, y: 0, deg: 0 }) {
  const turn = ((to.deg - from.deg) * Math.PI) / 180, c = Math.cos(turn), s = Math.sin(turn);
  return pins.map((p) => ({ x: (p.x - from.x) * c - (p.y - from.y) * s + to.x, y: (p.x - from.x) * s + (p.y - from.y) * c + to.y }));
}
