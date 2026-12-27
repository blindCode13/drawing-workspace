import type { FontSettings } from "./types";

export const DEFAULT_FONT: FontSettings = {
  family: "Inter",
  weight: 400,
  italic: false,
  size: 32,
  lineHeight: 1.3,
  letterSpacing: 0,
  align: "left",
};

export const fontShorthand = (font: FontSettings): string =>
  `${font.italic ? "italic " : ""}${font.weight} ${font.size}px "${font.family}", sans-serif`;

let context: CanvasRenderingContext2D | null = null;

/** Breaks a paragraph into lines no wider than `limit`, splitting long words by character. */
function wrap(paragraph: string, limit: number, width: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const token of paragraph.split(/(\s+)/)) {
    if (width(line + token) <= limit) {
      line += token;
      continue;
    }
    if (line.trim()) {
      lines.push(line.trimEnd());
      line = "";
    }
    for (const char of token.trimStart()) {
      if (line && width(line + char) > limit) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  lines.push(line);
  return lines;
}

/** Box size of the text, and where the first baseline sits (matching how a textarea lays it out). */
export function measureText(text: string, font: FontSettings) {
  context ??= document.createElement("canvas").getContext("2d")!;
  context.font = fontShorthand(font);
  context.letterSpacing = `${font.letterSpacing}px`;
  const measure = (s: string) => context!.measureText(s).width;
  const paragraphs = text.split("\n");
  const lines = font.boxWidth ? paragraphs.flatMap((p) => wrap(p, font.boxWidth!, measure)) : paragraphs;
  const width = font.boxWidth ?? Math.max(font.size / 2, ...lines.map(measure));
  const metrics = context.measureText("Mg");
  const ascent = metrics.fontBoundingBoxAscent ?? font.size * 0.8;
  const descent = metrics.fontBoundingBoxDescent ?? font.size * 0.2;
  const step = font.size * font.lineHeight;
  return { lines, width, height: step * lines.length, step, baseline: (step - ascent - descent) / 2 + ascent };
}
