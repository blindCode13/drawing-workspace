import { removeObjectsById, replaceObjects, setLayerObjects } from "../document/operations";
import { applyToPoint, determinant, invert } from "../geometry/matrix";
import type { Vec2 } from "../geometry/types";
import { ReorderCommand } from "../history/commands";
import type { InputSample } from "../input/types";
import type { DocObject } from "../objects/types";
import { pickObjectsAlongSegment } from "../selection/hitTest";
import { splitStroke } from "../strokes/split";
import { eraserCursor } from "./cursors";
import type { Tool, ToolContext } from "./types";

/** Reach of the object eraser in screen pixels, independent of zoom. */
const OBJECT_RADIUS_PX = 8;

interface EraseSession {
  last: Vec2;
  /** Every layer's objects when the gesture began, for undo. */
  before: Map<string, DocObject[]>;
}

/** Removes whole objects, or (partial mode) only what the eraser passes over. */
export class EraserTool implements Tool {
  readonly id = "eraser" as const;
  private session: EraseSession | null = null;

  constructor(private readonly ctx: ToolContext) {}

  activate(): void {
    const { mode, width } = this.ctx.getEraser();
    this.ctx.setCursor(eraserCursor(mode === "partial" ? width : OBJECT_RADIUS_PX * 2));
  }

  deactivate(): void {
    this.cancel();
  }

  isBusy(): boolean {
    return this.session !== null;
  }

  onHover(): void {}

  onPointerDown(sample: InputSample): boolean {
    const point = this.ctx.viewport.screenToDocument(sample);
    this.session = {
      last: point,
      before: new Map(this.ctx.page.layers.map((layer) => [layer.id, [...layer.objects]])),
    };
    this.erase(point, point);
    return true;
  }

  onPointerMove(samples: InputSample[]): void {
    const session = this.session;
    if (!session) return;
    for (const sample of samples) {
      const point = this.ctx.viewport.screenToDocument(sample);
      this.erase(session.last, point);
      session.last = point;
    }
  }

  onPointerUp(sample: InputSample): void {
    this.onPointerMove([sample]);
    const session = this.session;
    if (!session) return;
    this.session = null;
    const entries = this.ctx.page.layers.flatMap((layer) => {
      const before = session.before.get(layer.id) ?? [];
      const changed = before.length !== layer.objects.length || before.some((o, i) => o !== layer.objects[i]);
      return changed ? [{ layerId: layer.id, before, after: [...layer.objects] }] : [];
    });
    // The page already shows the result; just record it.
    if (entries.length > 0) this.ctx.history.record(new ReorderCommand(entries));
  }

  cancel(): void {
    const session = this.session;
    if (!session) return;
    this.session = null;
    for (const [layerId, objects] of session.before) setLayerObjects(this.ctx.page, layerId, objects);
    this.ctx.invalidate("document");
  }

  private erase(from: Vec2, to: Vec2): void {
    if (!this.session) return;
    const { page, viewport } = this.ctx;
    const { mode, width } = this.ctx.getEraser();
    const radius = (mode === "partial" ? width / 2 : OBJECT_RADIUS_PX) / viewport.zoom;
    const hits = pickObjectsAlongSegment(page, from, to, radius);
    if (hits.length === 0) return;

    if (mode === "object") {
      removeObjectsById(page, new Set(hits.map((object) => object.id)));
    } else {
      for (const object of hits) {
        const inverse = invert(object.transform);
        if (!inverse) continue;
        const a = applyToPoint(inverse, from);
        const b = applyToPoint(inverse, to);
        const local = radius / (Math.sqrt(Math.abs(determinant(object.transform))) || 1);
        if (object.type === "stroke" && !object.style.filled) {
          // Line strokes are really cut into separate strokes.
          const pieces = splitStroke(object, a, b, local + object.style.width / 2);
          if (!pieces) continue;
          const layer = page.layers.find((l) => l.id === object.layerId)!;
          layer.objects = layer.objects.flatMap((o) => (o.id === object.id ? pieces : [o]));
        } else {
          // Everything else is masked: extend the current trail, or start one.
          const trails = [...(object.erasures ?? [])];
          const last = trails[trails.length - 1];
          const end = last?.points[last.points.length - 1];
          const joined = end && last.width === local * 2 && Math.hypot(end.x - a.x, end.y - a.y) < 1e-6;
          if (joined) trails[trails.length - 1] = { ...last, points: [...last.points, b] };
          else trails.push({ points: [a, b], width: local * 2 });
          replaceObjects(page, [{ ...object, erasures: trails }]);
        }
      }
    }
    this.ctx.invalidate("document");
  }
}
