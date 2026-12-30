"use client";

import { ArrowLeft, ArrowRight, Delete } from "lucide-react";
import { useState } from "react";
import { Tex } from "./tex";

/** [what the key shows, what it types]. "#@" wraps the selection; "#?" is an empty box. */
type Key = [string, string];

const same = (latex: string): Key => [latex, latex];
const fn = (name: string): Key => [`\\${name}`, `\\${name}\\left(#?\\right)`];
const op = (name: string): Key => [`\\operatorname{${name}}`, `\\operatorname{${name}}\\left(#?\\right)`];
const matrix = (env: string, rows: number, columns: number): Key => {
  const body = (cell: string) => Array.from({ length: rows }, () => Array(columns).fill(cell).join("&")).join("\\\\");
  return [`\\begin{${env}}${body("\\cdot")}\\end{${env}}`, `\\begin{${env}}${body("#?")}\\end{${env}}`];
};

const TABS: { name: string; columns: number; keys: Key[] }[] = [
  {
    name: "123",
    columns: 6,
    keys: [
      same("x"), same("y"), same("7"), same("8"), same("9"), ["\\div", "\\div"],
      ["x^2", "#@^{2}"], ["x^{\\square}", "#@^{#?}"], same("4"), same("5"), same("6"), ["\\times", "\\cdot"],
      ["\\sqrt{\\square}", "\\sqrt{#?}"], ["\\sqrt[n]{\\square}", "\\sqrt[#?]{#?}"], same("1"), same("2"), same("3"), same("-"),
      ["\\frac{\\square}{\\square}", "\\frac{#@}{#?}"], ["|x|", "\\left|#?\\right|"], same("0"), same("."), same("="), same("+"),
      same("("), same(")"), same(","), ["\\pi", "\\pi"], same("e"), ["x_{\\square}", "#@_{#?}"],
      same("<"), same(">"), ["\\le", "\\le"], ["\\ge", "\\ge"], ["\\{\\}", "\\left\\{#?\\right\\}"], ["a", "a"],
    ],
  },
  {
    name: "vec",
    columns: 3,
    keys: [
      ["\\vec{v}=[x,y]", "\\vec{v}=\\left[#?,#?\\right]"], ["\\vec{\\square}", "\\vec{#?}"],
      ["\\hat{i}", "\\hat{i}"], ["\\hat{j}", "\\hat{j}"], 
      ["\\vec{a}+\\vec{b}", "\\vec{c}=\\vec{#?}+\\vec{#?}"], ["\\vec{a}-\\vec{b}", "\\vec{c}=\\vec{#?}-\\vec{#?}"], ["n\\vec{a}", "#?\\vec{#?}"],
      ["\\vec{a}\\cdot\\vec{b}", "\\vec{#?}\\cdot\\vec{#?}"], ["\\vec{a}\\times\\vec{b}", "\\vec{c}=\\vec{#?}\\times\\vec{#?}"], ["|\\vec{a}|", "\\left|\\vec{#?}\\right|"],
    ],
  },
  {
    name: "f(x)",
    columns: 4,
    keys: [
      fn("sin"), fn("cos"), fn("tan"), ["f(x)", "f\\left(x\\right)"],
      fn("csc"), fn("sec"), fn("cot"), ["f'", "f'\\left(x\\right)"],
      fn("arcsin"), fn("arccos"), fn("arctan"), ["n!", "#@!"],
      fn("sinh"), fn("cosh"), fn("tanh"), ["\\binom{n}{k}", "\\binom{#?}{#?}"],
      fn("ln"), fn("log"), ["\\log_{a}", "\\log_{#?}\\left(#?\\right)"], ["e^{x}", "e^{#?}"],
      ["\\lfloor x\\rfloor", "\\lfloor #?\\rfloor"], ["\\lceil x\\rceil", "\\lceil #?\\rceil"], op("round"), op("sign"),
      op("min"), op("max"), op("gcd"), op("mod"),
    ],
  },
  {
    name: "∫ Σ",
    columns: 4,
    keys: [
      ["\\frac{d}{dx}", "\\frac{d}{dx}#?"], ["\\frac{\\partial}{\\partial x}", "\\frac{\\partial}{\\partial x}#?"],
      ["\\int_a^b", "\\int_{#?}^{#?}#?\\,dx"], ["\\int", "\\int #?\\,dx"],
      ["\\sum", "\\sum_{n=#?}^{#?}#?"], ["\\prod", "\\prod_{n=#?}^{#?}#?"],
      ["\\lim", "\\lim_{x\\to#?}#?"], same("\\infty"),
      ["\\iint", "\\iint #?"], ["\\oint", "\\oint #?"], same("\\partial"), same("\\nabla"),
      same("\\Delta"), ["x'", "#@'"], ["dx", "dx"], ["\\to", "\\to"],
    ],
  },
  {
    name: "αβγ",
    columns: 6,
    keys: "alpha beta gamma delta epsilon zeta eta theta kappa lambda mu nu xi rho sigma tau phi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega"
      .split(" ").map((g) => same(`\\${g}`)),
  },
  {
    name: "≠ ∈",
    columns: 6,
    keys: [
      "\\pm", "\\mp", "\\ne", "\\approx", "\\equiv", "\\propto", "\\sim", "\\cong", "\\to", "\\Rightarrow",
      "\\Leftrightarrow", "\\mapsto", "\\in", "\\notin", "\\subset", "\\subseteq", "\\cup", "\\cap", "\\emptyset",
      "\\setminus", "\\forall", "\\exists", "\\neg", "\\land", "\\lor", "\\therefore", "\\because", "\\angle",
      "\\perp", "\\parallel", "\\circ", "\\%", "\\mathbb{R}", "\\mathbb{N}", "\\mathbb{Z}", "\\mathbb{C}",
    ].map(same),
  },
  {
    name: "[ ]",
    columns: 3,
    keys: [
      matrix("pmatrix", 2, 2), matrix("bmatrix", 2, 2), matrix("vmatrix", 2, 2),
      matrix("pmatrix", 3, 3), matrix("bmatrix", 3, 3), matrix("vmatrix", 3, 3),
      matrix("pmatrix", 2, 1), matrix("pmatrix", 3, 1), matrix("bmatrix", 1, 3),
      ["\\begin{cases}\\cdot\\\\\\cdot\\end{cases}", "\\begin{cases}#?&#?\\\\#?&#?\\end{cases}"],
      ["\\vec{v}", "\\vec{#?}"], ["\\hat{a}", "\\hat{#?}"], ["\\bar{x}", "\\bar{#?}"],
      ["\\overline{AB}", "\\overline{#?}"], ["\\dot{x}", "\\dot{#?}"],
    ],
  },
];

export interface KeyboardTarget {
  insert(latex: string): void;
  clear(): void;
  command(name: "deleteBackward" | "moveToPreviousChar" | "moveToNextChar" | "addRowAfter" | "addColumnAfter"): void;
}

const key = "flex min-h-12 items-center justify-center overflow-hidden rounded-xl bg-white px-0.5 text-zinc-900 shadow-sm ring-1 ring-zinc-200 hover:bg-zinc-200 active:bg-zinc-300";

/** A compact math keyboard. Presses don't take focus from the equation. */
export function MathKeyboard({ target }: { target: KeyboardTarget }) {
  const [tab, setTab] = useState(0);
  const { columns, keys, name } = TABS[tab];
  return (
    <div role="group" aria-label="Math keyboard" className="rounded-2xl bg-zinc-100 p-2" onPointerDown={(e) => e.preventDefault()}>
      <div className="mb-1.5 flex gap-0.5">
        {TABS.map((t, i) => (
          <button key={t.name} type="button" aria-pressed={tab === i} onClick={() => setTab(i)}
            className={`flex-1 rounded-lg py-1.5 text-sm ${tab === i ? "bg-blue-600 font-medium text-white shadow-sm" : "text-zinc-600 hover:bg-zinc-200"}`}>
            {t.name}
          </button>
        ))}
      </div>
      <div key={tab} className="anim-tab grid max-h-72 gap-1.5 overflow-y-auto" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {keys.map(([label, latex]) => (
          <button key={label} type="button" aria-label={latex} className={key} onClick={() => target.insert(latex)}>
            <Tex latex={label} size={19} />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1">
        <button type="button" aria-label="Move left" className={`${key} flex-1`} onClick={() => target.command("moveToPreviousChar")}><ArrowLeft size={22} /></button>
        <button type="button" aria-label="Move right" className={`${key} flex-1`} onClick={() => target.command("moveToNextChar")}><ArrowRight size={22} /></button>
        {name === "[ ]" && (
          <>
            <button type="button" className={`${key} flex-1 text-sm`} onClick={() => target.command("addRowAfter")}>+ row</button>
            <button type="button" className={`${key} flex-1 text-sm`} onClick={() => target.command("addColumnAfter")}>+ col</button>
          </>
        )}
        <button type="button" className={`${key} flex-1 text-sm font-medium text-red-600`} onClick={() => target.clear()}>Clear all</button>
        <button type="button" aria-label="Backspace" className={`${key} flex-[2]`} onClick={() => target.command("deleteBackward")}><Delete size={22} /></button>
      </div>
    </div>
  );
}
