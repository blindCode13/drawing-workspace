import type { Analysis } from "./analyze";
import { tip } from "./vector";
import { sample, type GraphView } from "./sample";
import { GRAPH_UNIT, type GraphExpression } from "./types";

const NS = "http://www.w3.org/2000/svg";

/** All plotted curves in screen pixels. Line thickness stays the same at every zoom. */
export function buildGraphs(
  expressions: readonly GraphExpression[],
  analyses: ReadonlyMap<string, Analysis>,
  view: GraphView,
): SVGGElement {
  const group = document.createElementNS(NS, "g");
  const scale = view.zoom * GRAPH_UNIT;
  for (const expression of expressions) {
    const plot = analyses.get(expression.id)?.plot;
    if (!expression.plotted || !plot) continue;
    if (plot.kind === "points") {
      for (const p of plot.points) {
        const dot = document.createElementNS(NS, "circle");
        for (const [k, v] of Object.entries({
          cx: view.panX + p.x * scale, cy: view.panY - p.y * scale, r: 5, fill: expression.color,
        })) dot.setAttribute(k, String(v));
        group.append(dot);
      }
      continue;
    }
    if (plot.kind === "vector") {
      const end = tip(plot);
      const [x1, y1, x2, y2] = [view.panX + plot.at.x * scale, view.panY - plot.at.y * scale, view.panX + end.x * scale, view.panY - end.y * scale];
      const a = Math.atan2(y2 - y1, x2 - x1);
      const head = (d: number) => `${x2 - 13 * Math.cos(a + d)} ${y2 - 13 * Math.sin(a + d)}`;
      const arrow = document.createElementNS(NS, "path");
      for (const [k, v] of Object.entries({
        d: `M${x1} ${y1}L${x2} ${y2}M${head(0.45)}L${x2} ${y2}L${head(-0.45)}`,
        fill: "none", stroke: expression.color, "stroke-width": 2.5, "stroke-linecap": "round",
      })) arrow.setAttribute(k, String(v));
      const label = document.createElementNS(NS, "text");
      for (const [k, v] of Object.entries({ x: x2 + 8, y: y2 - 8, fill: expression.color, "font-size": 15 })) label.setAttribute(k, String(v));
      label.textContent = plot.name ? `${plot.name}\u20d7` : "";
      group.append(arrow, label);
      continue;
    }
    const d = sample(plot, expression.limits, view).lines
      .map((line) => `M${line.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join("L")}`)
      .join("");
    if (!d) continue;
    if (plot.kind === "implicit" && plot.shade) {
      // Fill the side that satisfies the inequality, one run of cells per row.
      let area = "";
      for (let top = 0; top < view.height; top += 6) {
        let start = -1;
        for (let left = 0; left <= view.width + 6; left += 6) {
          const inside = left < view.width && plot.F((left + 3 - view.panX) / scale, (view.panY - top - 3) / scale) > 0;
          if (inside && start < 0) start = left;
          if (!inside && start >= 0) {
            area += `M${start} ${top}h${left - start}v6H${start}z`;
            start = -1;
          }
        }
      }
      const fill = document.createElementNS(NS, "path");
      for (const [k, v] of Object.entries({ d: area, fill: expression.color, "fill-opacity": 0.16 })) fill.setAttribute(k, String(v));
      group.append(fill);
    }
    const path = document.createElementNS(NS, "path");
    for (const [k, v] of Object.entries({
      d, fill: "none", stroke: expression.color, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round",
      "stroke-dasharray": (plot.kind === "implicit" && plot.strict) ? "8 7" : "none",
    })) path.setAttribute(k, String(v));
    group.append(path);
  }
  return group;
}
