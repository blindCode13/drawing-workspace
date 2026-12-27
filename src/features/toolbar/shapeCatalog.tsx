import type { LucideIcon } from "lucide-react";
import { pathData, SHAPE_KINDS, SHAPE_SPECS, shapePaths, type ShapeKind } from "@/engine";

export type ShapeId = ShapeKind;

export interface ShapeDefinition {
  id: ShapeId;
  label: string;
  Icon: LucideIcon;
}

/** Icons are drawn from the same geometry as the shapes themselves. */
function shapeIcon(id: ShapeId): LucideIcon {
  const linear = SHAPE_SPECS[id].family === "line";
  const bounds = linear ? { x: 0, y: 0, width: 24, height: 0 } : { x: 0, y: 0, width: 24, height: 24 };
  const d = pathData(
    shapePaths({
      shape: id,
      bounds,
      params: { ...SHAPE_SPECS[id].defaults, radius: id === "speech-bubble" ? 2 : undefined },
    }),
  );
  const Icon = ({ size = 24, strokeWidth = 2, className }: { size?: number | string; strokeWidth?: number | string; className?: string }) => (
    <svg width={size} height={size} viewBox="-2 -2 28 28" fill="none" stroke="currentColor" aria-hidden
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} transform={linear ? "translate(3.5 20.5) rotate(-45)" : undefined} />
    </svg>
  );
  return Icon as unknown as LucideIcon;
}

/** Every shape a Shape tool can hold. */
export const SHAPES: readonly ShapeDefinition[] = SHAPE_KINDS.map((id) => ({
  id,
  label: SHAPE_SPECS[id].label,
  Icon: shapeIcon(id),
}));

/** A new Shape tool starts as a box. */
export const DEFAULT_SHAPE: ShapeId = "rectangle";

export const SHAPE_BY_ID = Object.fromEntries(SHAPES.map((shape) => [shape.id, shape])) as Record<
  ShapeId,
  ShapeDefinition
>;

export const isShapeId = (value: unknown): value is ShapeId =>
  typeof value === "string" && value in SHAPE_BY_ID;
