import { isInteractive } from "../document/operations";
import type { Page } from "../document/types";
import { boundsOfPoints, distance } from "../geometry/math";
import { applyToPoint, determinant, invert } from "../geometry/matrix";
import {
  distanceToSegment,
  pointInPolygon,
  rectsOverlap,
  segmentsIntersect,
} from "../geometry/polygon";
import type { Vec2 } from "../geometry/types";
import { getOutline, getWorldCorners, strokeScale } from "../objects/geometry";
import type { DocObject } from "../objects/types";

/** True if `point` (document space) is on the object's ink, within `tolerance` document units. */
export function objectHitsPoint(object: DocObject, point: Vec2, tolerance: number): boolean {
  const inverse = invert(object.transform);
  if (!inverse) return false;
  const scale = Math.sqrt(Math.abs(determinant(object.transform)));
  if (scale < 1e-9) return false;

  const local = applyToPoint(inverse, point);
  const reach = (object.style.width * strokeScale(object)) / 2 / scale + tolerance / scale;
  const { x, y, width, height } = object.bounds;
  if (local.x < x - reach || local.x > x + width + reach) return false;
  if (local.y < y - reach || local.y > y + height + reach) return false;

  // Erased parts can't be clicked.
  for (const erasure of object.erasures ?? []) {
    const trail = erasure.points;
    const near = (i: number) => distanceToSegment(local, trail[Math.max(0, i - 1)], trail[i]) < erasure.width / 2;
    if (trail.some((_, i) => near(i))) return false;
  }

  const { paths, filled } = getOutline(object);
  return paths.some((points) => {
    if (points.length === 1) return distance(local, points[0]) <= reach;
    if (filled && pointInPolygon(local, points)) return true;
    return points.some((p, i) => i > 0 && distanceToSegment(local, points[i - 1], p) <= reach);
  });
}

/** The topmost interactive object under the point, if any. */
export function pickTopObject(
  page: Page,
  point: Vec2,
  tolerance: number,
  includeLocked = false,
): DocObject | undefined {
  for (let l = page.layers.length - 1; l >= 0; l--) {
    const layer = page.layers[l];
    for (let o = layer.objects.length - 1; o >= 0; o--) {
      const object = layer.objects[o];
      const pickable = includeLocked ? layer.visible && object.visible : isInteractive(layer, object);
      if (pickable && objectHitsPoint(object, point, tolerance)) return object;
    }
  }
  return undefined;
}

/** Every interactive object touched by the segment a→b (sampled so fast pointer moves don't skip strokes). */
export function pickObjectsAlongSegment(
  page: Page,
  a: Vec2,
  b: Vec2,
  tolerance: number,
): DocObject[] {
  const found = new Map<string, DocObject>();
  const length = distance(a, b);
  const step = Math.max(tolerance / 2, 1e-6);
  const samples = Math.max(1, Math.ceil(length / step));

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    for (const layer of page.layers) {
      for (const object of layer.objects) {
        if (found.has(object.id) || !isInteractive(layer, object)) continue;
        if (objectHitsPoint(object, point, tolerance)) found.set(object.id, object);
      }
    }
  }
  return [...found.values()];
}

function objectTouchesPolygon(object: DocObject, polygon: readonly Vec2[]): boolean {
  return getOutline(object).paths.some((path) => {
    const points = path.map((p) => applyToPoint(object.transform, p));
    if (points.some((p) => pointInPolygon(p, polygon))) return true;
    return points.some(
      (p, i) =>
        i > 0 && polygon.some((q, j) => segmentsIntersect(points[i - 1], p, q, polygon[(j + 1) % polygon.length])),
    );
  });
}

/** Interactive objects whose ink is inside or crosses the polygon (box and lasso selection). */
export function pickObjectsInPolygon(page: Page, polygon: readonly Vec2[]): DocObject[] {
  if (polygon.length < 3) return [];
  const polygonBounds = boundsOfPoints(polygon);
  const result: DocObject[] = [];

  for (const layer of page.layers) {
    for (const object of layer.objects) {
      if (!isInteractive(layer, object)) continue;
      // Cheap reject using the object's box before the exact test.
      if (!rectsOverlap(boundsOfPoints(getWorldCorners(object)), polygonBounds)) continue;
      if (objectTouchesPolygon(object, polygon)) result.push(object);
    }
  }
  return result;
}
