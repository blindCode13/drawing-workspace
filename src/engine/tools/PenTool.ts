import type { Brush, BrushSettings } from "../brushes/types";
import { boundsOfPoints } from "../geometry/math";
import { IDENTITY } from "../geometry/matrix";
import { AddObjectCommand } from "../history/commands";
import type { InputSample } from "../input/types";
import type { StrokeObject } from "../objects/types";
import { StrokeBuilder } from "../strokes/StrokeBuilder";
import type { StrokePoint } from "../strokes/types";
import { createId } from "../utils/id";
import { CURSOR_CROSSHAIR } from "./cursors";
import type { Tool, ToolContext } from "./types";

/** Points closer than this many screen pixels are dropped while drawing. */
const MIN_POINT_SCREEN_DISTANCE = 0.75;

interface ActiveStroke {
  builder: StrokeBuilder;
  brush: Brush;
  settings: BrushSettings;
  layerId: string;
  /** While Shift is held: how many points were drawn before the straight line began. */
  anchor: number | null;
  end: StrokePoint | null;
}

/** Freehand drawing with the active brush. */
export class PenTool implements Tool {
  readonly id = "pen" as const;
  private active: ActiveStroke | null = null;

  constructor(private readonly ctx: ToolContext) {}

  activate(): void {
    this.ctx.setCursor(CURSOR_CROSSHAIR);
  }

  deactivate(): void {
    this.cancel();
  }

  isBusy(): boolean {
    return this.active !== null;
  }

  onHover(): void {}

  onPointerDown(sample: InputSample): boolean {
    const layer = this.ctx.getDrawableLayer();
    const selected = this.ctx.getBrush();
    if (!layer || !selected) return false;

    const settings = { ...selected.settings };
    const builder = new StrokeBuilder({
      minDistance: MIN_POINT_SCREEN_DISTANCE / this.ctx.viewport.zoom,
      streamline: settings.streamline,
    });
    builder.begin(this.toStrokePoint(sample));
    this.active = { builder, brush: selected.brush, settings, layerId: layer.id, anchor: sample.shiftKey ? 1 : null, end: null };
    this.ctx.invalidate("preview");
    return true;
  }

  onPointerMove(samples: InputSample[]): void {
    const stroke = this.active;
    if (!stroke) return;
    let changed = false;
    for (const sample of samples) {
      if (sample.shiftKey) {
        stroke.anchor ??= stroke.builder.getPoints().length;
        stroke.end = this.straightEnd(stroke, this.toStrokePoint(sample));
        changed = true;
        continue;
      }
      // Releasing Shift keeps the straight segment and carries on freehand.
      if (stroke.end) this.bakeLine(stroke);
      if (stroke.builder.add(this.toStrokePoint(sample))) changed = true;
    }
    if (changed) this.ctx.invalidate("preview");
  }

  onPointerUp(sample: InputSample): void {
    const stroke = this.active;
    if (!stroke) return;
    this.onPointerMove([sample]);
    const points = stroke.end ? this.currentPoints(stroke) : stroke.builder.end();
    this.active = null;

    const object = this.createObject(createId("stroke"), stroke, points);

    this.ctx.invalidate("preview");
    this.ctx.history.commit(new AddObjectCommand(object));
  }

  cancel(): void {
    if (!this.active) return;
    this.active = null;
    this.ctx.invalidate("preview");
  }

  getPreview(): StrokeObject | null {
    const stroke = this.active;
    if (!stroke) return null;
    return this.createObject("preview", stroke, this.currentPoints(stroke));
  }

  private currentPoints(stroke: ActiveStroke): StrokePoint[] {
    const points = stroke.builder.getPoints();
    return stroke.end ? [...points.slice(0, stroke.anchor ?? 1), stroke.end] : [...points];
  }

  /** The straight line's end: snapped to the grid, or to 45° steps when nearly there. */
  private straightEnd(stroke: ActiveStroke, point: StrokePoint): StrokePoint {
    if (this.ctx.snapping()) return { ...point, ...this.ctx.snap(point) };
    const start = stroke.builder.getPoints()[(stroke.anchor ?? 1) - 1];
    const length = Math.hypot(point.x - start.x, point.y - start.y);
    const angle = Math.atan2(point.y - start.y, point.x - start.x);
    const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
    if (Math.abs(angle - snapped) > Math.PI / 45) return point;
    return { ...point, x: start.x + Math.cos(snapped) * length, y: start.y + Math.sin(snapped) * length };
  }

  private bakeLine(stroke: ActiveStroke): void {
    const points = this.currentPoints(stroke);
    stroke.builder.reset(points);
    stroke.end = null;
    stroke.anchor = null;
  }

  private createObject(id: string, stroke: ActiveStroke, source: readonly StrokePoint[]): StrokeObject {
    const points = [...source];
    return {
      id,
      type: "stroke",
      layerId: stroke.layerId,
      visible: true,
      locked: false,
      transform: IDENTITY,
      brushType: stroke.brush.type,
      style: stroke.brush.createStyle(stroke.settings),
      points,
      geometry: stroke.brush.createGeometry(points, stroke.settings),
      bounds: boundsOfPoints(points),
    };
  }

  private toStrokePoint(sample: InputSample): StrokePoint {
    const { x, y } = this.ctx.viewport.screenToDocument(sample);
    return { x, y, pressure: sample.pressure, time: sample.timeStamp };
  }
}
