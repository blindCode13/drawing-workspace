import type { GraphExpression } from "../graph/types";
import type { DocObject } from "../objects/types";
import type { ViewportState } from "../viewport/types";

export const DOCUMENT_SCHEMA_VERSION = 1;

export type LengthUnit = "px" | "mm" | "cm" | "in";

/** Infinite pages have no bounds; fixed pages behave like artboards over an editable pasteboard. */
export type PageConfig =
  | { mode: "infinite" }
  | { mode: "fixed"; width: number; height: number; unit: LengthUnit };

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  objects: DocObject[];
}

/** A page owns its own layers, configuration and viewport. Plain JSON-serializable data. */
export interface Page {
  schemaVersion: number;
  id: string;
  name: string;
  config: PageConfig;
  layers: Layer[];
  /** Equations on this page. */
  graphs?: GraphExpression[];
  viewport: ViewportState;
}
