import type { InputSample } from "../input/types";
import type { Tool, ToolContext } from "./types";

/**
 * Click to type something new, or click an existing one to edit it. Text and equations behave the
 * same way; only what opens differs. The editor itself lives in the UI.
 */
export class TextTool implements Tool {
  constructor(private readonly ctx: ToolContext, readonly id: "text" | "equation" = "text") {}

  activate(): void {
    this.ctx.setCursor("text");
  }

  deactivate(): void {}

  isBusy(): boolean {
    return false;
  }

  cancel(): void {}
  onHover(): void {}

  onPointerDown(sample: InputSample): boolean {
    const point = this.ctx.viewport.screenToDocument(sample);
    if (this.id === "equation") this.ctx.editEquation(point);
    else this.ctx.editText(point);
    return false;
  }

  onPointerMove(): void {}
  onPointerUp(): void {}
}
