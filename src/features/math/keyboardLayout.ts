/** [what the key shows, what it types]. "#@" wraps the selection; "#?" is an empty box. */
export type Key = [string, string];

/** Keys that belong together, laid out in `columns`. */
export interface KeyGroup {
  columns: number;
  keys: Key[];
  /** Filled keys, to set digits apart. */
  solid?: boolean;
  /** Shrinks tall labels, such as matrices. */
  scale?: number;
}

export interface KeyPage {
  name: string;
  groups: KeyGroup[];
}

const same = (latex: string): Key => [latex, latex];
const list = (latex: string): Key[] => latex.split(" ").map((name) => same(`\\${name}`));
const fn = (name: string): Key => [`\\${name}`, `\\${name}\\left(#?\\right)`];
const op = (name: string): Key => [`\\operatorname{${name}}`, `\\operatorname{${name}}\\left(#?\\right)`];
const mark = (name: string, sample: string): Key => [`\\${name}{${sample}}`, `\\${name}{#?}`];
const matrix = (env: string, rows: number, columns: number): Key => {
  const body = (cell: string) => Array.from({ length: rows }, () => Array(columns).fill(cell).join("&")).join("\\\\");
  return [`\\begin{${env}}${body("\\cdot")}\\end{${env}}`, `\\begin{${env}}${body("#?")}\\end{${env}}`];
};

export const PAGES: KeyPage[] = [
  {
    name: "Basic",
    groups: [
      {
        columns: 4,
        keys: [
          same("x"), same("y"), same("\\pi"), same("e"),
          ["x^2", "#@^{2}"], ["x^{\\square}", "#@^{#?}"], ["x_{\\square}", "#@_{#?}"], ["\\sqrt{\\square}", "\\sqrt{#?}"],
          ["\\frac{\\square}{\\square}", "\\frac{#@}{#?}"], ["\\sqrt[n]{\\square}", "\\sqrt[#?]{#?}"], ["|x|", "\\left|#?\\right|"], ["\\{\\}", "\\left\\{#?\\right\\}"],
          same("("), same(")"), same(","), ["n!", "#@!"],
        ],
      },
      { columns: 3, solid: true, keys: ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ".", "="].map(same) },
      {
        columns: 2,
        keys: [
          same("\\div"), same("<"), ["\\times", "\\cdot"], same(">"),
          same("-"), same("\\le"), same("+"), same("\\ge"),
        ],
      },
    ],
  },
  {
    name: "Functions",
    groups: [
      {
        columns: 3,
        keys: [
          fn("sin"), fn("cos"), fn("tan"), fn("csc"), fn("sec"), fn("cot"),
          fn("arcsin"), fn("arccos"), fn("arctan"), fn("sinh"), fn("cosh"), fn("tanh"),
        ],
      },
      {
        columns: 4,
        keys: [
          fn("ln"), fn("log"), ["\\log_{a}", "\\log_{#?}\\left(#?\\right)"], ["e^{x}", "e^{#?}"],
          ["f(x)", "f\\left(x\\right)"], ["f'", "f'\\left(x\\right)"], ["\\binom{n}{k}", "\\binom{#?}{#?}"], op("mod"),
          ["\\lfloor x\\rfloor", "\\lfloor #?\\rfloor"], ["\\lceil x\\rceil", "\\lceil #?\\rceil"], op("round"), op("sign"),
          op("min"), op("max"), op("gcd"), op("lcm"),
        ],
      },
    ],
  },
  {
    name: "Calculus",
    groups: [
      {
        columns: 4,
        keys: [
          ["\\frac{d}{dx}", "\\frac{d}{dx}#?"], ["\\frac{\\partial}{\\partial x}", "\\frac{\\partial}{\\partial x}#?"], ["x'", "#@'"], same("dx"),
          ["\\int", "\\int #?\\,dx"], ["\\int_a^b", "\\int_{#?}^{#?}#?\\,dx"], ["\\iint", "\\iint #?"], ["\\oint", "\\oint #?"],
          ["\\sum", "\\sum_{n=#?}^{#?}#?"], ["\\prod", "\\prod_{n=#?}^{#?}#?"], ["\\lim", "\\lim_{x\\to#?}#?"], same("\\infty"),
          same("\\to"), same("\\partial"), same("\\nabla"), same("\\Delta"),
        ],
      },
    ],
  },
  {
    name: "Matrix",
    groups: [
      {
        columns: 4,
        keys: [
          ["\\vec{v}", "\\vec{#?}"], ["\\vec{v}=[x,y]", "\\vec{v}=\\left[#?,#?\\right]"], ["\\hat{i}", "\\hat{i}"], ["\\hat{j}", "\\hat{j}"],
          ["\\vec{a}+\\vec{b}", "\\vec{c}=\\vec{#?}+\\vec{#?}"], ["\\vec{a}-\\vec{b}", "\\vec{c}=\\vec{#?}-\\vec{#?}"],
          ["n\\vec{a}", "#?\\vec{#?}"], ["|\\vec{a}|", "\\left|\\vec{#?}\\right|"],
          ["\\vec{a}\\cdot\\vec{b}", "\\vec{#?}\\cdot\\vec{#?}"], ["\\vec{a}\\times\\vec{b}", "\\vec{c}=\\vec{#?}\\times\\vec{#?}"],
          mark("hat", "a"), mark("bar", "x"),
          mark("overline", "AB"), mark("dot", "x"),
        ],
      },
      {
        columns: 3,
        scale: 0.55,
        keys: [
          matrix("pmatrix", 2, 2), matrix("bmatrix", 2, 2), matrix("vmatrix", 2, 2),
          matrix("pmatrix", 3, 3), matrix("bmatrix", 3, 3), matrix("vmatrix", 3, 3),
          matrix("pmatrix", 2, 1), matrix("pmatrix", 3, 1), matrix("bmatrix", 1, 3),
          ["\\begin{cases}\\cdot\\\\\\cdot\\end{cases}", "\\begin{cases}#?&#?\\\\#?&#?\\end{cases}"],
        ],
      },
    ],
  },
  {
    name: "Greek",
    groups: [
      {
        columns: 9,
        keys: list(
          "alpha beta gamma delta epsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi varphi chi psi omega " +
          "Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega",
        ),
      },
    ],
  },
  {
    name: "Symbols",
    groups: [
      {
        columns: 10,
        keys: [
          ...list(
            "pm mp ne approx equiv propto sim cong ll gg to Rightarrow Leftrightarrow mapsto in notin subset subseteq cup cap " +
            "emptyset setminus forall exists neg land lor therefore because angle perp parallel circ %",
          ),
          ...["\\mathbb{R}", "\\mathbb{N}", "\\mathbb{Z}", "\\mathbb{Q}", "\\mathbb{C}"].map(same),
          same("\\cdot"),
        ],
      },
    ],
  },
];
