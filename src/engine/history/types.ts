import type { Page } from "../document/types";

/** A reversible document change. */
export interface Command {
  readonly label: string;
  execute(page: Page): void;
  undo(page: Page): void;
}
