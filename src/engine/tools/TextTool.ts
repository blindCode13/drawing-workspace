import type { InputSample } from "../input/types";
import type { Tool, ToolContext } from "./types";

/** Click to type new text, or click existing text to edit it. The editor itself lives in the UI. */
export class TextTool implements Tool {
  readonly id = "text" as const;

  constructor(private readonly ctx: ToolContext) {}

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
    this.ctx.editText(this.ctx.viewport.screenToDocument(sample));
    return false;
  }

  onPointerMove(): void {}
  onPointerUp(): void {}
}
