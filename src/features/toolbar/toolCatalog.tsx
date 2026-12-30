import { Eraser, Hand, Lasso, MousePointer2, PenTool, Shapes, Sigma, Type, type LucideIcon } from "lucide-react";
import type { ToolId } from "@/engine";

export interface ToolDefinition {
  id: ToolId;
  label: string;
  shortcut: string;
  Icon: LucideIcon;
  /** Whether the bar may hold several of this tool (each with its own settings). */
  multiple: boolean;
  /** Whether clicking the active tool opens a popover with settings. */
  hasOptions: boolean;
  /** False for tools that are listed in the toolbar but not built yet. */
  implemented: boolean;
}

/** Every tool the toolbar knows, in default order. */
export const TOOL_CATALOG: readonly ToolDefinition[] = [
  { id: "select", label: "Selection", shortcut: "V", Icon: MousePointer2, multiple: false, hasOptions: false, implemented: true },
  { id: "pen", label: "Pen", shortcut: "P", Icon: PenTool, multiple: true, hasOptions: true, implemented: true },
  { id: "eraser", label: "Eraser", shortcut: "E", Icon: Eraser, multiple: false, hasOptions: true, implemented: true },
  { id: "lasso", label: "Lasso", shortcut: "L", Icon: Lasso, multiple: false, hasOptions: false, implemented: true },
  { id: "hand", label: "Hand", shortcut: "H", Icon: Hand, multiple: false, hasOptions: false, implemented: true },
  { id: "text", label: "Text", shortcut: "T", Icon: Type, multiple: false, hasOptions: false, implemented: true },
  { id: "equation", label: "Equation", shortcut: "M", Icon: Sigma, multiple: false, hasOptions: false, implemented: true },
  { id: "shape", label: "Shapes", shortcut: "S", Icon: Shapes, multiple: true, hasOptions: true, implemented: true },
];

export const TOOL_BY_ID = Object.fromEntries(TOOL_CATALOG.map((tool) => [tool.id, tool])) as Record<
  ToolId,
  ToolDefinition
>;
