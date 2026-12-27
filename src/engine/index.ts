// Public API of the drawing engine. UI code should import from here only.
export {
  DrawingEngine,
  DEFAULT_BRUSH_SETTINGS,
  type Alignment,
  type Arrangement,
  type EngineState,
  type ShapeEditState,
  type Measure,
  type PageInfo,
  type LayerInfo,
  type ObjectInfo,
  type RenderOptions,
} from "./core/DrawingEngine";
export { loadFont } from "./fonts/loader";
export { INK, paint } from "./rendering/paint";
export type { ModifierKey, Modifiers } from "./tools/types";
export { pathData, SHAPE_KINDS, SHAPE_SPECS, shapePaths } from "./objects/shapes";
export type { PenKind } from "./brushes/types";
export type { EraserSettings } from "./tools/types";
export type { BorderStyle, ShapeParams } from "./objects/types";
export { createPage, createLayer } from "./document/factory";
export { serializePage, deserializePage } from "./document/serialization";
export type { Page, Layer, PageConfig } from "./document/types";
export type { DocObject, StrokeObject, ShapeObject, TextObject, FontSettings, ShapeKind } from "./objects/types";
export type { Brush, BrushSettings } from "./brushes/types";
export { BrushRegistry, createDefaultBrushRegistry } from "./brushes/BrushRegistry";
export type { ViewportState } from "./viewport/types";
export type { ToolId } from "./tools/types";
export type { BoardFile, PageSize } from "./document/board";
export { readBoardFile } from "./document/board";
export type { SvgResult } from "./rendering/exportSvg";
export type { GridSettings, GridType } from "./grid/types";
export { isAxisGraph } from "./grid/grid";
export type { ImageObject } from "./objects/types";
