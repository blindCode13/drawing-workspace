import { DOCUMENT_SCHEMA_VERSION, type Page } from "./types";

export function serializePage(page: Page): string {
  return JSON.stringify(page);
}

/** Parses a serialized page. Basic structural checks only; migrations arrive with schema changes. */
export function deserializePage(json: string): Page {
  const data = JSON.parse(json) as Partial<Page>;
  if (data.schemaVersion !== DOCUMENT_SCHEMA_VERSION || !Array.isArray(data.layers)) {
    throw new Error("Unsupported or invalid page data.");
  }
  return data as Page;
}
