/** A single sampled stroke point, stored in document coordinates. */
export interface StrokePoint {
  x: number;
  y: number;
  /** Normalized pressure, 0..1. */
  pressure: number;
  /** Event timestamp in milliseconds. */
  time: number;
}

/** Visual style shared by stroke representations. */
export interface StrokeStyle {
  color: string;
  width: number;
  opacity: number;
  /** Shapes only: fill color, or "transparent". */
  fill?: string;
  dash?: "dashed" | "dotted";
  /** Dash length and spacing; default to multiples of the width. */
  dashLength?: number;
  gap?: number;
  /** Strokes only: the fill pen paints the enclosed area. */
  filled?: boolean;
  nib?: "dynamic" | "fountain" | "soft-pencil" | "hard-pencil" | "marker";
}

/**
 * Renderer-facing geometry produced by a brush. This is a union so future
 * representations (filled outlines, textured strokes) can be added without
 * changing the rest of the document model.
 */
export type StrokeGeometry = { kind: "centerline"; pathData: string };
