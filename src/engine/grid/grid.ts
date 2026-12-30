import type { Vec2 } from "../geometry/types";
import { GRAPH_UNIT } from "../graph/types";
import type { GridSettings } from "./types";

const NS = "http://www.w3.org/2000/svg";
const ROOT3 = Math.sqrt(3);
const SPOKE = Math.PI / 12;

export interface GridView {
  zoom: number;
  panX: number;
  panY: number;
  width: number;
  height: number;
}

/** A graph with numbered axes: it respaces itself and allows practically unlimited zoom. */
export const isAxisGraph = (grid: GridSettings): boolean => grid.type === "graph" && grid.axis;

/** The smallest 1, 2 or 5 × 10ⁿ that is at least `value`. */
function niceStep(value: number): number {
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].find((m) => m * power >= value * (1 - 1e-9))! * power;
}

/** Cell size in document units at this zoom, and how many cells make a bold one. */
export function gridStep(grid: GridSettings, zoom: number): { step: number; major: number } {
  // With axes, spacing is a round number of graph units: 0, 1, 2, 3 at 100% zoom.
  if (isAxisGraph(grid)) return { step: (niceStep(80 / (zoom * GRAPH_UNIT)) / 5) * GRAPH_UNIT, major: 5 };
  if (grid.type === "radial" && grid.axis) return { step: niceStep(48 / (zoom * GRAPH_UNIT)) * GRAPH_UNIT, major: 0 };
  let step = grid.size;
  if (grid.dynamic) step *= 2 ** Math.ceil(Math.log2(16 / (grid.size * zoom)));
  else while (step * zoom < 8) step *= 5; // never a solid wash when zoomed far out
  return { step, major: grid.type === "graph" ? grid.majorEvery : 0 };
}

const SUPERSCRIPT: Record<string, string> = {
  "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
};

/** Axis labels: plain up to 10,000 and down to 0.001, powers of ten beyond. */
export function formatNumber(value: number): string {
  if (value === 0) return "0";
  const size = Math.abs(value);
  if (size < 10000 && size >= 0.001) return String(Number(value.toPrecision(10)));
  let power = Math.floor(Math.log10(size) + 1e-9);
  let lead = Number((value / 10 ** power).toPrecision(6));
  if (Math.abs(lead) >= 10) {
    lead /= 10;
    power += 1;
  }
  const exponent = String(power).split("").map((c) => SUPERSCRIPT[c]).join("");
  if (lead === 1) return `10${exponent}`;
  if (lead === -1) return `-10${exponent}`;
  return `${lead}×10${exponent}`;
}

/** Snaps a document point to the nearest intersection (or line) of the grid. */
export function snapToGridPoint(point: Vec2, grid: GridSettings, zoom: number): Vec2 {
  const { step } = gridStep(grid, zoom);
  const round = (v: number, s = step) => Math.round(v / s) * s;
  switch (grid.type) {
    case "horizontal":
      return { x: point.x, y: round(point.y) };
    case "vertical":
      return { x: round(point.x), y: point.y };
    case "radial": {
      const r = round(Math.hypot(point.x, point.y));
      const a = round(Math.atan2(point.y, point.x), SPOKE);
      return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    }
    case "triangle":
    case "isometric": {
      // Two lattice vectors; try the cell's corners and take the nearest.
      const u = grid.type === "triangle" ? { x: step, y: 0 } : { x: (step * ROOT3) / 2, y: step / 2 };
      const v = grid.type === "triangle" ? { x: step / 2, y: (step * ROOT3) / 2 } : { x: 0, y: step };
      const det = u.x * v.y - v.x * u.y;
      const i = Math.floor((point.x * v.y - v.x * point.y) / det);
      const j = Math.floor((u.x * point.y - point.x * u.y) / det);
      let best = point;
      let distance = Infinity;
      for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const x = (i + di) * u.x + (j + dj) * v.x;
        const y = (i + di) * u.y + (j + dj) * v.y;
        const d = Math.hypot(x - point.x, y - point.y);
        if (d < distance) [best, distance] = [{ x, y }, d];
      }
      return best;
    }
    default:
      return { x: round(point.x), y: round(point.y) };
  }
}

const node = (name: string, attributes: Record<string, string | number>, text?: string) => {
  const element = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attributes)) element.setAttribute(k, String(v));
  if (text !== undefined) element.textContent = text;
  return element;
};

/** Grid indices covering 0..length on an axis whose origin is at `origin`. */
function range(origin: number, spacing: number, length: number): number[] {
  const first = Math.ceil(-origin / spacing);
  const count = Math.max(0, Math.min(2000, Math.floor((length - origin) / spacing) - first + 1));
  return Array.from({ length: count }, (_, i) => first + i);
}

/** Parallel lines at `angle`, `spacing` apart, one of them through the origin. */
function family(view: GridView, angle: number, spacing: number): string {
  const along = { x: Math.cos(angle), y: Math.sin(angle) };
  const normal = { x: -along.y, y: along.x };
  const corners = [[0, 0], [view.width, 0], [0, view.height], [view.width, view.height]].map(([x, y]) => ({
    x: x - view.panX,
    y: y - view.panY,
  }));
  const offsets = corners.map((c) => c.x * normal.x + c.y * normal.y);
  const reach = corners.map((c) => c.x * along.x + c.y * along.y);
  const from = Math.min(...reach);
  const to = Math.max(...reach);
  let d = "";
  const first = Math.ceil(Math.min(...offsets) / spacing);
  const last = Math.min(Math.floor(Math.max(...offsets) / spacing), first + 1500);
  for (let i = first; i <= last; i++) {
    const bx = view.panX + normal.x * i * spacing;
    const by = view.panY + normal.y * i * spacing;
    d += `M${bx + along.x * from} ${by + along.y * from}L${bx + along.x * to} ${by + along.y * to}`;
  }
  return d;
}

/** The grid as SVG, in screen pixels. Also used (at zoom 1) by export. */
export function buildGrid(grid: GridSettings, view: GridView): SVGGElement {
  const group = node("g", { fill: "none" }) as SVGGElement;
  const { zoom, panX, panY, width, height } = view;
  const { step, major } = gridStep(grid, zoom);
  const spacing = step * zoom;
  const custom = grid.color;
  const stroke = (d: string, strong: boolean, weight = 1) => {
    const path = node("path", { d, "stroke-width": weight });
    path.style.stroke = custom || (strong ? "var(--grid-strong, #a1a1aa)" : "var(--grid, #e4e4e7)");
    if (custom) path.style.strokeOpacity = strong ? "0.85" : "0.4";
    group.append(path);
    return path;
  };

  if (grid.type === "dots") {
    let d = "";
    for (const i of range(panX, spacing, width)) {
      for (const j of range(panY, spacing, height)) d += `M${panX + i * spacing} ${panY + j * spacing}h0`;
    }
    const dots = stroke(d, !custom, 2.5);
    dots.setAttribute("stroke-linecap", "round");
    return group;
  }
  if (grid.type === "triangle" || grid.type === "isometric") {
    const base = grid.type === "triangle" ? 0 : Math.PI / 6;
    for (let k = 0; k < 3; k++) stroke(family(view, base + (k * Math.PI) / 3, (spacing * ROOT3) / 2), false);
    return group;
  }

  const label = (x: number, y: number, text: string, anchor: string) => {
    const element = node("text", {
      x, y, "text-anchor": anchor, "font-size": 14, "font-weight": 500, "font-family": "sans-serif",
      "stroke-width": 3, "paint-order": "stroke",
    }, text);
    element.style.fill = "var(--grid-text, #52525b)";
    element.style.stroke = "var(--canvas, #ffffff)";
    group.append(element);
  };

  if (grid.type === "radial") {
    const corners = [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => Math.hypot(x - panX, y - panY));
    const far = Math.max(...corners);
    const inside = panX >= 0 && panX <= width && panY >= 0 && panY <= height;
    const near = inside ? 0 : Math.hypot(Math.max(-panX, 0, panX - width), Math.max(-panY, 0, panY - height));
    const first = Math.max(1, Math.ceil(near / spacing));
    for (let i = first; i <= Math.min(Math.floor(far / spacing), first + 500); i++) {
      const circle = node("circle", { cx: panX, cy: panY, r: i * spacing, "stroke-width": 1 });
      circle.style.stroke = custom || "var(--grid, #e4e4e7)";
      group.append(circle);
    }
    let spokes = "";
    for (let a = 0; a < 24; a++) spokes += `M${panX} ${panY}l${Math.cos(a * SPOKE) * far} ${Math.sin(a * SPOKE) * far}`;
    stroke(spokes, false);
    if (grid.axis) {
      stroke(`M0 ${panY}H${width}M${panX} 0V${height}`, true, 1.5);
      const every = Math.max(1, Math.ceil(48 / spacing));
      for (const i of range(panX, spacing, width)) if (i && i % every === 0) label(panX + i * spacing, panY + 17, formatNumber(Math.abs(i * step) / GRAPH_UNIT), "middle");
    }
    return group;
  }

  const columns = grid.type === "horizontal" ? [] : range(panX, spacing, width);
  const rows = grid.type === "vertical" ? [] : range(panY, spacing, height);
  let thin = "";
  let bold = "";
  for (const i of columns) {
    const d = `M${Math.round(panX + i * spacing) + 0.5} 0V${height}`;
    if (major && i % major === 0) bold += d;
    else thin += d;
  }
  for (const j of rows) {
    const d = `M0 ${Math.round(panY + j * spacing) + 0.5}H${width}`;
    if (major && j % major === 0) bold += d;
    else thin += d;
  }
  stroke(thin, false);
  if (bold) stroke(bold, true);

  if (isAxisGraph(grid)) {
    stroke(`M0 ${Math.round(panY) + 0.5}H${width}M${Math.round(panX) + 0.5} 0V${height}`, true, 2);
    // Labels stay on screen when their axis has scrolled away.
    const labelY = Math.min(Math.max(panY + 17, 17), height - 6);
    const labelX = Math.min(Math.max(panX - 6, 40), width - 8);
    for (const i of columns) if (i % major === 0 && i !== 0) label(panX + i * spacing, labelY, formatNumber((i * step) / GRAPH_UNIT), "middle");
    for (const j of rows) if (j % major === 0 && j !== 0) label(labelX, panY + j * spacing + 4, formatNumber((-j * step) / GRAPH_UNIT), "end");
    label(panX - 6, panY + 17, "0", "end");
    label(width - 8, Math.min(Math.max(panY - 8, 14), height - 8), "x", "end");
    label(Math.min(Math.max(panX + 10, 10), width - 14), 14, "y", "start");
  }
  return group;
}
