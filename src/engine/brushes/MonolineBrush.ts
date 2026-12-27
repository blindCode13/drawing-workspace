import { buildCenterlinePath } from "../strokes/path";
import type { StrokeGeometry, StrokePoint, StrokeStyle } from "../strokes/types";
import type { Brush, BrushSettings } from "./types";

/** Constant-width line brush that renders as a centerline SVG path. */
export class MonolineBrush implements Brush {
  readonly id = "monoline";
  readonly type = "monoline";
  readonly name = "Monoline";

  createStyle(settings: BrushSettings): StrokeStyle {
    const { color, width, opacity, kind } = settings;
    return {
      color, width, opacity,
      dash: kind === "dashed" || kind === "dotted" ? kind : undefined,
      filled: kind === "fill" || undefined,
      nib:
        kind === "dynamic" || kind === "fountain" || kind === "soft-pencil" || kind === "hard-pencil" || kind === "marker"
          ? kind
          : undefined,
    };
  }

  createGeometry(points: readonly StrokePoint[]): StrokeGeometry {
    return { kind: "centerline", pathData: buildCenterlinePath(points) };
  }
}
