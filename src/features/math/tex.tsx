"use client";

import { useEffect, useState } from "react";
import type { EquationArt } from "@/engine";

/** Size of typeset equations placed on the board, px per em. */
const FONT = 32;

type Render = (latex: string) => EquationArt;
let loading: Promise<Render> | null = null;

/** MathJax is large, so it is loaded the first time an equation is shown. */
function load(): Promise<Render> {
  return (loading ??= (async () => {
    // Without this MathJax reads its version with Node's require, which browsers don't have.
    (globalThis as { PACKAGE_VERSION?: string }).PACKAGE_VERSION = "3.2.2";
    const [{ mathjax }, { TeX }, { SVG }, { liteAdaptor }, { RegisterHTMLHandler }, { AllPackages }] = await Promise.all([
      import("mathjax-full/js/mathjax.js"),
      import("mathjax-full/js/input/tex.js"),
      import("mathjax-full/js/output/svg.js"),
      import("mathjax-full/js/adaptors/liteAdaptor.js"),
      import("mathjax-full/js/handlers/html.js"),
      import("mathjax-full/js/input/tex/AllPackages.js"),
    ]);
    const adaptor = liteAdaptor();
    RegisterHTMLHandler(adaptor);
    const document = mathjax.document("", {
      InputJax: new TeX({ packages: AllPackages.filter((p: string) => p !== "bussproofs") }),
      // Each equation carries its own glyph outlines, so it stays self-contained.
      OutputJax: new SVG({ fontCache: "none" }),
    });
    return (latex: string): EquationArt => {
      const source = latex
        .replace(/\\differentialD/g, "\\mathrm{d}")
        .replace(/\\exponentialE/g, "e")
        .replace(/\\imaginaryI/g, "i")
        .replace(/\\placeholder(\[[^\]]*\])?\{[^}]*\}/g, "\\square ");
      const container = document.convert(source || "\\square", { display: true });
      const svg = adaptor.firstChild(container) as Parameters<typeof adaptor.getAttribute>[0];
      const [x, y, width, height] = adaptor.getAttribute(svg, "viewBox").split(" ").map(Number);
      // MathJax draws in thousandths of an em.
      return {
        latex,
        markup: adaptor.innerHTML(svg),
        viewBox: { x, y, width, height },
        width: (width / 1000) * FONT,
        height: (height / 1000) * FONT,
      };
    };
  })().catch((error) => {
    loading = null;
    throw error;
  }));
}

const cache = new Map<string, EquationArt>();

export async function typeset(latex: string): Promise<EquationArt> {
  const known = cache.get(latex);
  if (known) return known;
  const art = (await load())(latex);
  if (cache.size > 500) cache.clear();
  cache.set(latex, art);
  return art;
}

/** An equation shown as math, never as code. */
export function Tex({ latex, size = 17, className = "" }: { latex: string; size?: number; className?: string }) {
  const [art, setArt] = useState<EquationArt | null>(() => cache.get(latex) ?? null);
  useEffect(() => {
    let live = true;
    typeset(latex).then((next) => live && setArt(next), () => {});
    return () => {
      live = false;
    };
  }, [latex]);
  if (!art) return <span className={`inline-block h-4 w-6 ${className}`} />;
  return (
    <svg aria-label={latex} viewBox={`${art.viewBox.x} ${art.viewBox.y} ${art.viewBox.width} ${art.viewBox.height}`}
      width={(art.width / FONT) * size} height={(art.height / FONT) * size} className={`max-w-full shrink-0 ${className}`}
      // Generated here by MathJax from the latex.
      dangerouslySetInnerHTML={{ __html: art.markup }} />
  );
}
