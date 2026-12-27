import { replaceObjects } from "../document/operations";
import { applyToPoint, invert, multiply, rotation, translation } from "../geometry/matrix";
import { boundsOfPoints, distance } from "../geometry/math";
import type { Vec2 } from "../geometry/types";
import { ReplaceObjectsCommand } from "../history/commands";
import type { InputSample } from "../input/types";
import { distanceToSegment } from "../geometry/polygon";
import {
  canRound, cornerRadius, edgeKey, edgePairs, hasVertices, isLinear, SHAPE_SPECS, shapeEdges, shapeVertices,
} from "../objects/shapes";
import type { ShapeObject } from "../objects/types";
import type { OverlayModel } from "../rendering/types";
import type { ToolContext } from "./types";

const HIT_PX = 8;
/** Closest a radius dot comes to its corner, so it never sits on the edges. */
const DOT_INSET = 30;

interface Drag {
  before: ShapeObject;
  /** Vertices being moved; empty for a corner-radius drag. */
  indices: number[];
  /** Corner whose radius dot is held. */
  corner: number | null;
  edge: string | null;
  /** The multi-select key was held: toggle instead of replace. */
  add?: boolean;
  start: Vec2;
  press: Vec2;
  moved: boolean;
}

interface Dot {
  index: number;
  position: Vec2;
  vertex: Vec2;
  /** Unit vector from the vertex into the shape, and sine of half the corner angle. */
  inward: Vec2;
  sine: number;
}

type Hit = Pick<Drag, "indices" | "corner" | "edge">;

/**
 * On-canvas shape handles: corner-radius dots, endpoints of lines and arrows, and in edit mode
 * every point and edge.
 */
export class ShapeEditor {
  private drag: Drag | null = null;

  constructor(private readonly ctx: ToolContext) {}

  get busy(): boolean {
    return this.drag !== null;
  }

  target(): ShapeObject | null {
    // The selected object is looked up fresh, so live edits are seen.
    return this.ctx.getSelectedShape();
  }

  private editing(shape: ShapeObject): boolean {
    return this.ctx.getEditingShape() === shape.id;
  }

  /** Lines and edited shapes use their own handles instead of the resize box. */
  replacesFrame(): boolean {
    const shape = this.target();
    return !!shape && (this.editing(shape) || isLinear(shape.shape));
  }

  private toScreen(shape: ShapeObject, p: Vec2): Vec2 {
    return this.ctx.viewport.documentToScreen(applyToPoint(shape.transform, p));
  }

  private toLocal(shape: ShapeObject, screen: Vec2): Vec2 {
    const world = this.ctx.viewport.screenToDocument(screen);
    const inverse = invert(shape.transform);
    return inverse ? applyToPoint(inverse, world) : world;
  }

  private dots(shape: ShapeObject): Dot[] {
    if (!canRound(shape.shape) || !this.editing(shape)) return [];
    const points = shapeVertices(shape).map((p) => this.toScreen(shape, p));
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    // Too small or too busy a shape would be covered in dots.
    if (Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 76) return [];
    const zoom = this.ctx.viewport.zoom;

    return points.flatMap((vertex, index): Dot[] => {
      const unit = (q: Vec2) => {
        const length = distance(vertex, q) || 1;
        return { x: (q.x - vertex.x) / length, y: (q.y - vertex.y) / length, length };
      };
      const u = unit(points[(index - 1 + points.length) % points.length]);
      const v = unit(points[(index + 1) % points.length]);
      const sum = Math.hypot(u.x + v.x, u.y + v.y);
      if (sum < 0.05) return [];
      const inward = { x: (u.x + v.x) / sum, y: (u.y + v.y) / sum };
      const cosine = sum / 2;
      const sine = Math.sqrt(Math.max(0.01, 1 - cosine * cosine));
      const reach = Math.min(u.length, v.length) / 2 / Math.max(cosine, 0.2);
      const d = Math.min(reach, Math.max(DOT_INSET, (cornerRadius(shape, index) * zoom) / sine));
      return [{ index, position: { x: vertex.x + inward.x * d, y: vertex.y + inward.y * d }, vertex, inward, sine }];
    });
  }

  private hit(shape: ShapeObject, screen: Vec2): Hit | null {
    const none = { corner: null, edge: null, indices: [] };
    const dot = this.dots(shape).find((d) => distance(d.position, screen) <= HIT_PX);
    if (dot) return { ...none, corner: dot.index };

    const editing = this.editing(shape);
    const linear = isLinear(shape.shape);
    if (!hasVertices(shape.shape) || (!editing && !linear)) return null;
    const points = shapeVertices(shape).map((p) => this.toScreen(shape, p));
    const vertex = points.findIndex((p) => distance(p, screen) <= HIT_PX);
    if (vertex >= 0) return { ...none, indices: [vertex] };
    const pair = edgePairs(shape.shape, points.length).find(
      ([a, b]) => distanceToSegment(screen, points[a], points[b]) <= HIT_PX - 2,
    );
    if (!pair) return null;
    // Outside edit mode, dragging a line's body moves all of it.
    return editing
      ? { ...none, indices: pair, edge: edgeKey(...pair) }
      : { ...none, indices: points.map((_, i) => i) };
  }

  cursor(screen: Vec2): string | null {
    const shape = this.target();
    const hit = shape && this.hit(shape, screen);
    if (!hit) return null;
    return hit.corner !== null || hit.indices.length === 1 ? "pointer" : "move";
  }

  /** True when the press grabbed a handle. */
  begin(sample: InputSample): boolean {
    const shape = this.target();
    const hit = shape && this.hit(shape, sample);
    if (!shape || !hit) {
      this.ctx.setShapeFocus({ corners: [], points: [], edge: null });
      return false;
    }
    this.drag = { ...hit, add: sample[this.ctx.getModifiers().multi], before: shape, start: this.toLocal(shape, sample), press: { x: sample.x, y: sample.y }, moved: false };
    return true;
  }

  move(sample: InputSample): void {
    const drag = this.drag;
    if (!drag) return;
    if (!drag.moved && distance(sample, drag.press) < 3) return;
    drag.moved = true;
    const { before, indices, start, corner } = drag;

    if (corner !== null) {
      const dot = this.dots(before).find((d) => d.index === corner);
      if (!dot) return;
      const along =
        (sample.x - drag.press.x) * dot.inward.x + (sample.y - drag.press.y) * dot.inward.y;
      const radius = Math.max(0, Math.round(cornerRadius(before, corner) + (along * dot.sine) / this.ctx.viewport.zoom));
      // Picked dots change together; dragging an unpicked dot with nothing picked changes all.
      const picked = this.ctx.getShapeFocus().corners;
      let params;
      if (picked.includes(corner)) {
        const radii = { ...before.params?.radii };
        for (const index of picked) radii[index] = radius;
        params = { ...before.params, radii };
      } else {
        params = { ...before.params, radius, radii: undefined };
      }
      replaceObjects(this.ctx.page, [{ ...before, params }]);
      this.ctx.invalidate("document");
      return;
    }

    const points = shapeVertices(before);
    const pointer = this.toLocal(before, sample);
    const lead = points[indices[0]];
    const free =
      indices.length === 1 ? pointer : { x: lead.x + pointer.x - start.x, y: lead.y + pointer.y - start.y };
    const inverse = invert(before.transform);
    const to =
      this.ctx.snapping() && inverse
        ? applyToPoint(inverse, this.ctx.snap(applyToPoint(before.transform, free)))
        : free;
    const picked = this.ctx.getShapeFocus().points;
    const moving = indices.length === 1 && picked.includes(indices[0]) ? picked : indices;
    this.apply(before, points.map((p, i) =>
      moving.includes(i) ? { x: p.x + to.x - lead.x, y: p.y + to.y - lead.y } : p,
    ));
  }

  end(): void {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    if (drag.moved && drag.corner === null) this.levelLine();
    const after = this.target();
    if (!drag.moved) {
      // A click picks; with the multi-select key it adds to or removes from the picks.
      const focus = this.ctx.getShapeFocus();
      const toggle = (list: number[], value: number | null) => {
        if (value === null) return drag.add ? list : [];
        if (!drag.add) return [value];
        return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      };
      const point = drag.indices.length === 1 ? drag.indices[0] : null;
      this.ctx.setShapeFocus({
        corners: toggle(focus.corners, drag.corner),
        points: toggle(focus.points, point),
        edge: drag.edge,
      });
    } else if (after && after !== drag.before) {
      this.ctx.history.record(new ReplaceObjectsCommand([drag.before], [after]));
    }
  }

  cancel(): void {
    if (!this.drag) return;
    replaceObjects(this.ctx.page, [this.drag.before]);
    this.drag = null;
    this.ctx.invalidate("document");
  }

  /** Double-click: remove the point under the cursor, or add one on the edge. */
  toggleVertex(screen: Vec2): void {
    const shape = this.target();
    // 3D shapes have a fixed set of points.
    if (!shape || SHAPE_SPECS[shape.shape].faces) return;
    const hit = this.hit(shape, screen);
    if (!hit || hit.corner !== null) return;
    const vertices = [...shapeVertices(shape)];
    const minimum = isLinear(shape.shape) ? 2 : 3;
    if (hit.indices.length === 1) {
      if (vertices.length <= minimum) return;
      vertices.splice(hit.indices[0], 1);
    } else {
      vertices.splice(hit.indices[0] + 1, 0, this.toLocal(shape, screen));
    }
    // Point numbers shift, so per-point styling no longer applies.
    const clean = { ...shape, edgeStyles: undefined, params: { ...shape.params, radii: undefined } };
    this.apply(clean, vertices);
    this.ctx.setShapeFocus({ corners: [], points: [], edge: null });
    this.ctx.history.record(new ReplaceObjectsCommand([shape], [this.target()!]));
  }

  overlay(): OverlayModel["editor"] {
    const shape = this.target();
    if (!shape) return undefined;
    const focus = this.ctx.getShapeFocus();
    const editing = this.editing(shape);
    const full = hasVertices(shape.shape) && (editing || isLinear(shape.shape));
    const points = full
      ? shapeVertices(shape).map((p, i) => ({ ...this.toScreen(shape, p), active: focus.points.includes(i) }))
      : [];
    const edges = editing
      ? shapeEdges(shape).map((edge) => ({
          points: edge.points.map((p) => this.toScreen(shape, p)),
          active: edge.key === focus.edge,
        }))
      : [];
    const dots = this.dots(shape).map((d) => ({ ...d.position, active: focus.corners.includes(d.index) }));
    return { vertices: points, edges, dots };
  }

  /**
   * Keeps a two-point line lying along its own x axis, so its rotation and length read correctly
   * after an endpoint is dragged.
   */
  private levelLine(): void {
    const shape = this.target();
    if (!shape || !isLinear(shape.shape)) return;
    const [a, b, more] = shapeVertices(shape);
    if (more) return;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const transform = multiply(shape.transform, multiply(translation(a.x, a.y), rotation(angle)));
    const vertices = [{ x: 0, y: 0 }, { x: length, y: 0 }];
    replaceObjects(this.ctx.page, [{ ...shape, transform, vertices, bounds: boundsOfPoints(vertices) }]);
    this.ctx.invalidate("document");
  }

  private apply(shape: ShapeObject, vertices: Vec2[]): void {
    replaceObjects(this.ctx.page, [{ ...shape, vertices, bounds: boundsOfPoints(vertices) }]);
    this.ctx.invalidate("document");
  }
}
