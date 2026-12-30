import { DEFAULT_GRID, type GridSettings } from "../grid/types";
import { GRAPH_COLORS, type GraphExpression } from "../graph/types";
import type { DocObject } from "../objects/types";
import { createId } from "../utils/id";
import { createLayer } from "./factory";
import type { Layer } from "./types";

export interface PageSize {
  /** Document units (CSS px). */
  width: number;
  height: number;
  label: string;
}

export interface BoardPage {
  id: string;
  name: string;
  size: PageSize | null;
  background: string | null;
  viewport: { zoom: number; panX: number; panY: number };
  /** Bottom layer first. */
  layers: Layer[];
  graphs?: GraphExpression[];
}

export const BOARD_FILE_TYPE = "drawing-workspace-board";

/** Everything about one board: what is cached in the browser and what JSON export/import use. */
export interface BoardFile {
  type: typeof BOARD_FILE_TYPE;
  version: 2;
  name?: string;
  savedAt: string;
  settings: { showGrid: boolean; snapToGrid: boolean; grid?: GridSettings };
  activePageId: string;
  pages: BoardPage[];
}

export function createBoardPage(name: string): BoardPage {
  return {
    id: createId("page"),
    name,
    size: null,
    background: null,
    viewport: { zoom: 1, panX: 0, panY: 0 },
    layers: [createLayer()],
  };
}

/** Copies layers with fresh IDs, so two pages or layers never share an object. */
export function cloneLayers(layers: readonly Layer[]): Layer[] {
  const groups = new Map<string, string>();
  return layers.map((layer) => {
    const id = createId("layer");
    return {
      ...layer,
      id,
      objects: layer.objects.map((object) => {
        if (object.groupId && !groups.has(object.groupId)) groups.set(object.groupId, createId("group"));
        return {
          ...object,
          id: createId(object.type),
          layerId: id,
          groupId: object.groupId && groups.get(object.groupId),
        };
      }),
    };
  });
}

type Unknown = Record<string, unknown>;
const isRecord = (value: unknown): value is Unknown => !!value && typeof value === "object" && !Array.isArray(value);
const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

function isObject(value: unknown): value is DocObject {
  if (!isRecord(value) || typeof value.id !== "string" || !isRecord(value.style)) return false;
  const transform = value.transform;
  const bounds = value.bounds;
  if (!Array.isArray(transform) || transform.length !== 6 || !transform.every(Number.isFinite)) return false;
  if (!isRecord(bounds) || !["x", "y", "width", "height"].every((k) => Number.isFinite(bounds[k]))) return false;
  if (value.type === "stroke") return Array.isArray(value.points) && isRecord(value.geometry);
  if (value.type === "shape") return typeof value.shape === "string";
  if (value.type === "image") {
    // Only embedded pictures: an imported file must not make the app fetch anything.
    return typeof value.src === "string" && value.src.startsWith("data:image/") && isRecord(value.crop) && isRecord(value.natural);
  }
  if (value.type === "math") {
    // The markup is cleaned again wherever it is drawn.
    return typeof value.latex === "string" && typeof value.markup === "string" && isRecord(value.viewBox);
  }
  return value.type === "text" && typeof value.text === "string" && isRecord(value.font);
}

function readGrid(value: unknown): GridSettings {
  const grid = { ...DEFAULT_GRID, ...(isRecord(value) ? value : {}) } as GridSettings;
  return { ...grid, size: Math.min(500, Math.max(2, num(grid.size, 20))), majorEvery: Math.max(2, num(grid.majorEvery, 5)) };
}

function readGraphs(value: unknown): GraphExpression[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).slice(0, 200).map((g) => {
    const limits = isRecord(g.limits) ? g.limits : {};
    const limit = (k: string) => (Number.isFinite(limits[k]) ? (limits[k] as number) : undefined);
    return {
      id: typeof g.id === "string" ? g.id : createId("eq"),
      latex: String(g.latex ?? "").slice(0, 2000),
      color: typeof g.color === "string" && /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : GRAPH_COLORS[0],
      plotted: g.plotted === true,
      origin: typeof g.origin === "string" ? g.origin : undefined,
      bend: isRecord(g.bend) && typeof g.bend.base === "string" && Array.isArray(g.bend.c)
        ? { base: g.bend.base, c: g.bend.c.map((n: unknown) => num(n, 0)) } : undefined,
      move: isRecord(g.move) ? { x: num(g.move.x, 0), y: num(g.move.y, 0), deg: num(g.move.deg, 0) } : undefined,
      limits: { xMin: limit("xMin"), xMax: limit("xMax"), yMin: limit("yMin"), yMax: limit("yMax") },
      pins: (Array.isArray(g.pins) ? g.pins : [])
        .filter((p): p is { x: number; y: number } => isRecord(p) && Number.isFinite(p.x) && Number.isFinite(p.y))
        .slice(0, 500),
    };
  });
}

function readPage(value: unknown, index: number): BoardPage {
  if (!isRecord(value) || !Array.isArray(value.layers)) throw new Error(`Page ${index + 1} is damaged.`);
  const layers = value.layers.filter(isRecord).map((layer, i): Layer => {
    const id = typeof layer.id === "string" ? layer.id : createId("layer");
    return {
      id,
      name: typeof layer.name === "string" ? layer.name : `Layer ${i + 1}`,
      visible: layer.visible !== false,
      locked: layer.locked === true,
      opacity: num(layer.opacity, 1),
      objects: (Array.isArray(layer.objects) ? layer.objects : []).filter(isObject).map((o) => ({ ...o, layerId: id })),
    };
  });
  const size = isRecord(value.size) ? value.size : null;
  const view = isRecord(value.viewport) ? value.viewport : {};
  return {
    id: typeof value.id === "string" ? value.id : createId("page"),
    name: typeof value.name === "string" ? value.name : `Page ${index + 1}`,
    size: size && num(size.width, 0) > 0 && num(size.height, 0) > 0
      ? { width: num(size.width, 0), height: num(size.height, 0), label: String(size.label ?? "Custom") }
      : null,
    background: typeof value.background === "string" ? value.background : null,
    viewport: { zoom: num(view.zoom, 1) || 1, panX: num(view.panX, 0), panY: num(view.panY, 0) },
    layers: layers.length ? layers : [createLayer()],
    graphs: readGraphs(value.graphs),
  };
}

/** Checks and normalizes saved or imported data, including the older single-page format. */
export function readBoardFile(data: unknown): BoardFile {
  if (!isRecord(data)) throw new Error("This is not a board file.");
  const settings = isRecord(data.settings) ? data.settings : data;
  let pages: unknown[];
  if (data.version === 2 && data.type === BOARD_FILE_TYPE && Array.isArray(data.pages)) pages = data.pages;
  else if (data.version === 1 && Array.isArray(data.layers)) {
    pages = [{ name: "Page 1", layers: data.layers, size: data.page, background: data.background, viewport: data.viewport }];
  } else throw new Error("This is not a board file.");
  if (pages.length === 0) throw new Error("The board has no pages.");
  const read = pages.map(readPage);
  return {
    type: BOARD_FILE_TYPE,
    version: 2,
    name: typeof data.name === "string" ? data.name : undefined,
    savedAt: typeof data.savedAt === "string" ? data.savedAt : new Date().toISOString(),
    settings: {
      showGrid: settings.showGrid === true,
      snapToGrid: settings.snapToGrid === true,
      grid: readGrid(settings.grid),
    },
    activePageId: read.find((p) => p.id === data.activePageId)?.id ?? read[0].id,
    pages: read,
  };
}
