import type { Page } from "../document/types";
import type { DocObject } from "../objects/types";

/** The set of selected object IDs. Not part of undo history. */
export class SelectionState {
  private selected = new Set<string>();

  constructor(private readonly onChange: () => void) {}

  get size(): number {
    return this.selected.size;
  }

  has(id: string): boolean {
    return this.selected.has(id);
  }

  ids(): string[] {
    return [...this.selected];
  }

  set(ids: Iterable<string>): void {
    const next = new Set(ids);
    if (next.size === this.selected.size && [...next].every((id) => this.selected.has(id))) return;
    this.selected = next;
    this.onChange();
  }

  add(ids: Iterable<string>): void {
    this.set([...this.selected, ...ids]);
  }

  toggle(id: string): void {
    const next = new Set(this.selected);
    if (!next.delete(id)) next.add(id);
    this.set(next);
  }

  clear(): void {
    this.set([]);
  }

  /** Drops IDs whose objects no longer exist or are no longer editable (after undo, delete, etc.). */
  prune(page: Page): void {
    const alive = new Set<string>();
    for (const layer of page.layers) {
      // Locked objects stay selectable so they can be unlocked.
      for (const object of layer.objects) if (layer.visible && object.visible) alive.add(object.id);
    }
    this.set([...this.selected].filter((id) => alive.has(id)));
  }

  /** Selected objects in document (stacking) order. */
  getObjects(page: Page): DocObject[] {
    const result: DocObject[] = [];
    for (const layer of page.layers) {
      for (const object of layer.objects) if (this.selected.has(object.id)) result.push(object);
    }
    return result;
  }
}
