import { MathError, parseStatement, tokenize, type Env, type Fn, type Scope } from "./parse";
import { movePlot } from "./move";
import { isVector, readVector, type VectorPlot } from "./vector";
import type { GraphExpression } from "./types";

export type Plot =
  | { kind: "y"; f: (x: number) => number }
  | { kind: "x"; f: (y: number) => number }
  | VectorPlot
  | { kind: "implicit"; F: (x: number, y: number) => number; shade?: boolean; strict?: boolean }
  | { kind: "points"; points: { x: number; y: number }[] };

export interface Analysis {
  plot: Plot | null;
  /** Why it can't be plotted, in plain words. Empty when all is well. */
  message: string;
  /** The value of an expression without variables. */
  value: number | null;
  /** Names it uses that nothing defines yet. */
  missing: string[];
  /** Set for "a = 2": the name and number a slider edits. */
  slider: { name: string; value: number } | null;
}

const AXES = new Set(["x", "y"]);

const NOTHING: Analysis = { plot: null, message: "", value: null, missing: [], slider: null };

/** "f(x) = …" → ["f", "x"]; "a = …" → ["a"]; otherwise null. */
function definitionOf(latex: string): { name: string; param?: string; rest: string } | null {
  const at = latex.indexOf("=");
  if (at < 0) return null;
  const left = tokenize(latex.slice(0, at));
  const rest = latex.slice(at + 1);
  if (left.length === 4 && /^[a-df-wzA-Z]$/.test(left[0]) && left[1] === "(" && /^[a-zA-Z]$/.test(left[2]) && left[3] === ")") {
    return { name: left[0], param: left[2], rest };
  }
  const match = latex.slice(0, at).trim().match(/^(\\[a-zA-Z]+|[a-df-wzA-Z])(_(\{\w+\}|\w))?$/);
  if (!match || match[1] === "\\pi") return null;
  return { name: (match[1].replace(/^\\/, "") + (match[2] ?? "")).replace(/[{}]/g, ""), rest };
}

/**
 * Reads the whole list together, so later lines can use names defined by others.
 * Never throws: each line gets either something to plot or a message.
 */
export function analyze(expressions: readonly GraphExpression[]): Map<string, Analysis> {
  const scope: Scope = { functions: new Map() };
  const variables = new Map<string, { value: Fn; uses: Set<string> }>();
  const definitions = expressions.filter((e) => !isVector(e.latex)).map((e) => ({ e, d: definitionOf(e.latex) }));

  // Function names first, so calls to them are recognized anywhere.
  for (const { d } of definitions) {
    if (d?.param) scope.functions.set(d.name, { param: d.param, body: () => NaN, uses: new Set() });
  }
  // Two passes let functions call functions defined further down.
  for (let pass = 0; pass < 2; pass++) {
    for (const { d } of definitions) {
      if (!d) continue;
      try {
        const statement = parseStatement(d.rest, scope);
        if (d.param) {
          const entry = scope.functions.get(d.name)!;
          let depth = 0;
          entry.body = (env) => {
            if (depth > 20) return NaN; // f(x) = f(x) + 1
            depth++;
            const y = statement.left.value(env);
            depth--;
            return y;
          };
          entry.uses = new Set([...statement.uses].filter((v) => v !== d.param));
        } else {
          variables.set(d.name, { value: statement.left.value, uses: statement.uses });
        }
      } catch {
        // Reported when the line itself is analyzed.
      }
    }
  }

  // Values of named constants, in dependency order.
  const env: Env = {};
  for (let pass = 0; pass <= variables.size; pass++) {
    for (const [name, v] of variables) {
      if (name in env || [...v.uses].some((u) => !(u in env))) continue;
      env[name] = v.value(env);
    }
  }

  const result = new Map<string, Analysis>();
  for (const { e, d } of definitions) {
    const found = analyzeOne(e, d, scope, env, variables);
    result.set(e.id, e.move && found.plot ? { ...found, plot: movePlot(found.plot, e.move) } : found);
  }
  const vectors = new Map<string, number | number[]>();
  for (const e of expressions) if (isVector(e.latex)) result.set(e.id, { ...NOTHING, ...readVector(e.latex, vectors) });
  return result;
}

function analyzeOne(
  expression: GraphExpression,
  definition: ReturnType<typeof definitionOf>,
  scope: Scope,
  env: Env,
  variables: Map<string, unknown>,
): Analysis {
  if (!expression.latex.trim()) return NOTHING;
  try {
    const statement = parseStatement(definition?.param ? definition.rest : expression.latex, scope);
    const bound = new Set([...(definition?.param ? [definition.param] : []), ...AXES]);
    const missing = [...statement.uses].filter((v) => !bound.has(v) && !variables.has(v) && !(definition && v === definition.name));
    if (missing.length) return { ...NOTHING, missing, message: `Define ${missing.join(", ")} to plot this.` };

    const keep = (x: number, y: number) => statement.where.every((test) => test({ ...env, x, y }));
    const alongX = (value: Fn): Plot => ({
      kind: "y",
      f: (x) => {
        const y = value({ ...env, x });
        return keep(x, y) ? y : NaN;
      },
    });
    const alongY = (value: Fn): Plot => ({
      kind: "x",
      f: (y) => {
        const x = value({ ...env, y });
        return keep(x, y) ? x : NaN;
      },
    });
    const ok = (plot: Plot): Analysis => ({ ...NOTHING, plot });
    const no = (message: string): Analysis => ({ ...NOTHING, message });

    if (statement.points) {
      const points = statement.points.map(([x, y]) => ({ x: x.value(env), y: y.value(env) }));
      return ok({ kind: "points", points: points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) });
    }
    if (definition?.param) {
      const entry = scope.functions.get(definition.name)!;
      return ok(alongX((v) => entry.body({ ...v, [entry.param]: v.x })));
    }
    if (definition) {
      if (statement.uses.has("x") || statement.uses.has("y")) return no("A named value can't depend on x or y.");
      const value = env[definition.name];
      if (value === undefined) return no(`${definition.name} depends on itself.`);
      const literal = definition.rest.replace(/\s/g, "").match(/^-?\d*\.?\d+$/);
      return { ...NOTHING, value, slider: literal ? { name: definition.name, value } : null };
    }

    const { left, right, relation } = statement;
    if (relation && relation !== "=") {
      if (!right) return no("Finish the inequality.");
      // Positive wherever the inequality holds.
      const sign = relation.startsWith(">") ? 1 : -1;
      return ok({
        kind: "implicit", shade: true, strict: relation.length === 1,
        F: (x, y) => (keep(x, y) ? sign * (left.value({ ...env, x, y }) - right.value({ ...env, x, y })) : NaN),
      });
    }
    if (right) {
      const only = (tokens: string[], name: string) => tokens.length === 1 && tokens[0] === name;
      if (only(statement.leftSource, "y") && !right.uses.has("y")) return ok(alongX(right.value));
      if (only(statement.leftSource, "x") && !right.uses.has("x")) return ok(alongY(right.value));
      if (!statement.uses.has("x") && !statement.uses.has("y")) {
        return no(Math.abs(left.value(env) - right.value(env)) < 1e-9 ? "This is true." : "This is false.");
      }
      return ok({
        kind: "implicit",
        F: (x, y) => (keep(x, y) ? left.value({ ...env, x, y }) - right.value({ ...env, x, y }) : NaN),
      });
    }
    if (statement.uses.has("y")) return no("Write it as x = … to plot against y.");
    if (statement.uses.has("x")) return ok(alongX(left.value));
    const value = left.value(env);
    return Number.isNaN(value) ? no("This has no real value.") : { ...NOTHING, value };
  } catch (error) {
    return { ...NOTHING, message: error instanceof MathError ? error.message : "This can't be read yet." };
  }
}
