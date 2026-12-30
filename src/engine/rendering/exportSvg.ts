import type { Rect } from "../geometry/types";
import { boundsOfPoints } from "../geometry/math";
import { getWorldCorners } from "../objects/geometry";
import type { Analysis } from "../graph/analyze";
import { buildGraphs } from "../graph/render";
import type { GraphExpression } from "../graph/types";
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
  /** Without a page size: an area that must be included, such as the graph on screen. */
  area?: Rect;
  /** null leaves the background transparent. */
  background: string | null;
  defs: Element | null;
  padding?: number;
  /** Plotted equations to include. */
  graphs?: { list: readonly GraphExpression[]; analyses: ReadonlyMap<string, Analysis> };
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
export function exportSvg({ objects, page, background, defs, padding = 32, grid, guides, graphs, area }: SvgRequest): SvgResult {
  const visible = objects.filter((o) => o.visible);
  let box = page ? { x: 0, y: 0, ...page } : null;
  if (!box) {
    const all = visible.length ? boundsOfPoints(visible.flatMap(getWorldCorners)) : { x: 0, y: 0, width: 800, height: 600 };
    box = { x: all.x - padding, y: all.y - padding, width: all.width + padding * 2, height: all.height + padding * 2 };
  }
  if (!page && area) {
    const drawn = visible.length ? [box] : [];
    box = boundsOfPoints([...drawn, area].flatMap((r) => [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y + r.height }]));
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
  if (graphs) {
    // Curves are computed at 1 board px = 1 output px, inside the exported area only.
    const view = { zoom: 1, panX: -box.x, panY: -box.y, width: box.width, height: box.height };
    const layer = buildGraphs(graphs.list, graphs.analyses, view);
    layer.setAttribute("transform", `translate(${box.x} ${box.y})`);
    const clip = element("svg", { x: box.x, y: box.y, width: box.width, height: box.height, viewBox: `${box.x} ${box.y} ${box.width} ${box.height}` });
    clip.append(layer);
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
