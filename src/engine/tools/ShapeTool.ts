import { IDENTITY, multiply, rotation, translation, type Matrix } from "../geometry/matrix";
import type { Vec2 } from "../geometry/types";
import { AddObjectCommand } from "../history/commands";
import type { InputSample } from "../input/types";
import { isLinear } from "../objects/shapes";
import type { ShapeObject } from "../objects/types";
import { createId } from "../utils/id";
import { CURSOR_CROSSHAIR } from "./cursors";
import type { Tool, ToolContext } from "./types";

/** Size of a shape placed with a single click (document units). */
const CLICK_SIZE = 120;

/** Drag to draw a shape; click to drop one at a default size. Shift keeps it square or at 45°. */
export class ShapeTool implements Tool {
  readonly id = "shape" as const;
  private drag: { start: Vec2; end: Vec2; shift: boolean; layerId: string } | null = null;

  constructor(private readonly ctx: ToolContext) {}

  activate(): void {
    this.ctx.setCursor(CURSOR_CROSSHAIR);
  }

  deactivate(): void {
    this.cancel();
  }

  isBusy(): boolean {
    return this.drag !== null;
  }

  onHover(): void {}

  onPointerDown(sample: InputSample): boolean {
    const layer = this.ctx.getDrawableLayer();
    if (!layer) return false;
    const start = this.ctx.snap(this.ctx.viewport.screenToDocument(sample));
    this.drag = { start, end: start, shift: sample.shiftKey, layerId: layer.id };
    return true;
  }

  onPointerMove(samples: InputSample[]): void {
    const sample = samples[samples.length - 1];
    if (!this.drag || !sample) return;
    this.drag.end = this.ctx.snap(this.ctx.viewport.screenToDocument(sample));
    this.drag.shift = sample.shiftKey;
    this.ctx.invalidate("preview");
  }

  onPointerUp(sample: InputSample): void {
    this.onPointerMove([sample]);
    const drag = this.drag;
    if (!drag) return;
    const { start, end } = drag;
    const clicked = Math.hypot(end.x - start.x, end.y - start.y) * this.ctx.viewport.zoom < 4;
    if (clicked) drag.end = { x: start.x + CLICK_SIZE, y: start.y + CLICK_SIZE };
    const object = this.build(createId("shape"));
    this.drag = null;
    this.ctx.invalidate("preview");
    this.ctx.history.commit(new AddObjectCommand(object));
    this.ctx.selectCreated(object.id);
  }

  cancel(): void {
    if (!this.drag) return;
    this.drag = null;
    this.ctx.invalidate("preview");
  }

  getPreview(): ShapeObject | null {
    return this.drag ? this.build("preview") : null;
  }

  private build(id: string): ShapeObject {
    const { start, end, shift, layerId } = this.drag!;
    const { shape, color, fill, width, dash, dashLength, gap } = this.ctx.getShapeSettings();
    let dx = end.x - start.x;
    let dy = end.y - start.y;
    let transform: Matrix = IDENTITY;
    let bounds;

    if (isLinear(shape)) {
      let angle = Math.atan2(dy, dx);
      if (shift) angle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
      bounds = { x: 0, y: 0, width: Math.max(1, Math.hypot(dx, dy)), height: 0 };
      transform = multiply(translation(start.x, start.y), rotation(angle));
    } else {
      if (shift) {
        const size = Math.max(Math.abs(dx), Math.abs(dy));
        dx = size * (Math.sign(dx) || 1);
        dy = size * (Math.sign(dy) || 1);
      }
      bounds = { x: 0, y: 0, width: Math.max(1, Math.abs(dx)), height: Math.max(1, Math.abs(dy)) };
      transform = translation(Math.min(start.x, start.x + dx), Math.min(start.y, start.y + dy));
    }

    return {
      id, type: "shape", shape, layerId, visible: true, locked: false,
      transform, bounds, style: { color, fill, width, opacity: 1, dash, dashLength, gap },
    };
  }
}
