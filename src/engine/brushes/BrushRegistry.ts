import { MonolineBrush } from "./MonolineBrush";
import type { Brush } from "./types";

/** Lookup table for available brushes; new brushes register without touching the engine core. */
export class BrushRegistry {
  private readonly brushes = new Map<string, Brush>();

  register(brush: Brush): void {
    this.brushes.set(brush.id, brush);
  }

  get(id: string): Brush | undefined {
    return this.brushes.get(id);
  }

  list(): Brush[] {
    return [...this.brushes.values()];
  }
}

export function createDefaultBrushRegistry(): BrushRegistry {
  const registry = new BrushRegistry();
  registry.register(new MonolineBrush());
  return registry;
}
