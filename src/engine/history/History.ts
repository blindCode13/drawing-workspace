import type { Page } from "../document/types";
import type { Command } from "./types";

export interface HistoryStacks {
  undo: Command[];
  redo: Command[];
}

/** Command-based undo/redo stack. Independent of React and of rendering. */
export class History {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];

  constructor(
    private readonly page: Page,
    private readonly onChange: () => void,
    private readonly limit = 500,
    /** Called before any history mutation, so pending coalesced edits can be recorded first. */
    private readonly beforeChange: () => void = () => {},
  ) {}

  /** Swaps in another page's stacks and returns the current ones. */
  swap(next?: HistoryStacks): HistoryStacks {
    const current = { undo: this.undoStack, redo: this.redoStack };
    this.undoStack = next?.undo ?? [];
    this.redoStack = next?.redo ?? [];
    return current;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Executes a command and records it. Clears the redo stack. */
  commit(command: Command): void {
    this.beforeChange();
    command.execute(this.page);
    this.undoStack.push(command);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
    this.onChange();
  }

  /** Records a change that was already applied live (e.g. during a drag) without executing it again. */
  record(command: Command): void {
    this.beforeChange();
    this.undoStack.push(command);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
    this.onChange();
  }

  undo(): boolean {
    this.beforeChange();
    const command = this.undoStack.pop();
    if (!command) return false;
    command.undo(this.page);
    this.redoStack.push(command);
    this.onChange();
    return true;
  }

  redo(): boolean {
    this.beforeChange();
    const command = this.redoStack.pop();
    if (!command) return false;
    command.execute(this.page);
    this.undoStack.push(command);
    this.onChange();
    return true;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.onChange();
  }
}
