// Public API of the drawing engine. UI code should import from here only.
export {
  BrushRegistry,
  createDefaultBrushRegistry,
} from "./brushes/BrushRegistry";
export type { Brush, BrushSettings, PenKind } from "./brushes/types";
export {
  DEFAULT_BRUSH_SETTINGS,
  DrawingEngine,
  type Alignment,
  type Arrangement,
  type EngineState,
  type LayerInfo,
  type Measure,
  type ObjectInfo,
  type PageInfo,
  type RenderOptions,
  type ShapeEditState,
} from "./core/DrawingEngine";
export { readBoardFile } from "./document/board";
export type { BoardFile, PageSize } from "./document/board";
export { createLayer, createPage } from "./document/factory";
export { deserializePage, serializePage } from "./document/serialization";
export type { Layer, Page, PageConfig } from "./document/types";
export { loadFont } from "./fonts/loader";
export { isAxisGraph } from "./grid/grid";
export type { GridSettings, GridType } from "./grid/types";
export {
  pathData,
  SHAPE_KINDS,
  SHAPE_SPECS,
  shapePaths,
} from "./objects/shapes";
export type {
  BorderStyle,
  DocObject,
  FontSettings,
  ImageObject,
  ShapeKind,
  ShapeObject,
  ShapeParams,
  StrokeObject,
  TextObject,
} from "./objects/types";
export type { SvgResult } from "./rendering/exportSvg";
export { INK, paint } from "./rendering/paint";
export type {
  EraserSettings,
  ModifierKey,
  Modifiers,
  SelectMode,
  ToolId,
} from "./tools/types";
export type { ViewportState } from "./viewport/types";
export { GRAPH_COLORS, GRAPH_UNIT } from "./graph/types";
export type { GraphExpression, GraphLimits } from "./graph/types";
export type { Analysis } from "./graph/analyze";
export type { GraphProbe } from "./graph/probe";
export type { EquationArt, MathDraft } from "./core/DrawingEngine";
export type { MathObject } from "./objects/types";
