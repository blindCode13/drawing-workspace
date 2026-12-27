import { createId } from "../utils/id";
import { DEFAULT_VIEWPORT } from "../viewport/types";
import { DOCUMENT_SCHEMA_VERSION, type Layer, type Page } from "./types";

export function createLayer(name = "Layer 1"): Layer {
  return { id: createId("layer"), name, visible: true, locked: false, opacity: 1, objects: [] };
}

/** Creates an empty infinite page with one layer. */
export function createPage(name = "Untitled page"): Page {
  return {
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    id: createId("page"),
    name,
    config: { mode: "infinite" },
    layers: [createLayer()],
    viewport: { ...DEFAULT_VIEWPORT },
  };
}
