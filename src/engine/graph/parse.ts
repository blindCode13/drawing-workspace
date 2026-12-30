/**
 * A small LaTeX math reader. It turns what the equation editor produces into functions,
 * without eval. Anything it doesn't understand raises a MathError with a plain message.
 */
export class MathError extends Error {}

export type Env = Record<string, number>;
export type Fn = (env: Env) => number;

/** User definitions visible to an expression. */
export interface Scope {
  functions: Map<string, { param: string; body: Fn; uses: Set<string> }>;
}

export interface Parsed {
  value: Fn;
  /** Variable names it reads. */
  uses: Set<string>;
}

export type Relation = "=" | "<" | ">" | "<=" | ">=";

export interface Statement {
  left: Parsed;
  leftSource: Token[];
  relation: Relation | null;
  right: Parsed | null;
  /** Set for "(a, b)" points and lists of them. */
  points: [Parsed, Parsed][] | null;
  /** Conditions from {…}: all must hold. */
  where: ((env: Env) => boolean)[];
  uses: Set<string>;
}

export type Token = string;

const GREEK = "alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi rho sigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Sigma Phi Psi Omega".split(" ");

const RELATIONS: Record<string, Relation> = {
  "=": "=", "<": "<", ">": ">", "\\le": "<=", "\\leq": "<=", "\\ge": ">=", "\\geq": ">=",
  "\\leqslant": "<=", "\\geqslant": ">=", "\\lt": "<", "\\gt": ">",
};

const gamma = (z: number): number => {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  const x = z - 1;
  let sum = c[0];
  for (let i = 1; i < g + 2; i++) sum += c[i] / (x + i);
  const t = x + g + 0.5;
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * sum;
};
const factorial = (n: number) => {
  if (n < 0 && Number.isInteger(n)) return NaN;
  if (Number.isInteger(n) && n <= 170) {
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }
  return n > 170 ? Infinity : gamma(n + 1);
};
const gcd = (a: number, b: number): number => {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  for (let i = 0; b && i < 100; i++) [a, b] = [b, a % b];
  return a;
};
/** Odd roots of negative numbers are real, as on a calculator. */
const root = (x: number, n: number) =>
  x < 0 && Number.isInteger(n) && Math.abs(n % 2) === 1 ? -((-x) ** (1 / n)) : x ** (1 / n);

const FUNCTIONS: Record<string, (...a: number[]) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  csc: (x) => 1 / Math.sin(x), sec: (x) => 1 / Math.cos(x), cot: (x) => 1 / Math.tan(x),
  arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
  arccsc: (x) => Math.asin(1 / x), arcsec: (x) => Math.acos(1 / x), arccot: (x) => Math.PI / 2 - Math.atan(x),
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  coth: (x) => 1 / Math.tanh(x), arsinh: Math.asinh, arcosh: Math.acosh, artanh: Math.atanh,
  ln: Math.log, log: Math.log10, lg: Math.log10, exp: Math.exp,
  abs: Math.abs, sign: Math.sign, sgn: Math.sign, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  min: Math.min, max: Math.max, gcd, mod: (a, b) => a - b * Math.floor(a / b),
  lcm: (a, b) => Math.abs(a * b) / (gcd(a, b) || 1),
};
const INVERSE: Record<string, string> = {
  sin: "arcsin", cos: "arccos", tan: "arctan", csc: "arccsc", sec: "arcsec", cot: "arccot",
  sinh: "arsinh", cosh: "arcosh", tanh: "artanh",
};

export function tokenize(latex: string): Token[] {
  const source = latex
    .replace(/\\(,|;|:|!| |quad|qquad)/g, " ")
    .replace(/~/g, " ")
    .replace(/\\exponentialE/g, " e ")
    .replace(/\\imaginaryI/g, " i ")
    .replace(/\\differentialD|\\mathrm\{d\}/g, " \\dd ")
    .replace(/\\(dfrac|tfrac|cfrac)/g, "\\frac")
    .replace(/\\mleft|\\mright|\\left|\\right|\\bigl|\\bigr|\\big|\\limits|\\displaystyle/g, " ");
  return source.match(/\\operatorname\{[a-zA-Z]+\}|\\[a-zA-Z]+|\\.|\d+\.?\d*|\.\d+|[^\s]/g) ?? [];
}

const nameOf = (token: Token) => token.startsWith("\\operatorname{") ? token.slice(14, -1) : token.slice(1);

class Reader {
  private position = 0;
  uses = new Set<string>();
  /** Set while reading an integrand, where "d" ends it. */
  private integrating = 0;
  private depth = 0;

  constructor(private readonly tokens: Token[], private readonly scope: Scope) {}

  peek(offset = 0): Token | undefined {
    return this.tokens[this.position + offset];
  }
  next(): Token {
    const token = this.tokens[this.position++];
    if (token === undefined) throw new MathError("The expression is incomplete.");
    return token;
  }
  eat(...wanted: Token[]): boolean {
    if (!wanted.includes(this.peek()!)) return false;
    this.position++;
    return true;
  }
  expect(wanted: Token, what: string): void {
    if (!this.eat(wanted)) throw new MathError(`Missing ${what}.`);
  }
  done(): boolean {
    return this.position >= this.tokens.length;
  }
  get index(): number {
    return this.position;
  }

  expression(): Fn {
    if (++this.depth > 60) throw new MathError("This is nested too deeply.");
    let left = this.term();
    for (;;) {
      if (this.eat("+")) {
        const a = left, b = this.term();
        left = (e) => a(e) + b(e);
      } else if (this.eat("-", "−")) {
        const a = left, b = this.term();
        left = (e) => a(e) - b(e);
      } else break;
    }
    this.depth--;
    return left;
  }

  private term(): Fn {
    let left = this.unary();
    for (;;) {
      const token = this.peek();
      if (this.eat("\\cdot", "\\times", "*", "\\ast")) {
        const a = left, b = this.unary();
        left = (e) => a(e) * b(e);
      } else if (this.eat("/", "\\div")) {
        const a = left, b = this.unary();
        left = (e) => a(e) / b(e);
      } else if (token !== undefined && this.startsFactor(token)) {
        const a = left, b = this.power();
        left = (e) => a(e) * b(e);
      } else return left;
    }
  }

  private startsFactor(token: Token): boolean {
    if (this.integrating && this.isDifferential()) return false;
    if (/^[a-zA-Z(\[{]$/.test(token) || /^\.?\d/.test(token)) return true;
    if (token === "|" || token === "\\{") return false;
    if (!token.startsWith("\\")) return false;
    const name = nameOf(token);
    return GREEK.includes(name) || name in FUNCTIONS ||
      ["pi", "frac", "sqrt", "int", "sum", "prod", "lfloor", "lceil", "lvert", "infty", "binom", "lparen"].includes(name);
  }

  private isDifferential(): boolean {
    const token = this.peek();
    return token === "\\dd" || (token === "d" && /^([a-zA-Z]|\\theta)$/.test(this.peek(1) ?? ""));
  }

  private unary(): Fn {
    if (this.eat("-", "−")) {
      const value = this.unary();
      return (e) => -value(e);
    }
    this.eat("+");
    return this.power();
  }

  private power(): Fn {
    let value = this.postfix();
    while (this.eat("^")) {
      const base = value;
      if (this.eat("\\circ")) {
        value = (e) => (base(e) * Math.PI) / 180;
        continue;
      }
      const exponent = this.argument();
      value = (e) => {
        const b = base(e), x = exponent(e);
        // x^(1/3) of a negative number.
        if (b < 0 && !Number.isInteger(x)) {
          const inverse = Math.round(1 / x);
          if (Math.abs(1 / x - inverse) < 1e-9) return root(b, inverse);
        }
        return b ** x;
      };
    }
    return value;
  }

  private postfix(): Fn {
    let value = this.primary();
    for (;;) {
      const inner = value;
      if (this.eat("!")) value = (e) => factorial(inner(e));
      else if (this.eat("\\%", "%")) value = (e) => inner(e) / 100;
      else if (this.eat("\\degree", "°")) value = (e) => (inner(e) * Math.PI) / 180;
      else return value;
    }
  }

  /** What follows ^, \frac or \sqrt: a {group}, or a single token. */
  private argument(): Fn {
    if (this.eat("{")) {
      const value = this.expression();
      this.expect("}", "a closing brace");
      return value;
    }
    const token = this.next();
    if (/^\d/.test(token)) {
      // "\frac12" means one half: take one digit at a time.
      if (token.length > 1) this.tokens.splice(this.position, 0, token.slice(1));
      const digit = Number(token[0]);
      return () => digit;
    }
    this.position--;
    return this.primary();
  }

  private name(): string {
    let name = this.next().replace(/^\\/, "");
    if (this.eat("_")) {
      let sub = "";
      if (this.eat("{")) {
        while (!this.done() && this.peek() !== "}") sub += this.next().replace(/^\\/, "");
        this.expect("}", "a closing brace");
      } else sub = this.next();
      name += `_${sub}`;
    }
    return name;
  }

  private bracket(close: Token[], what: string): Fn {
    const value = this.expression();
    if (!this.eat(...close)) throw new MathError(`Missing ${what}.`);
    return value;
  }

  private primary(): Fn {
    const token = this.peek();
    if (token === undefined) throw new MathError("The expression is incomplete.");
    if (/^\.?\d/.test(token)) {
      const value = Number(this.next());
      return () => value;
    }
    if (this.eat("(", "\\lparen")) return this.bracket([")", "\\rparen"], "a closing bracket");
    if (this.eat("[", "\\lbrack")) return this.bracket(["]", "\\rbrack"], "a closing bracket");
    if (this.eat("{")) return this.bracket(["}"], "a closing brace");
    if (this.eat("|", "\\vert", "\\lvert")) {
      const value = this.bracket(["|", "\\vert", "\\rvert"], "the closing | bar");
      return (e) => Math.abs(value(e));
    }
    if (this.eat("\\lfloor")) {
      const value = this.bracket(["\\rfloor"], "the closing floor bracket");
      return (e) => Math.floor(value(e));
    }
    if (this.eat("\\lceil")) {
      const value = this.bracket(["\\rceil"], "the closing ceiling bracket");
      return (e) => Math.ceil(value(e));
    }
    if (this.eat("\\pi")) return () => Math.PI;
    if (this.eat("\\infty")) return () => Infinity;
    if (this.eat("\\frac")) return this.fraction();
    if (this.eat("\\sqrt")) {
      let degree: Fn = () => 2;
      if (this.eat("[")) degree = this.bracket(["]"], "a closing bracket");
      const value = this.argument();
      return (e) => root(value(e), degree(e));
    }
    if (this.eat("\\binom")) {
      const n = this.argument(), k = this.argument();
      return (e) => factorial(n(e)) / (factorial(k(e)) * factorial(n(e) - k(e)));
    }
    if (this.eat("\\sum")) return this.series((a, b) => a + b, 0);
    if (this.eat("\\prod")) return this.series((a, b) => a * b, 1);
    if (this.eat("\\int")) return this.integral();
    if (token === "\\begin") throw new MathError("Matrices can go on the board, but can't be plotted.");
    if (token === "\\placeholder") throw new MathError("Fill in the empty box.");

    if (token.startsWith("\\")) {
      const name = nameOf(token);
      if (name in FUNCTIONS) {
        this.next();
        return this.call(name);
      }
      if (GREEK.includes(name)) return this.variable();
      throw new MathError(`“${name}” can't be calculated yet.`);
    }
    if (/^[a-zA-Z]$/.test(token)) {
      if (this.scope.functions.has(token)) return this.userCall();
      return this.variable();
    }
    throw new MathError(`Unexpected “${token}”.`);
  }

  private variable(): Fn {
    const name = this.name();
    if (name === "e") return () => Math.E;
    this.uses.add(name);
    return (env) => (name in env ? env[name] : NaN);
  }

  private userCall(): Fn {
    const name = this.next();
    const definition = this.scope.functions.get(name)!;
    let primes = 0;
    while (this.eat("'", "\\prime", "’")) primes++;
    if (this.eat("^")) {
      const braced = this.eat("{");
      while (this.eat("\\prime", "'")) primes++;
      if (braced) this.expect("}", "a closing brace");
    }
    if (!this.eat("(", "\\lparen")) throw new MathError(`Write ${name}(…) to use the function ${name}.`);
    const argument = this.bracket([")", "\\rparen"], "a closing bracket");
    definition.uses.forEach((v) => this.uses.add(v));
    const at = (env: Env, x: number) => definition.body({ ...env, [definition.param]: x });
    if (primes === 0) return (e) => at(e, argument(e));
    if (primes > 2) throw new MathError("Only first and second derivatives are supported.");
    return (e) => {
      const x = argument(e), h = 1e-4 * Math.max(1, Math.abs(x));
      return primes === 1
        ? (at(e, x + h) - at(e, x - h)) / (2 * h)
        : (at(e, x + h) - 2 * at(e, x) + at(e, x - h)) / (h * h);
    };
  }

  private call(name: string): Fn {
    let power: Fn | null = null;
    let inverted = false;
    let base: Fn | null = null;
    if (name === "log" && this.eat("_")) base = this.argument();
    if (this.eat("^")) {
      const start = this.position;
      // sin^{-1} is the inverse, not a reciprocal.
      if (this.eat("{") && this.eat("-", "−") && this.eat("1") && this.eat("}") && INVERSE[name]) inverted = true;
      else {
        this.position = start;
        power = this.argument();
      }
    }
    if (name === "log" && this.eat("_")) base = this.argument();
    const fn = FUNCTIONS[inverted ? INVERSE[name] : name];
    let args: Fn[];
    if (this.eat("(", "\\lparen")) {
      args = [this.expression()];
      while (this.eat(",")) args.push(this.expression());
      this.expect(")", "a closing bracket");
    } else {
      // "sin 2x" takes the whole product, up to the next + or −.
      let product = this.unary();
      while (this.peek() !== undefined && this.startsFactor(this.peek()!) && !(nameOf(this.peek()!) in FUNCTIONS)) {
        const a = product, b = this.power();
        product = (e) => a(e) * b(e);
      }
      args = [product];
    }
    const needs = ["min", "max", "gcd", "lcm", "mod"].includes(name) ? 2 : 1;
    if (args.length < needs || (needs === 1 && args.length > 1)) {
      throw new MathError(`${name} needs ${needs === 1 ? "one value" : "two or more values"}.`);
    }
    const [first] = args;
    let value: Fn = needs === 1 ? (e) => fn(first(e)) : (e) => args.slice(1).reduce((acc, a) => fn(acc, a(e)), first(e));
    if (base) {
      const b = base;
      value = (e) => Math.log(first(e)) / Math.log(b(e));
    }
    if (power) {
      const inner = value, p = power;
      return (e) => inner(e) ** p(e);
    }
    return value;
  }

  private fraction(): Fn {
    // d/dx followed by an expression is a derivative.
    const start = this.position;
    if (this.eat("{") && this.eat("d", "\\dd", "\\partial") && this.eat("}") && this.eat("{") && this.eat("d", "\\dd", "\\partial")) {
      const variable = this.name();
      this.expect("}", "a closing brace");
      const body = this.term();
      this.uses.delete(variable);
      if (variable === "x" || variable === "y") this.uses.add(variable);
      return (e) => {
        const x = e[variable] ?? NaN, h = 1e-5 * Math.max(1, Math.abs(x));
        return (body({ ...e, [variable]: x + h }) - body({ ...e, [variable]: x - h })) / (2 * h);
      };
    }
    this.position = start;
    const top = this.argument(), bottom = this.argument();
    return (e) => top(e) / bottom(e);
  }

  /** Σ and Π. The number of terms is capped so a large limit can't freeze the page. */
  private series(combine: (a: number, b: number) => number, start: number): Fn {
    this.expect("_", "the lower limit, like n=1");
    this.expect("{", "the lower limit, like n=1");
    const index = this.name();
    this.expect("=", "“=” in the lower limit");
    const from = this.expression();
    this.expect("}", "a closing brace");
    this.expect("^", "the upper limit");
    const to = this.argument();
    const outer = this.uses;
    this.uses = new Set();
    const body = this.term();
    this.uses.delete(index);
    this.uses.forEach((v) => outer.add(v));
    this.uses = outer;
    return (e) => {
      const a = Math.round(from(e)), b = Math.round(to(e));
      if (!(b - a <= 500)) return NaN;
      let total = start;
      const env = { ...e };
      for (let i = a; i <= b; i++) {
        env[index] = i;
        total = combine(total, body(env));
      }
      return total;
    };
  }

  private integral(): Fn {
    if (!this.eat("_")) throw new MathError("Give the integral both limits, like ∫ from 0 to x.");
    const from = this.argument();
    this.expect("^", "the upper limit");
    const to = this.argument();
    const outer = this.uses;
    this.uses = new Set();
    this.integrating++;
    const body: Fn = this.isDifferential() ? () => 1 : this.expression();
    this.integrating--;
    if (!this.eat("\\dd", "d")) throw new MathError("End the integral with dx (or another variable).");
    const variable = this.name();
    this.uses.delete(variable);
    this.uses.forEach((v) => outer.add(v));
    this.uses = outer;
    return (e) => {
      const a = from(e), b = to(e);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
      // Simpson's rule; the midpoints avoid most endpoint singularities.
      const n = 48, h = (b - a) / n;
      const env = { ...e };
      const at = (x: number) => {
        env[variable] = x;
        const y = body(env);
        if (Number.isFinite(y)) return y;
        env[variable] = x + h * 1e-6;
        return body(env);
      };
      let sum = at(a) + at(b);
      for (let i = 1; i < n; i++) sum += at(a + i * h) * (i % 2 ? 4 : 2);
      return (sum * h) / 3;
    };
  }
}

/** Splits off trailing {…} conditions, such as {x > 0}. */
function splitConditions(tokens: Token[]): { body: Token[]; conditions: Token[][] } {
  const body: Token[] = [];
  const conditions: Token[][] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] !== "\\{") {
      body.push(tokens[i]);
      continue;
    }
    const end = tokens.indexOf("\\}", i);
    if (end < 0) throw new MathError("Missing the closing } of the condition.");
    conditions.push(tokens.slice(i + 1, end));
    i = end;
  }
  return { body, conditions };
}

const compare: Record<Relation, (a: number, b: number) => boolean> = {
  "=": (a, b) => a === b, "<": (a, b) => a < b, ">": (a, b) => a > b, "<=": (a, b) => a <= b, ">=": (a, b) => a >= b,
};

function condition(tokens: Token[], scope: Scope, uses: Set<string>): (env: Env) => boolean {
  const reader = new Reader(tokens, scope);
  const values = [reader.expression()];
  const relations: Relation[] = [];
  while (!reader.done()) {
    const relation = RELATIONS[reader.next()];
    if (!relation) throw new MathError("A condition looks like {x > 0} or {0 < x < 5}.");
    relations.push(relation);
    values.push(reader.expression());
  }
  if (!relations.length) throw new MathError("A condition looks like {x > 0}.");
  reader.uses.forEach((v) => uses.add(v));
  return (env) => relations.every((r, i) => compare[r](values[i](env), values[i + 1](env)));
}

export function parseStatement(latex: string, scope: Scope): Statement {
  const { body, conditions } = splitConditions(tokenize(latex));
  if (!body.length) throw new MathError("");
  const uses = new Set<string>();
  const where = conditions.map((c) => condition(c, scope, uses));

  const side = (tokens: Token[]): Parsed => {
    const reader = new Reader([...tokens], scope);
    const value = reader.expression();
    if (!reader.done()) throw new MathError(`Unexpected “${reader.peek()!.replace(/^\\/, "")}”.`);
    reader.uses.forEach((v) => uses.add(v));
    return { value, uses: reader.uses };
  };

  // "(a, b), (c, d)" lists points.
  if ((body[0] === "(" || body[0] === "\\lparen") && body.includes(",")) {
    const reader = new Reader([...body], scope);
    const points: [Parsed, Parsed][] = [];
    let isList = true;
    do {
      if (!reader.eat("(", "\\lparen")) { isList = false; break; }
      const x = reader.expression();
      if (!reader.eat(",")) { isList = false; break; }
      const y = reader.expression();
      if (!reader.eat(")", "\\rparen")) throw new MathError("A point looks like (2, 3).");
      points.push([{ value: x, uses: reader.uses }, { value: y, uses: reader.uses }]);
    } while (reader.eat(","));
    if (isList && reader.done() && points.length) {
      reader.uses.forEach((v) => uses.add(v));
      return { left: points[0][0], leftSource: body, relation: null, right: null, points, where, uses };
    }
  }

  // The "=" inside \sum_{n=1} is not the statement's own.
  const split = topLevelRelation(body);
  if (split < 0) {
    return { left: side(body), leftSource: body, relation: null, right: null, points: null, where, uses };
  }
  const leftSource = body.slice(0, split);
  const rightSource = body.slice(split + 1);
  if (topLevelRelation(rightSource) >= 0) throw new MathError("Use one = or inequality sign.");
  const relation = RELATIONS[body[split]];
  // "f(x) = …" defines f, so its left side isn't evaluated.
  const defines = leftSource.length === 4 && /^[a-zA-Z]$/.test(leftSource[0]) && leftSource[1] === "(";
  const left = defines ? { value: () => NaN, uses: new Set<string>() } : side(leftSource);
  return { left, leftSource, relation, right: side(rightSource), points: null, where, uses };
}

function topLevelRelation(tokens: Token[]): number {
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === "{") depth++;
    else if (tokens[i] === "}") depth--;
    else if (depth === 0 && tokens[i] in RELATIONS) return i;
  }
  return -1;
}
