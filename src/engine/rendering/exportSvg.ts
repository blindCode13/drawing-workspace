import { boundsOfPoints } from "../geometry/math";
import { getWorldCorners } from "../objects/geometry";
import { buildGrid } from "../grid/grid";
import type { GridSettings } from "../grid/types";
import type { DocObject } from "../objects/types";
import { buildElement } from "./SvgRenderer";

const NS = "http://www.w3.org/2000/svg";
const RULER = 28;

export interface SvgRequest {
  objects: readonly DocObject[];
  /** Export exactly this page area; otherwise fit the objects. */
  page: { width: number; height: number } | null;
  /** null leaves the background transparent. */
  background: string | null;
  defs: Element | null;
  padding?: number;
  /** Draw this grid in. */
  grid?: GridSettings;
  /** Draw rulers around the picture. */
  guides?: boolean;
}

export interface SvgResult {
  svg: string;
  width: number;
  height: number;
}

const element = (name: string, attributes: Record<string, string | number>) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, String(v));
  return node;
};

/** A standalone SVG of a page, a whole drawing or a few objects. */
export function exportSvg({ objects, page, background, defs, padding = 32, grid, guides }: SvgRequest): SvgResult {
  const visible = objects.filter((o) => o.visible);
  let box = page ? { x: 0, y: 0, ...page } : null;
  if (!box) {
    const all = visible.length ? boundsOfPoints(visible.flatMap(getWorldCorners)) : { x: 0, y: 0, width: 800, height: 600 };
    box = { x: all.x - padding, y: all.y - padding, width: all.width + padding * 2, height: all.height + padding * 2 };
  }
  const ruler = guides ? RULER : 0;
  const width = Math.max(1, box.width + ruler);
  const height = Math.max(1, box.height + ruler);
  const svg = element("svg", { xmlns: NS, width, height, viewBox: `${box.x - ruler} ${box.y - ruler} ${width} ${height}` });
  if (defs) svg.append(defs.cloneNode(true));
  if (background) svg.append(element("rect", { ...box, fill: background }));
  if (grid) {
    const lines = buildGrid(grid, { zoom: 1, panX: -box.x, panY: -box.y, width: box.width, height: box.height });
    lines.setAttribute("transform", `translate(${box.x} ${box.y})`);
    const clip = element("svg", { x: box.x, y: box.y, width: box.width, height: box.height, viewBox: `${box.x} ${box.y} ${box.width} ${box.height}` });
    clip.append(lines);
    svg.append(clip);
  }
  svg.append(...visible.map(buildElement));
  if (guides) {
    const g = element("g", { "font-family": "sans-serif", "font-size": 9, fill: "#71717a", stroke: "none" });
    g.append(
      element("rect", { x: box.x - ruler, y: box.y - ruler, width, height: ruler, fill: "#f4f4f5" }),
      element("rect", { x: box.x - ruler, y: box.y - ruler, width: ruler, height, fill: "#f4f4f5" }),
    );
    let step = 50;
    while (Math.max(box.width, box.height) / step > 30) step *= 2;
    const tick = (x: number, y: number, label: number, vertical: boolean) => {
      const text = element("text", { x, y });
      if (vertical) text.setAttribute("transform", `rotate(-90 ${x} ${y})`);
      text.textContent = String(label);
      g.append(text);
    };
    for (let v = Math.ceil(box.x / step) * step; v <= box.x + box.width; v += step) tick(v + 2, box.y - 10, v, false);
    for (let v = Math.ceil(box.y / step) * step; v <= box.y + box.height; v += step) tick(box.x - 10, v - 2, v, true);
    svg.append(g);
  }
  // Exports don't depend on the app's theme variables.
  const text = new XMLSerializer().serializeToString(svg).replace(/var\(--[a-z-]+, (#[0-9a-f]{6})\)/gi, "$1");
  return { svg: text, width, height };
}
