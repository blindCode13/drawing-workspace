import { tokenize } from "./parse";

type Value = number | number[];
export interface VectorPlot { kind: "vector"; x: number; y: number; z: number; at: { x: number; y: number }; name: string }

export const isVector = (latex: string) =>
  /\\vec|\\overrightarrow|\\hat\s*\{?[ijk]|matrix|(\[|\\lbrack)[^\]]*,/.test(latex) || /^[\d\s.+-]*[ijk][\d\s.+ijk-]*$/.test(latex);

/** Reads one vector line. Names it defines are added to `env`. */
export function readVector(latex: string, env: Map<string, Value>): { plot: VectorPlot | null; value: number | null; message: string } {
  const tokens = tokenize(latex
    .replace(/\\(vec|overrightarrow|hat|mathbf)\s*(\{\\?(?:imath|jmath|(\w))\}|(\w))/g, (_m, _c, all, a, b) => ` ${a ?? b ?? (all.includes("imath") ? "i" : "j")} `)
    .replace(/\\begin\{\w*matrix\}/g, "[").replace(/\\end\{\w*matrix\}/g, "]").replace(/\\\\|&/g, ","));
  let at = 0;
  const eat = (...t: string[]) => (t.includes(tokens[at]) ? (at++, true) : false);
  const fail = () => { throw new Error("Finish the vector, e.g. [3, 4] or 2i + 3j."); };
  const unit = (v: Value) => (typeof v === "number" ? [v, 0, 0] : v);
  const add = (a: Value, b: Value, s: number): Value =>
    typeof a === "number" && typeof b === "number" ? a + s * b : unit(a).map((n, i) => n + s * unit(b)[i]);
  const multiply = (a: Value, b: Value, cross: boolean): Value => {
    if (typeof a === "number") return typeof b === "number" ? a * b : b.map((n) => a * n);
    if (typeof b === "number") return a.map((n) => n * b);
    // The board is flat, so a cross product is its single k amount.
    if (cross) return a[0] * b[1] - a[1] * b[0];
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  };
  const list = (close: string[]): Value => {
    const items = [sum()];
    while (eat(",")) items.push(sum());
    if (!eat(...close)) fail();
    if (items.length === 1) return items[0];
    if (items.length > 2 || items.some((v) => typeof v !== "number")) fail();
    return [0, 1, 2].map((i) => (items[i] as number) ?? 0);
  };
  const factor = (): Value => {
    const t = tokens[at++];
    if (t === undefined) return fail();
    if (t === "-" || t === "−") return multiply(-1, factor(), false);
    if (/^\.?\d/.test(t)) return Number(t);
    if (t === "[" || t === "\\lbrack" || t === "(") return list(["]", "\\rbrack", ")"]);
    if (t === "|" || t === "\\vert" || t === "\\lvert") {
      const v = sum();
      if (!eat("|", "\\vert", "\\rvert")) fail();
      return Math.hypot(...unit(v));
    }
    const k = ["i", "j"].indexOf(t);
    if (k >= 0) return [0, 1, 2].map((i) => (i === k ? 1 : 0));
    const known = env.get(t);
    if (known === undefined) throw new Error(`Define the vector ${t} first.`);
    return known;
  };
  const term = (): Value => {
    let v = factor();
    for (;;) {
      if (eat("\\times")) v = multiply(v, factor(), true);
      else if (eat("\\cdot", "*")) v = multiply(v, factor(), false);
      else if (at < tokens.length && /^(\.?\d|[a-zA-Z[(])/.test(tokens[at])) v = multiply(v, factor(), false);
      else return v;
    }
  };
  function sum(): Value {
    let v = term();
    for (;;) {
      if (eat("+")) v = add(v, term(), 1);
      else if (eat("-", "−")) v = add(v, term(), -1);
      else return v;
    }
  }
  try {
    const name = tokens[1] === "=" ? tokens[0] : "";
    if (name) at = 2;
    const v = sum();
    let tail = [0, 0, 0];
    if (eat("@")) tail = unit(factor());
    if (at < tokens.length) fail();
    if (name) env.set(name, v);
    if (typeof v === "number") return { plot: null, value: v, message: "" };
    return { plot: { kind: "vector", x: v[0], y: v[1], z: v[2], at: { x: tail[0], y: tail[1] }, name }, value: null, message: `[${v.slice(0, 2).map((n) => Number(n.toFixed(3))).join(", ")}], length ${Number(Math.hypot(...v).toFixed(3))}` };
  } catch (error) {
    return { plot: null, value: null, message: (error as Error).message };
  }
}

/** Tip on the flat board: z is drawn obliquely, down and to the left. */
export const tip = (v: VectorPlot) => ({ x: v.at.x + v.x - 0.354 * v.z, y: v.at.y + v.y - 0.354 * v.z });

export function vectorLatex(v: VectorPlot): string {
  const n = (x: number) => String(Number(x.toFixed(2)));
  const parts = v.z ? [v.x, v.y, v.z] : [v.x, v.y];
  return `${v.name ? `\\vec{${v.name}}=` : ""}\\left[${parts.map(n).join(",")}\\right]${v.at.x || v.at.y ? `@\\left(${n(v.at.x)},${n(v.at.y)}\\right)` : ""}`;
}
