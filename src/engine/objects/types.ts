import type { Matrix } from "../geometry/matrix";
import type { Rect, Vec2 } from "../geometry/types";
import type { StrokeGeometry, StrokePoint, StrokeStyle } from "../strokes/types";

export interface BaseObject {
  /** Stable unique ID. */
  id: string;
  type: string;
  layerId: string;
  visible: boolean;
  locked: boolean;
  /** Objects sharing a group ID are selected and moved together. */
  groupId?: string;
  /** User-given name, shown in the layers panel. */
  name?: string;
  /** Areas removed by the partial eraser from shapes, text and filled strokes. */
  erasures?: Erasure[];
  /** Local-to-document transform (move, resize, rotate, flip). Identity until edited. */
  transform: Matrix;
}

/** A freehand stroke. Raw points are kept so brushes can regenerate geometry later. */
export interface StrokeObject extends BaseObject {
  type: "stroke";
  brushType: string;
  style: StrokeStyle;
  points: StrokePoint[];
  geometry: StrokeGeometry;
  /** Bounds of the stroke centerline in the object's local space (before `transform`). */
  bounds: Rect;
}

export type ShapeKind =
  | "rectangle" | "rounded-rectangle" | "circle" | "semicircle" | "ring" | "pie" | "triangle"
  | "right-triangle" | "rhombus" | "parallelogram" | "trapezoid" | "kite" | "pentagon" | "hexagon"
  | "heptagon" | "octagon" | "star" | "star-four" | "star-six" | "burst" | "cross" | "l-shape"
  | "chevron" | "block-arrow" | "double-block-arrow" | "lightning" | "speech-bubble" | "document"
  | "heart" | "cloud" | "droplet" | "shield" | "crescent" | "cube" | "pyramid" | "triangular-prism"
  | "hexagonal-prism" | "cylinder" | "cone" | "sphere" | "line" | "arrow" | "double-arrow";

export interface ShapeParams {
  /** Corner radius, document units. */
  radius?: number;
  /** Per-corner overrides of `radius`, keyed by vertex index. */
  radii?: Record<number, number>;
  /** Polygon sides or star points. */
  sides?: number;
  /** Star inner radius, 0..1. */
  inner?: number;
  /** Arc angle in degrees. */
  sweep?: number;
  /** Ring hole, 0..1. */
  hole?: number;
  /** Depth of 3D and crescent shapes, 0..1. */
  depth?: number;
}

/** A partial-eraser trail across an object, in its local space. */
export interface Erasure {
  points: Vec2[];
  width: number;
}

/** A parametric shape. `style.color` is the border, `style.fill` the inside. */
export interface ShapeObject extends BaseObject {
  type: "shape";
  shape: ShapeKind;
  style: StrokeStyle;
  bounds: Rect;
  params?: ShapeParams;
  /** Set once points have been edited; replaces the preset outline. */
  vertices?: Vec2[];
  /** Border style overrides for single edges, keyed "a-b" by vertex indices. */
  edgeStyles?: Record<string, BorderStyle>;
}

export interface BorderStyle {
  dash?: "dashed" | "dotted" | "solid";
  dashLength?: number;
  gap?: number;
}

export interface FontSettings {
  family: string;
  weight: number;
  italic: boolean;
  /** Always stored in px; the UI can show pt. */
  size: number;
  /** Multiple of the size. */
  lineHeight: number;
  /** px */
  letterSpacing: number;
  align?: "left" | "center" | "right";
  /** Fixed text box width; lines wrap inside it. Unset: the box fits the text. */
  boxWidth?: number;
}

export interface TextObject extends BaseObject {
  type: "text";
  text: string;
  font: FontSettings;
  /** `color` is the text color; `width` is always 0. */
  style: StrokeStyle;
  bounds: Rect;
}

/** A raster picture. `src` is always a data URL, so boards stay self-contained. */
export interface ImageObject extends BaseObject {
  type: "image";
  src: string;
  natural: { width: number; height: number };
  /** Visible part as fractions of the picture. */
  crop: Rect;
  style: StrokeStyle;
  bounds: Rect;
}

/** A typeset equation. `markup` is vector art drawn from `latex`. */
export interface MathObject extends BaseObject {
  type: "math";
  latex: string;
  markup: string;
  viewBox: Rect;
  style: StrokeStyle;
  bounds: Rect;
}

export type DocObject = StrokeObject | ShapeObject | TextObject | ImageObject | MathObject;
