import { applyToPoint, determinant } from "../geometry/matrix";
import type { Rect, Vec2 } from "../geometry/types";
import { isLinear, shapePaths } from "./shapes";
import type { DocObject } from "./types";

/** Scale factors of a transform along its local x and y axes. */
export function axisScales(object: DocObject): { sx: number; sy: number } {
  const [a, b] = object.transform;
  const sx = Math.hypot(a, b) || 1;
  return { sx, sy: Math.abs(determinant(object.transform)) / sx || 1 };
}

/**
 * What `style.width` must be multiplied by to get document units. Strokes thicken as they are
 * scaled up; a shape's border keeps the thickness it was given.
 */
export function strokeScale(object: DocObject): number {
  return object.type === "shape" ? 1 : Math.sqrt(Math.abs(determinant(object.transform))) || 1;
}

/** The object's box in its local space, including half the stroke width so the box encloses the ink. */
export function getLocalBox(object: DocObject): Rect {
  // Shape boxes hug the geometry, so their edges line up with the grid.
  const half = object.type === "shape" ? 0 : object.style.width / 2;
  const hx = half;
  const hy = half;
  const { x, y, width, height } = object.bounds;
  return { x: x - hx, y: y - hy, width: width + hx * 2, height: height + hy * 2 };
}

const corners = ({ x, y, width, height }: Rect): Vec2[] => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
];

/** The object's outline in local space; `filled` means a click inside it counts as a hit. */
export function getOutline(object: DocObject): { paths: (readonly Vec2[])[]; filled: boolean } {
  const loop = (points: readonly Vec2[]) => [...points, points[0]];
  switch (object.type) {
    case "stroke":
      return object.style.filled
        ? { paths: [loop(object.points)], filled: true }
        : { paths: [object.points], filled: false };
    case "shape": {
      const { sx, sy } = axisScales(object);
      const paths = shapePaths(object, sx, sy).map((path) => {
        const points = path.points.map((p) => ({ x: p.x / sx, y: p.y / sy }));
        return path.closed ? loop(points) : points;
      });
      const fill = object.style.fill;
      return { paths, filled: !isLinear(object.shape) && !!fill && fill !== "transparent" };
    }
    case "math":
    case "image":
    case "text":
      return { paths: [loop(corners(object.bounds))], filled: true };
  }
}

/** The four corners of the object's box in document space: top-left, top-right, bottom-right, bottom-left. */
export function getWorldCorners(object: DocObject): Vec2[] {
  return corners(getLocalBox(object)).map((corner) => applyToPoint(object.transform, corner));
}
