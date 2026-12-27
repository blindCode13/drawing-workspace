import { boundsOfPoints } from "../geometry/math";
import { distanceToSegment } from "../geometry/polygon";
import type { Vec2 } from "../geometry/types";
import type { StrokeObject } from "../objects/types";
import { createId } from "../utils/id";
import { buildCenterlinePath } from "./path";
import type { StrokePoint } from "./types";

/**
 * Cuts out the part of a stroke within `radius` of the segment a→b (all in the stroke's local space).
 * Returns null when nothing was touched, otherwise the surviving pieces.
 */
export function splitStroke(stroke: StrokeObject, a: Vec2, b: Vec2, radius: number): StrokeObject[] | null {
  const source = stroke.points;
  const spacing = Math.max(radius / 3, 0.25);
  // Add points along long segments so cuts land where the eraser is.
  const dense: StrokePoint[] = source.slice(0, 1);
  for (let i = 1; i < source.length; i++) {
    const p = source[i - 1];
    const q = source[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / spacing));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      dense.push(s === steps ? q : { ...q, x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }

  const runs: StrokePoint[][] = [[]];
  let erased = false;
  for (const point of dense) {
    if (distanceToSegment(point, a, b) <= radius) {
      erased = true;
      if (runs[runs.length - 1].length) runs.push([]);
    } else {
      runs[runs.length - 1].push(point);
    }
  }
  if (!erased) return null;

  return runs
    .filter((points) => points.length > 1)
    .map((points) => ({
      ...stroke,
      id: createId("stroke"),
      points,
      geometry: { kind: "centerline", pathData: buildCenterlinePath(points) },
      bounds: boundsOfPoints(points),
    }));
}
