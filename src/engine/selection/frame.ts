import { applyToPoint, multiply, rotation, translation, type Matrix } from "../geometry/matrix";
import type { Vec2 } from "../geometry/types";
import { getWorldCorners } from "../objects/geometry";
import type { DocObject } from "../objects/types";

/**
 * The oriented box that controls a selection. A single object keeps its own
 * rotation; a multi-selection uses an axis-aligned box around all its objects.
 */
export interface Frame {
  cx: number;
  cy: number;
  width: number;
  height: number;
  /** Radians, clockwise on screen. */
  rotation: number;
}

export type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export interface HandleDef {
  id: HandleId;
  /** Direction in frame-local space: -1, 0 or 1 per axis. */
  sx: number;
  sy: number;
}

/** Clockwise from the top-left. Even indices are corners, odd indices are edge midpoints. */
export const HANDLES: readonly HandleDef[] = [
  { id: "nw", sx: -1, sy: -1 },
  { id: "n", sx: 0, sy: -1 },
  { id: "ne", sx: 1, sy: -1 },
  { id: "e", sx: 1, sy: 0 },
  { id: "se", sx: 1, sy: 1 },
  { id: "s", sx: 0, sy: 1 },
  { id: "sw", sx: -1, sy: 1 },
  { id: "w", sx: -1, sy: 0 },
];

const MIN_SIZE = 1e-3;

export function computeFrame(objects: readonly DocObject[]): Frame | null {
  if (objects.length === 0) return null;

  if (objects.length === 1) {
    const object = objects[0];
    const [a, b] = object.transform;
    const length = Math.hypot(a, b);
    const ux = length > 1e-9 ? a / length : 1;
    const uy = length > 1e-9 ? b / length : 0;
    const vx = -uy;
    const vy = ux;

    let minU = Infinity;
    let maxU = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    for (const corner of getWorldCorners(object)) {
      const u = corner.x * ux + corner.y * uy;
      const v = corner.x * vx + corner.y * vy;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const centerU = (minU + maxU) / 2;
    const centerV = (minV + maxV) / 2;
    return {
      cx: ux * centerU + vx * centerV,
      cy: uy * centerU + vy * centerV,
      width: Math.max(maxU - minU, MIN_SIZE),
      height: Math.max(maxV - minV, MIN_SIZE),
      rotation: Math.atan2(uy, ux),
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const object of objects) {
    for (const corner of getWorldCorners(object)) {
      minX = Math.min(minX, corner.x);
      minY = Math.min(minY, corner.y);
      maxX = Math.max(maxX, corner.x);
      maxY = Math.max(maxY, corner.y);
    }
  }
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    width: Math.max(maxX - minX, MIN_SIZE),
    height: Math.max(maxY - minY, MIN_SIZE),
    rotation: 0,
  };
}

/** Frame-local (origin at center) to document space. */
export function frameMatrix(frame: Frame): Matrix {
  return multiply(translation(frame.cx, frame.cy), rotation(frame.rotation));
}

/** The 8 handle positions in document space, in HANDLES order. */
export function frameHandlePoints(frame: Frame): Vec2[] {
  const matrix = frameMatrix(frame);
  return HANDLES.map((handle) =>
    applyToPoint(matrix, { x: (handle.sx * frame.width) / 2, y: (handle.sy * frame.height) / 2 }),
  );
}
