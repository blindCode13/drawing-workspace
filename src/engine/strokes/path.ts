import { midpoint, roundTo } from "../geometry/math";
import type { Vec2 } from "../geometry/types";

const fmt = (n: number): string => String(roundTo(n, 2));

/**
 * Builds an SVG path through the points using quadratic curves between
 * midpoints, which smooths out polyline corners without overshoot.
 */
export function buildCenterlinePath(points: readonly Vec2[]): string {
  const count = points.length;
  if (count === 0) return "";

  const first = points[0];
  if (count === 1) {
    // Zero-length segment; with round caps this renders as a dot.
    return `M${fmt(first.x)} ${fmt(first.y)}L${fmt(first.x)} ${fmt(first.y)}`;
  }
  if (count === 2) {
    const second = points[1];
    return `M${fmt(first.x)} ${fmt(first.y)}L${fmt(second.x)} ${fmt(second.y)}`;
  }

  let d = `M${fmt(first.x)} ${fmt(first.y)}`;
  for (let i = 1; i < count - 1; i++) {
    const control = points[i];
    const end = midpoint(control, points[i + 1]);
    d += `Q${fmt(control.x)} ${fmt(control.y)} ${fmt(end.x)} ${fmt(end.y)}`;
  }
  const last = points[count - 1];
  d += `L${fmt(last.x)} ${fmt(last.y)}`;
  return d;
}
