import type { Vec2 } from "../geometry/types";
import type { InputSample } from "../input/types";
import type { Tool, ToolContext } from "./types";

/** Drag with the primary button to pan the canvas. */
export class HandTool implements Tool {
  readonly id = "hand" as const;
  private last: Vec2 | null = null;

  constructor(private readonly ctx: ToolContext) {}

  activate(): void {
    this.ctx.setCursor("grab");
  }

  deactivate(): void {
    this.last = null;
  }

  isBusy(): boolean {
    return this.last !== null;
  }

  onHover(): void {}

  onPointerDown(sample: InputSample): boolean {
    this.last = { x: sample.x, y: sample.y };
    this.ctx.setCursor("grabbing");
    return true;
  }

  onPointerMove(samples: InputSample[]): void {
    const previous = this.last;
    if (!previous) return;
    const latest = samples[samples.length - 1];
    this.ctx.panBy(latest.x - previous.x, latest.y - previous.y);
    this.last = { x: latest.x, y: latest.y };
  }

  onPointerUp(sample: InputSample): void {
    this.onPointerMove([sample]);
    this.cancel();
  }

  cancel(): void {
    if (!this.last) return;
    this.last = null;
    this.ctx.setCursor("grab");
  }
}
