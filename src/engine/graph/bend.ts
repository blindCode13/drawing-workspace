import type { GraphExpression } from "./types";

type Point = { x: number; y: number };

/** True when a curve is y = f(x) or x = f(y) in a form that terms can be added to. */
export const canBend = (latex: string) => !latex.includes("\\{");

/**
 * Reshapes a curve so it passes through `to` while the `fixed` points stay put.
 * Adds the Lagrange polynomial that is zero at every fixed point. Arguments are
 * (input, output) pairs, so x = f(y) curves pass their points swapped.
 */
export function bend(g: GraphExpression, f: (t: number) => number, axis: "x" | "y", fixed: Point[], to: Point) {
  let term = [to.y - f(to.x)];
  for (const p of fixed) {
    const gap = to.x - p.x;
    // Two points can't share an input value.
    if (Math.abs(gap) < 0.05) return null;
    const next = new Array<number>(term.length + 1).fill(0);
    term.forEach((c, i) => {
      next[i] -= (c * p.x) / gap;
      next[i + 1] += c / gap;
    });
    term = next;
  }
  if (!term.every(Number.isFinite)) return null;
  const base = g.bend?.base ?? g.latex;
  const old = g.bend?.c ?? [];
  const c = Array.from({ length: Math.max(old.length, term.length) }, (_, i) => (old[i] ?? 0) + (term[i] ?? 0));
  const added = c.map((value, i) => {
    const n = Number(value.toPrecision(7));
    if (Math.abs(n) < 1e-9) return "";
    const power = i === 0 ? "" : i === 1 ? axis : `${axis}^{${i}}`;
    return `${n < 0 ? "-" : "+"}${Math.abs(n).toFixed(7).replace(/\.?0+$/, "")}${power}`;
  }).reverse().join("");
  const source = base.includes("=") ? base : `y=${base}`;
  return { latex: source + added, bend: { base, c } };
}
