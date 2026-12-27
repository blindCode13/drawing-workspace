import type { Tool, ToolContext, ToolId } from "./types";

/** Stands in for tools that exist in the toolbar but are not implemented yet (text, shapes). */
export class PlaceholderTool implements Tool {
  constructor(
    readonly id: ToolId,
    private readonly ctx: ToolContext,
    private readonly cursor: string,
  ) {}

  activate(): void {
    this.ctx.setCursor(this.cursor);
  }

  deactivate(): void {}

  isBusy(): boolean {
    return false;
  }

  cancel(): void {}

  onHover(): void {}

  onPointerDown(): boolean {
    return false;
  }

  onPointerMove(): void {}

  onPointerUp(): void {}
}
