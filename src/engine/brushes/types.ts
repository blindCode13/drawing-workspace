import type { StrokeGeometry, StrokePoint, StrokeStyle } from "../strokes/types";

/** User-adjustable settings. Brushes use the subset that applies to them. */
export interface BrushSettings {
  width: number;
  color: string;
  opacity: number;
  /** Input smoothing amount, 0..0.95. */
  streamline: number;
  kind?: PenKind;
}

export type PenKind =
  | "solid" | "dynamic" | "fountain" | "soft-pencil" | "hard-pencil" | "marker"
  | "dashed" | "dotted" | "fill";

/** A brush is a replaceable strategy that turns stroke points into renderable geometry. */
export interface Brush {
  readonly id: string;
  readonly type: string;
  readonly name: string;
  createStyle(settings: BrushSettings): StrokeStyle;
  createGeometry(points: readonly StrokePoint[], settings: BrushSettings): StrokeGeometry;
}
