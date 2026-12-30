import { applyTransforms, replaceObjects } from "../document/operations";
import { clamp, distance } from "../geometry/math";
import {
  applyToPoint,
  invert,
  isIdentity,
  multiply,
  rotation,
  scaling,
  translation,
  type Matrix,
} from "../geometry/matrix";
import {
  distanceToSegment,
  pointInPolygon,
  rectToPolygon,
} from "../geometry/polygon";
import type { Rect, Vec2 } from "../geometry/types";
import {
  ReplaceObjectsCommand,
  TransformObjectsCommand,
} from "../history/commands";
import type { InputSample } from "../input/types";
import { getWorldCorners } from "../objects/geometry";
import { measureText } from "../objects/text";
import type { TextObject } from "../objects/types";
import type { OverlayModel } from "../rendering/types";
import {
  computeFrame,
  frameHandlePoints,
  frameMatrix,
  HANDLES,
  type Frame,
  type HandleDef,
} from "../selection/frame";
import { expandGroups } from "../selection/groups";
import { pickObjectsInPolygon, pickTopObject } from "../selection/hitTest";
import {
  CURSOR_CROSSHAIR,
  CURSOR_DEFAULT,
  CURSOR_MOVE,
  resizeCursorForAngle,
  rotateCursorForAngle,
} from "./cursors";
import { ShapeEditor } from "./ShapeEditor";
import type { SelectMode, Tool, ToolContext } from "./types";

/** Pointer travel (screen px) before a press becomes a drag. */
const DRAG_THRESHOLD_PX = 3;
/** How far outside a corner the rotate zone extends (screen px). */
const ROTATE_ZONE_PX = 28;
const TAP_TOLERANCE_PX = 6;
const TAP_TOLERANCE_TOUCH_PX = 12;
const ROTATE_SNAP = Math.PI / 12; // 15°
const MIN_SCALE = 0.01;

type FrameHit =
  | { kind: "resize"; handle: HandleDef }
  | { kind: "rotate"; cornerIndex: number }
  | { kind: "move" };

/** Move / resize / rotate of the current selection. */
interface TransformGesture {
  /** Set once a text box starts reflowing. */
  textBefore?: TextObject;
  kind: "move" | "resize" | "rotate";
  frame: Frame;
  initial: Map<string, Matrix>;
  startScreen: Vec2;
  startWorld: Vec2;
  moved: boolean;
  /** Delta transform applied on top of each object's initial transform. */
  matrix: Matrix;
  /** A press-and-release without dragging acts as a tap-select. */
  tapOnRelease: boolean;
  shift: boolean;
  center?: boolean;
  handle?: HandleDef;
  /** Offset between the grabbed handle and the pointer, so resizing doesn't jump. */
  grab?: Vec2;
  startAngle?: number;
}

/** Marquee, lasso, or a tap on empty space. All coordinates in screen space. */
interface PointerGesture {
  kind: "marquee" | "lasso" | "blank" | "none";
  startScreen: Vec2;
  current: Vec2;
  points: Vec2[];
  moved: boolean;
  shift: boolean;
  tolerancePx: number;
}

type Gesture = TransformGesture | PointerGesture;

function isTransform(gesture: Gesture): gesture is TransformGesture {
  return (
    gesture.kind === "move" ||
    gesture.kind === "resize" ||
    gesture.kind === "rotate"
  );
}

/** Selection (tap, box, lasso) plus box-style move, resize and rotate controls. */
export class SelectTool implements Tool {
  readonly id: "select" | "lasso";
  private selectionMode: SelectMode;
  private gesture: Gesture | null = null;
  private editorInstance: ShapeEditor | null = null;

  private get editor(): ShapeEditor {
    this.editorInstance ??= new ShapeEditor(this.ctx);
    return this.editorInstance;
  }

  /** "select" draws a selection box; "lasso" draws a freehand loop. Both click-select and edit the same way. */
  constructor(
    private readonly ctx: ToolContext,
    id: "select" | "lasso" = "select",
  ) {
    this.id = id;
    this.selectionMode = id === "lasso" ? "lasso" : "box";
  }

  setSelectionMode(mode: SelectMode): void {
    this.selectionMode = mode;
  }

  activate(): void {
    this.ctx.setCursor(this.idleCursor());
  }

  deactivate(): void {
    this.cancel();
    this.ctx.selection.clear();
  }

  isBusy(): boolean {
    return this.gesture !== null || this.editor.busy;
  }

  // ---- Pointer handling ----

  onHover(sample: InputSample): void {
    if (this.gesture) return;
    const handle = this.editor.cursor(sample);
    if (handle || this.editor.replacesFrame()) {
      this.ctx.setCursor(handle ?? this.idleCursor());
      return;
    }
    const frame = this.currentFrame();
    const hit = frame && !this.isLocked() ? this.hitFrame(frame, sample) : null;
    this.ctx.setCursor(
      hit && frame ? this.cursorForHit(hit, frame) : this.idleCursor(),
    );
  }

  onDoubleClick(point: Vec2): boolean {
    if (!this.ctx.getEditingShape()) return false;
    this.editor.toggleVertex(point);
    this.ctx.invalidate("overlay");
    return true;
  }

  onPointerDown(sample: InputSample): boolean {
    if (this.editor.begin(sample)) {
      this.ctx.notifyState();
      return true;
    }
    const started = this.startGesture(sample);
    if (started) this.ctx.notifyState();
    return started;
  }

  private startGesture(sample: InputSample): boolean {
    const screen = { x: sample.x, y: sample.y };
    const frame = this.editor.replacesFrame() ? null : this.currentFrame();

    if (frame && !this.isLocked()) {
      const hit = this.hitFrame(frame, sample);
      if (hit) {
        this.beginTransform(hit, frame, sample, hit.kind === "move");
        return true;
      }
    }

    const tolerancePx =
      sample.pointerType === "touch"
        ? TAP_TOLERANCE_TOUCH_PX
        : TAP_TOLERANCE_PX;
    const base = {
      startScreen: screen,
      current: screen,
      points: [screen],
      moved: false,
      shift: sample[this.ctx.getModifiers().ratio],
      center: sample[this.ctx.getModifiers().center],
      tolerancePx,
    };

    // Drag on empty space draws the tool's selection shape; a plain click selects the stroke under it.
    const kind =
      this.selectionMode === "tap"
        ? "none"
        : this.selectionMode === "lasso"
          ? "lasso"
          : "marquee";
    this.gesture = { ...base, kind };
    return true;
  }

  onPointerMove(samples: InputSample[]): void {
    if (this.editor.busy) {
      this.editor.move(samples[samples.length - 1]);
      return;
    }
    const gesture = this.gesture;
    if (!gesture || samples.length === 0) return;

    if (isTransform(gesture)) {
      this.updateTransform(gesture, samples[samples.length - 1]);
      return;
    }

    for (const sample of samples) {
      const point = { x: sample.x, y: sample.y };
      gesture.current = point;
      if (distance(point, gesture.startScreen) > DRAG_THRESHOLD_PX)
        gesture.moved = true;
      if (gesture.kind === "lasso") {
        const last = gesture.points[gesture.points.length - 1];
        if (distance(point, last) >= 2) gesture.points.push(point);
      }
    }
    this.ctx.invalidate("overlay");
  }

  onPointerUp(sample: InputSample): void {
    if (this.editor.busy) {
      this.editor.move(sample);
      this.editor.end();
      this.ctx.notifyState();
      return;
    }
    const gesture = this.gesture;
    if (!gesture) return;
    this.onPointerMove([sample]);
    this.gesture = null;

    if (isTransform(gesture)) {
      this.finishTransform(gesture, sample);
    } else {
      this.finishPointerGesture(gesture, sample);
    }
    this.ctx.invalidate("overlay");
    this.ctx.notifyState();
    this.onHover(sample);
  }

  cancel(): void {
    this.editor.cancel();
    const reflow =
      this.gesture && isTransform(this.gesture)
        ? this.gesture.textBefore
        : undefined;
    if (reflow) {
      replaceObjects(this.ctx.page, [reflow]);
      this.ctx.invalidate("document");
    }
    const gesture = this.gesture;
    if (!gesture) return;
    this.gesture = null;
    if (isTransform(gesture) && gesture.moved) {
      applyTransforms(this.ctx.page, gesture.initial);
      this.ctx.invalidate("document");
    }
    this.ctx.invalidate("overlay");
    this.ctx.notifyState();
  }

  // ---- Overlay ----

  getOverlay(): OverlayModel | null {
    const model: OverlayModel = {};
    const { viewport } = this.ctx;
    const toScreen = (p: Vec2) => viewport.documentToScreen(p);

    const selected = this.ctx.selection.getObjects(this.ctx.page);
    model.editor = this.editor.overlay();
    if (selected.length > 0 && !this.editor.replacesFrame()) {
      const gesture = this.gesture;
      let points: Vec2[] | null;
      if (gesture && isTransform(gesture) && gesture.moved) {
        // Show the starting frame carried along by the live transform (keeps rotation stable for groups).
        points = frameHandlePoints(gesture.frame).map((p) =>
          applyToPoint(gesture.matrix, p),
        );
      } else {
        const frame = computeFrame(selected);
        points = frame ? frameHandlePoints(frame) : null;
      }
      if (points) {
        const screenPoints = points.map(toScreen);
        model.selection = {
          outline: [
            screenPoints[0],
            screenPoints[2],
            screenPoints[4],
            screenPoints[6],
          ],
          handles: this.isLocked() ? [] : screenPoints,
          memberOutlines:
            selected.length > 1
              ? selected.map((object) => getWorldCorners(object).map(toScreen))
              : [],
        };
      }
    }

    const gesture = this.gesture;
    if (gesture && !isTransform(gesture) && gesture.moved) {
      if (gesture.kind === "marquee") model.marquee = this.marqueeRect(gesture);
      if (gesture.kind === "lasso") model.lasso = gesture.points;
    }
    return model;
  }

  // ---- Frame hit testing ----

  private selectedFrame(): Frame | null {
    return computeFrame(this.ctx.selection.getObjects(this.ctx.page));
  }

  private isLocked(): boolean {
    return this.ctx.selection
      .getObjects(this.ctx.page)
      .some((object) => object.locked);
  }

  private currentFrame(): Frame | null {
    return this.selectedFrame();
  }

  private hitFrame(
    frame: Frame,
    sample: { x: number; y: number },
  ): FrameHit | null {
    const { viewport } = this.ctx;
    const pointer = { x: sample.x, y: sample.y };
    const points = frameHandlePoints(frame).map((p) =>
      viewport.documentToScreen(p),
    );
    const minDimension = Math.min(frame.width, frame.height) * viewport.zoom;
    const cornerRadius = clamp(minDimension / 3, 4, 9);
    const edgeTolerance = clamp(minDimension / 3, 3, 6);

    // Corners (resize).
    for (let i = 0; i < HANDLES.length; i += 2) {
      if (distance(pointer, points[i]) <= cornerRadius)
        return { kind: "resize", handle: HANDLES[i] };
    }
    // Edges (resize): the whole edge is grabbable, not just its dot.
    for (let i = 1; i < HANDLES.length; i += 2) {
      const a = points[(i - 1) % 8];
      const b = points[(i + 1) % 8];
      if (distanceToSegment(pointer, a, b) <= edgeTolerance)
        return { kind: "resize", handle: HANDLES[i] };
    }
    // Inside the box (move).
    const outline = [points[0], points[2], points[4], points[6]];
    if (pointInPolygon(pointer, outline)) return { kind: "move" };
    // Just outside a corner (rotate).
    for (let i = 0; i < HANDLES.length; i += 2) {
      if (distance(pointer, points[i]) <= ROTATE_ZONE_PX)
        return { kind: "rotate", cornerIndex: i };
    }
    return null;
  }

  private cursorForHit(hit: FrameHit, frame: Frame): string {
    if (hit.kind === "move") return CURSOR_MOVE;
    if (hit.kind === "resize") {
      const angle = Math.atan2(hit.handle.sy, hit.handle.sx) + frame.rotation;
      return resizeCursorForAngle(angle);
    }
    const handle = HANDLES[hit.cornerIndex];
    return rotateCursorForAngle(
      Math.atan2(handle.sy, handle.sx) + frame.rotation,
    );
  }

  private idleCursor(): string {
    return this.id === "lasso" ? CURSOR_CROSSHAIR : CURSOR_DEFAULT;
  }

  // ---- Transform gestures ----

  private beginTransform(
    hit: FrameHit,
    frame: Frame,
    sample: InputSample,
    tapOnRelease: boolean,
  ): void {
    const screen = { x: sample.x, y: sample.y };
    const world = this.ctx.viewport.screenToDocument(screen);
    const initial = new Map<string, Matrix>(
      this.ctx.selection
        .getObjects(this.ctx.page)
        .map((object) => [object.id, object.transform]),
    );

    const gesture: TransformGesture = {
      kind: hit.kind,
      frame,
      initial,
      startScreen: screen,
      startWorld: world,
      moved: false,
      matrix: [1, 0, 0, 1, 0, 0],
      tapOnRelease,
      shift: sample[this.ctx.getModifiers().ratio],
      center: sample[this.ctx.getModifiers().center],
    };

    if (hit.kind === "resize") {
      gesture.handle = hit.handle;
      const local = this.toFrameLocal(frame, world);
      gesture.grab = {
        x: (hit.handle.sx * frame.width) / 2 - local.x,
        y: (hit.handle.sy * frame.height) / 2 - local.y,
      };
    } else if (hit.kind === "rotate") {
      gesture.startAngle = Math.atan2(world.y - frame.cy, world.x - frame.cx);
    }
    this.gesture = gesture;
  }

  private toFrameLocal(frame: Frame, world: Vec2): Vec2 {
    const inverse = invert(frameMatrix(frame));
    return inverse ? applyToPoint(inverse, world) : { x: 0, y: 0 };
  }

  private updateTransform(
    gesture: TransformGesture,
    sample: InputSample,
  ): void {
    const screen = { x: sample.x, y: sample.y };
    if (
      !gesture.moved &&
      distance(screen, gesture.startScreen) <= DRAG_THRESHOLD_PX
    )
      return;
    gesture.moved = true;
    gesture.shift = sample[this.ctx.getModifiers().ratio];
    gesture.center = sample[this.ctx.getModifiers().center];

    const world = this.ctx.viewport.screenToDocument(screen);
    if (this.reflowText(gesture, world)) return;
    gesture.matrix = this.computeDelta(gesture, world);

    const next = new Map<string, Matrix>();
    for (const [id, initial] of gesture.initial)
      next.set(id, multiply(gesture.matrix, initial));
    applyTransforms(this.ctx.page, next);
    this.ctx.invalidate("document");
  }

  private singleText(): TextObject | null {
    const [object, ...rest] = this.ctx.selection.getObjects(this.ctx.page);
    return object?.type === "text" && rest.length === 0 ? object : null;
  }

  /** Dragging a text box's side changes its width and rewraps the lines. */
  private reflowText(gesture: TransformGesture, world: Vec2): boolean {
    const side =
      gesture.handle && gesture.handle.sy === 0 ? gesture.handle.sx : 0;
    const text = side ? this.singleText() : null;
    if (!text) return false;
    gesture.textBefore ??= text;
    const before = gesture.textBefore;
    const inverse = invert(before.transform);
    if (!inverse) return true;
    const target = this.ctx.snapping() ? this.ctx.snap(world) : world;
    const x = applyToPoint(inverse, target).x;
    const width = Math.max(
      before.font.size,
      side > 0 ? x : before.bounds.width - x,
    );
    const font = { ...before.font, boxWidth: width };
    const size = measureText(before.text, font);
    const transform =
      side > 0
        ? before.transform
        : multiply(
            before.transform,
            translation(before.bounds.width - width, 0),
          );
    const next: TextObject = {
      ...before,
      font,
      transform,
      bounds: { x: 0, y: 0, width: size.width, height: size.height },
    };
    replaceObjects(this.ctx.page, [next]);
    // The frame on screen follows the new box as it is dragged.
    gesture.frame = computeFrame([next]) ?? gesture.frame;
    this.ctx.invalidate("document");
    this.ctx.invalidate("overlay");
    return true;
  }

  private computeDelta(gesture: TransformGesture, world: Vec2): Matrix {
    const { frame } = gesture;

    if (gesture.kind === "move") {
      let dx = world.x - gesture.startWorld.x;
      let dy = world.y - gesture.startWorld.y;
      if (this.ctx.snapping()) {
        // Whichever side of the selection's true extent is closest to a grid line lands on it.
        const half = (v: number) => v / 2;
        const cos = Math.abs(Math.cos(frame.rotation));
        const sin = Math.abs(Math.sin(frame.rotation));
        const hw = half(frame.width * cos + frame.height * sin);
        const hh = half(frame.width * sin + frame.height * cos);
        const offset = (value: number, axis: "x" | "y") =>
          this.ctx.snap(axis === "x" ? { x: value, y: 0 } : { x: 0, y: value })[
            axis
          ] - value;
        const nearest = (low: number, high: number, axis: "x" | "y") => {
          const a = offset(low, axis);
          const b = offset(high, axis);
          return Math.abs(a) < Math.abs(b) ? a : b;
        };
        if (this.ctx.gridSeparable()) {
          dx += nearest(frame.cx - hw + dx, frame.cx + hw + dx, "x");
          dy += nearest(frame.cy - hh + dy, frame.cy + hh + dy, "y");
        } else {
          // Put whichever corner is closest onto a grid point.
          let best = { x: 0, y: 0, d: Infinity };
          for (const [sx, sy] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ]) {
            const corner = {
              x: frame.cx + sx * hw + dx,
              y: frame.cy + sy * hh + dy,
            };
            const to = this.ctx.snap(corner);
            const d = Math.hypot(to.x - corner.x, to.y - corner.y);
            if (d < best.d)
              best = { x: to.x - corner.x, y: to.y - corner.y, d };
          }
          dx += best.x;
          dy += best.y;
        }
      }
      return translation(dx, dy);
    }

    if (gesture.kind === "rotate") {
      let delta =
        Math.atan2(world.y - frame.cy, world.x - frame.cx) -
        (gesture.startAngle ?? 0);
      if (gesture.shift) delta = Math.round(delta / ROTATE_SNAP) * ROTATE_SNAP;
      return multiply(
        translation(frame.cx, frame.cy),
        multiply(rotation(delta), translation(-frame.cx, -frame.cy)),
      );
    }

    // Resize in the frame's own axes, anchored at the opposite handle.
    const handle = gesture.handle!;
    const grab = gesture.grab ?? { x: 0, y: 0 };
    let target = world;
    if (this.ctx.snapping()) {
      // Snap the box edge or corner being dragged, not the pointer.
      const at = this.toFrameLocal(frame, world);
      const edge = applyToPoint(frameMatrix(frame), {
        x: at.x + grab.x,
        y: at.y + grab.y,
      });
      const snapped = this.ctx.snap(edge);
      target = {
        x: world.x + snapped.x - edge.x,
        y: world.y + snapped.y - edge.y,
      };
    }
    const local = this.toFrameLocal(frame, target);
    const halfWidth = Math.max(0.5, frame.width / 2);
    const halfHeight = Math.max(0.5, frame.height / 2);

    let scaleX = 1;
    let scaleY = 1;
    if (handle.sx !== 0)
      scaleX = (handle.sx * (local.x + grab.x) + halfWidth) / (halfWidth * 2);
    if (gesture.center && handle.sx !== 0)
      scaleX = (handle.sx * (local.x + grab.x)) / halfWidth;
    if (handle.sy !== 0)
      scaleY = (handle.sy * (local.y + grab.y) + halfHeight) / (halfHeight * 2);
    if (gesture.center && handle.sy !== 0)
      scaleY = (handle.sy * (local.y + grab.y)) / halfHeight;

    // Text scales in proportion from its corners and top/bottom; its sides reflow it instead.
    const text = gesture.initial.size === 1 && this.singleText();
    const picture =
      gesture.initial.size === 1 &&
      ["image", "math"].includes(this.ctx.selection.getObjects(this.ctx.page)[0]?.type ?? "");
    if (
      gesture.shift ||
      (text && handle.sy !== 0) ||
      (picture && handle.sx !== 0 && handle.sy !== 0)
    ) {
      // Keep the original aspect ratio.
      if (handle.sx !== 0 && handle.sy !== 0) {
        const uniform = Math.abs(scaleX) >= Math.abs(scaleY) ? scaleX : scaleY;
        scaleX = uniform;
        scaleY = uniform;
      } else if (handle.sx !== 0) {
        scaleY = scaleX;
      } else {
        scaleX = scaleY;
      }
    }
    scaleX = this.clampScale(scaleX);
    scaleY = this.clampScale(scaleY);

    const anchor = applyToPoint(frameMatrix(frame), {
      x: gesture.center ? 0 : -handle.sx * halfWidth,
      y: gesture.center ? 0 : -handle.sy * halfHeight,
    });
    return multiply(
      translation(anchor.x, anchor.y),
      multiply(
        rotation(frame.rotation),
        multiply(
          scaling(scaleX, scaleY),
          multiply(
            rotation(-frame.rotation),
            translation(-anchor.x, -anchor.y),
          ),
        ),
      ),
    );
  }

  /** Allows flipping through zero but never collapsing to a singular matrix. */
  private clampScale(scale: number): number {
    if (Math.abs(scale) >= MIN_SCALE) return scale;
    return scale < 0 ? -MIN_SCALE : MIN_SCALE;
  }

  private finishTransform(
    gesture: TransformGesture,
    sample: InputSample,
  ): void {
    if (!gesture.moved) {
      if (gesture.tapOnRelease) this.tapSelect(sample, gesture.shift);
      return;
    }
    if (gesture.textBefore) {
      const after = this.singleText();
      if (after)
        this.ctx.history.record(
          new ReplaceObjectsCommand([gesture.textBefore], [after]),
        );
      return;
    }
    if (isIdentity(gesture.matrix)) return;

    const entries = [...gesture.initial].map(([id, before]) => ({
      id,
      before,
      after: multiply(gesture.matrix, before),
    }));
    // The document already shows the final result; record it for undo/redo.
    this.ctx.history.record(new TransformObjectsCommand(entries));
  }

  // ---- Selection gestures ----

  private finishPointerGesture(
    gesture: PointerGesture,
    sample: InputSample,
  ): void {
    const { viewport, selection, page } = this.ctx;

    if (gesture.kind === "none") return;

    if (!gesture.moved) {
      this.tapSelect(sample, gesture.shift);
      return;
    }

    let polygon: Vec2[] = [];
    if (gesture.kind === "marquee") {
      polygon = rectToPolygon(this.marqueeRect(gesture)).map((p) =>
        viewport.screenToDocument(p),
      );
    } else if (gesture.kind === "lasso") {
      polygon = gesture.points.map((p) => viewport.screenToDocument(p));
    }

    const ids = expandGroups(
      page,
      pickObjectsInPolygon(page, polygon).map((object) => object.id),
    );
    if (gesture.shift) selection.add(ids);
    else selection.set(ids);
  }

  private tapSelect(sample: InputSample, shift: boolean): void {
    const tolerancePx =
      sample.pointerType === "touch"
        ? TAP_TOLERANCE_TOUCH_PX
        : TAP_TOLERANCE_PX;
    const world = this.ctx.viewport.screenToDocument({
      x: sample.x,
      y: sample.y,
    });
    const object = pickTopObject(
      this.ctx.page,
      world,
      tolerancePx / this.ctx.viewport.zoom,
      true,
    );
    if (object) {
      const ids = expandGroups(this.ctx.page, [object.id]);
      const { selection } = this.ctx;
      if (!shift) selection.set(ids);
      else if (selection.has(object.id))
        selection.set(selection.ids().filter((id) => !ids.includes(id)));
      else selection.add(ids);
    } else if (!shift) {
      this.ctx.selection.clear();
    }
  }

  private marqueeRect(gesture: PointerGesture): Rect {
    const a = gesture.startScreen;
    const b = gesture.current;
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(a.x - b.x),
      height: Math.abs(a.y - b.y),
    };
  }
}
