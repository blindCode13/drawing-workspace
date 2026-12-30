import type { Brush, BrushSettings } from "../brushes/types";
import type { Layer, Page } from "../document/types";
import type { History } from "../history/History";
import type { InputSample } from "../input/types";
import type { OverlayModel } from "../rendering/types";
import type { SelectionState } from "../selection/SelectionState";
import type { Vec2 } from "../geometry/types";
import type { DocObject, ShapeKind, ShapeObject } from "../objects/types";
import type { Viewport } from "../viewport/Viewport";

export type ToolId = "select" | "lasso" | "hand" | "pen" | "eraser" | "text" | "equation" | "shape";

/** How the selection tool gathers objects. */
export type SelectMode = "tap" | "box" | "lasso";

export interface ShapeSettings {
  shape: ShapeKind;
  color: string;
  fill: string;
  width: number;
  dash?: "dashed" | "dotted";
  dashLength?: number;
  gap?: number;
}

export type InvalidateFlag = "document" | "preview" | "overlay";

/** Services the engine exposes to tools. Tools never touch the DOM or React. */
export interface ToolContext {
  readonly page: Page;
  readonly viewport: Viewport;
  readonly history: History;
  readonly selection: SelectionState;
  getBrush(): { brush: Brush; settings: BrushSettings } | null;
  getDrawableLayer(): Layer | undefined;
  invalidate(flag: InvalidateFlag): void;
  /** Tell observers (the UI) that engine state changed, e.g. a gesture started or ended. */
  notifyState(): void;
  setCursor(cursor: string): void;
  /** Moves the viewport by a screen-space delta. */
  panBy(dx: number, dy: number): void;
  getShapeSettings(): ShapeSettings;
  /** Rounds a document point to the grid when snapping is on. */
  snap(point: Vec2): Vec2;
  /** Opens the text editor at a document point (on existing text if there is some). */
  editText(point: Vec2): void;
  /** The same for equations. */
  editEquation(point: Vec2): void;
  /** Switches to the selection tool with this object selected. */
  selectCreated(id: string): void;
  getEraser(): EraserSettings;
  /** ID of the shape in point-editing mode, if any. */
  getEditingShape(): string | null;
  /** Rounds to the grid when snapping is on; returns the input otherwise. */
  snapping(): boolean;
  /** False for slanted or polar grids, where x and y can't be snapped separately. */
  gridSeparable(): boolean;
  /** The single unlocked shape selected, if exactly one is. */
  getSelectedShape(): ShapeObject | null;
  getShapeFocus(): ShapeFocus;
  setShapeFocus(focus: ShapeFocus): void;
  /** Which held keys mean "keep ratio", "from center" and "add to selection". */
  getModifiers(): Modifiers;
}

export type ModifierKey = "shiftKey" | "altKey" | "ctrlKey";
export interface Modifiers {
  ratio: ModifierKey;
  center: ModifierKey;
  multi: ModifierKey;
}

/** The corner or edge picked on the shape being edited. */
export interface ShapeFocus {
  corners: number[];
  points: number[];
  edge: string | null;
}

export interface EraserSettings {
  mode: "object" | "partial";
  /** Diameter of the partial eraser, screen px. */
  width: number;
}

export interface Tool {
  readonly id: ToolId;
  activate(): void;
  deactivate(): void;
  /** True while a pointer gesture is in progress. */
  isBusy(): boolean;
  /** Aborts the current gesture and restores the document. */
  cancel(): void;
  /** Pointer moved with no button pressed. */
  onHover(sample: InputSample): void;
  /** Return false to ignore this pointer. */
  onPointerDown(sample: InputSample): boolean;
  onPointerMove(samples: InputSample[]): void;
  onPointerUp(sample: InputSample): void;
  /** An uncommitted object to show while the pointer is down. */
  getPreview?(): DocObject | null;
  getOverlay?(): OverlayModel | null;
}
