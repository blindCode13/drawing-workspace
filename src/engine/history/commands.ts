import type { GraphExpression } from "../graph/types";
import type { Layer } from "../document/types";
import {
  addObject,
  applyTransforms,
  insertObjectAt,
  removeObject,
  removeObjectsById,
  replaceObjects,
  setLayerObjects,
} from "../document/operations";
import type { Page } from "../document/types";
import type { Matrix } from "../geometry/matrix";
import type { DocObject } from "../objects/types";
import type { Command } from "./types";

export class AddObjectCommand implements Command {
  readonly label = "Add object";

  constructor(private readonly object: DocObject) {}

  execute(page: Page): void {
    addObject(page, this.object);
  }

  undo(page: Page): void {
    removeObject(page, this.object.id);
  }
}

export interface TransformEntry {
  id: string;
  before: Matrix;
  after: Matrix;
}

/** Move / resize / rotate of one or more objects. */
export class TransformObjectsCommand implements Command {
  readonly label = "Transform objects";

  constructor(private readonly entries: readonly TransformEntry[]) {}

  execute(page: Page): void {
    applyTransforms(page, new Map(this.entries.map((entry) => [entry.id, entry.after])));
  }

  undo(page: Page): void {
    applyTransforms(page, new Map(this.entries.map((entry) => [entry.id, entry.before])));
  }
}

export interface RemovedEntry {
  layerId: string;
  /** Index the object had in its layer before anything in this command was removed. */
  index: number;
  object: DocObject;
}

/** Deletes objects and restores them at their original stacking positions on undo. */
export class RemoveObjectsCommand implements Command {
  readonly label = "Remove objects";
  private readonly entries: readonly RemovedEntry[];

  constructor(entries: readonly RemovedEntry[]) {
    // Ascending index order makes sequential re-insertion land every object in its original slot.
    this.entries = [...entries].sort((a, b) => a.index - b.index);
  }

  execute(page: Page): void {
    removeObjectsById(page, new Set(this.entries.map((entry) => entry.object.id)));
  }

  undo(page: Page): void {
    for (const entry of this.entries) insertObjectAt(page, entry.object, entry.index);
  }
}

/** Adds several objects at once (duplicate, paste). */
export class AddObjectsCommand implements Command {
  readonly label = "Add objects";

  constructor(private readonly objects: readonly DocObject[]) {}

  execute(page: Page): void {
    for (const object of this.objects) addObject(page, object);
  }

  undo(page: Page): void {
    removeObjectsById(page, new Set(this.objects.map((object) => object.id)));
  }
}

/** Swaps whole objects (style, text, lock, group and alignment edits). */
export class ReplaceObjectsCommand implements Command {
  readonly label = "Edit objects";

  constructor(
    private readonly before: readonly DocObject[],
    private readonly after: readonly DocObject[],
  ) {}

  execute(page: Page): void {
    replaceObjects(page, this.after);
  }

  undo(page: Page): void {
    replaceObjects(page, this.before);
  }
}

/** Restacks the objects of one or more layers. */
export class ReorderCommand implements Command {
  readonly label = "Arrange objects";

  constructor(private readonly entries: readonly { layerId: string; before: DocObject[]; after: DocObject[] }[]) {}

  execute(page: Page): void {
    for (const { layerId, after } of this.entries) setLayerObjects(page, layerId, after);
  }

  undo(page: Page): void {
    for (const { layerId, before } of this.entries) setLayerObjects(page, layerId, before);
  }
}

/** Adds, removes or reorders layers. The layer objects themselves are shared, not copied. */
export class LayersCommand implements Command {
  readonly label = "Edit layers";

  constructor(private readonly before: Layer[], private readonly after: Layer[]) {}

  execute(page: Page): void {
    page.layers = [...this.after];
  }

  undo(page: Page): void {
    page.layers = [...this.before];
  }
}

/** Adds or removes one equation, leaving later edits to the others alone. */
export class GraphListCommand implements Command {
  readonly label = "Edit equations";

  constructor(private readonly graph: GraphExpression, private readonly index: number, private readonly adding: boolean) {}

  execute(page: Page): void {
    this.set(page, this.adding);
  }

  undo(page: Page): void {
    this.set(page, !this.adding);
  }

  private set(page: Page, present: boolean): void {
    const list = (page.graphs ?? []).filter((g) => g.id !== this.graph.id);
    if (present) list.splice(this.index, 0, this.graph);
    page.graphs = list;
  }
}

/** Turns a plotted curve into ordinary objects, as one undo step. */
export class BindOutCommand implements Command {
  readonly label = "Bind out";
  private readonly add: AddObjectsCommand;

  constructor(objects: DocObject[], private readonly graphId: string) {
    this.add = new AddObjectsCommand(objects);
  }

  execute(page: Page): void {
    this.add.execute(page);
    this.plot(page, false);
  }

  undo(page: Page): void {
    this.add.undo(page);
    this.plot(page, true);
  }

  private plot(page: Page, plotted: boolean): void {
    page.graphs = page.graphs?.map((g) => (g.id === this.graphId ? { ...g, plotted } : g));
  }
}
