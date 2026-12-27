import type { Page } from "../document/types";

/** Adds every group mate of the given objects, so groups are always selected whole. */
export function expandGroups(page: Page, ids: Iterable<string>): string[] {
  const picked = new Set(ids);
  const objects = page.layers.flatMap((layer) => layer.objects);
  const groups = new Set(objects.filter((o) => picked.has(o.id) && o.groupId).map((o) => o.groupId));
  for (const object of objects) if (object.groupId && groups.has(object.groupId)) picked.add(object.id);
  return [...picked];
}
