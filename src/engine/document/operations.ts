import type { Matrix } from "../geometry/matrix";
import type { DocObject } from "../objects/types";
import type { Layer, Page } from "./types";

export function findLayer(page: Page, layerId: string): Layer | undefined {
  return page.layers.find((layer) => layer.id === layerId);
}

export function addObject(page: Page, object: DocObject): void {
  const layer = findLayer(page, object.layerId);
  if (!layer) throw new Error(`Layer not found: ${object.layerId}`);
  layer.objects.push(object);
}

export function removeObject(page: Page, objectId: string): DocObject | undefined {
  for (const layer of page.layers) {
    const index = layer.objects.findIndex((object) => object.id === objectId);
    if (index !== -1) return layer.objects.splice(index, 1)[0];
  }
  return undefined;
}

export function countObjects(page: Page): number {
  return page.layers.reduce((total, layer) => total + layer.objects.length, 0);
}

/** Inserts an object at a specific index in its layer (used to restore deleted objects in order). */
export function insertObjectAt(page: Page, object: DocObject, index: number): void {
  const layer = findLayer(page, object.layerId);
  if (!layer) throw new Error(`Layer not found: ${object.layerId}`);
  layer.objects.splice(Math.max(0, Math.min(index, layer.objects.length)), 0, object);
}

export function removeObjectsById(page: Page, ids: ReadonlySet<string>): void {
  for (const layer of page.layers) {
    if (layer.objects.some((object) => ids.has(object.id))) {
      layer.objects = layer.objects.filter((object) => !ids.has(object.id));
    }
  }
}

/**
 * Replaces objects with copies carrying new transforms, in a single pass.
 * New object identities let the renderer detect what changed.
 */
export function applyTransforms(page: Page, transforms: ReadonlyMap<string, Matrix>): void {
  for (const layer of page.layers) {
    for (let i = 0; i < layer.objects.length; i++) {
      const matrix = transforms.get(layer.objects[i].id);
      if (matrix) layer.objects[i] = { ...layer.objects[i], transform: matrix };
    }
  }
}

/** Replaces objects (matched by ID) in a single pass. */
export function replaceObjects(page: Page, objects: readonly DocObject[]): void {
  const byId = new Map(objects.map((object) => [object.id, object]));
  for (const layer of page.layers) {
    for (let i = 0; i < layer.objects.length; i++) {
      const next = byId.get(layer.objects[i].id);
      if (next) layer.objects[i] = next;
    }
  }
}

export function setLayerObjects(page: Page, layerId: string, objects: readonly DocObject[]): void {
  const layer = findLayer(page, layerId);
  if (layer) layer.objects = [...objects];
}

/** Objects that can be picked or edited: visible and unlocked, on a visible and unlocked layer. */
export function isInteractive(layer: Layer, object: DocObject): boolean {
  return layer.visible && !layer.locked && object.visible && !object.locked;
}
