import { TouchPlot } from "../graph/touchPlot";
import { analyze, type Analysis } from "../graph/analyze";
import { repin } from "../graph/move";
import { intersections, residual } from "../graph/intersections";
import { probe, type GraphProbe } from "../graph/probe";
import { sample } from "../graph/sample";
import { GRAPH_COLORS, GRAPH_UNIT, type GraphExpression, type GraphLimits } from "../graph/types";
import { buildCenterlinePath } from "../strokes/path";
import { IDENTITY } from "../geometry/matrix";
import type { MathObject } from "../objects/types";
import { BindOutCommand, GraphListCommand } from "../history/commands";
import { isAxisGraph, snapToGridPoint } from "../grid/grid";
import { DEFAULT_GRID, type GridSettings } from "../grid/types";
import type { ImageObject } from "../objects/types";
import {
  BOARD_FILE_TYPE, cloneLayers, createBoardPage, readBoardFile, type BoardFile, type BoardPage, type PageSize,
} from "../document/board";
import { createLayer } from "../document/factory";
import type { Layer } from "../document/types";
import type { HistoryStacks } from "../history/History";
import type { SvgResult } from "../rendering/exportSvg";
import { exportSvg } from "../rendering/exportSvg";
import { BrushRegistry, createDefaultBrushRegistry } from "../brushes/BrushRegistry";
import type { BrushSettings } from "../brushes/types";
import { createPage } from "../document/factory";
import { countObjects, isInteractive, replaceObjects } from "../document/operations";
import type { Page } from "../document/types";
import { boundsOfPoints, roundTo } from "../geometry/math";
import { multiply, translation, rotation } from "../geometry/matrix";
import type { Rect } from "../geometry/types";
import {
  AddObjectsCommand,
  RemoveObjectsCommand,
  ReorderCommand,
  ReplaceObjectsCommand,
  LayersCommand,
  TransformObjectsCommand,
  type RemovedEntry,
} from "../history/commands";
import { History } from "../history/History";
import { PointerInput } from "../input/PointerInput";
import type { PointerInputHandler, WheelSample } from "../input/types";
import { loadFont } from "../fonts/loader";
import { axisScales, getWorldCorners, strokeScale } from "../objects/geometry";
import { DEFAULT_FONT, measureText } from "../objects/text";
import { cornerRadius, hasVertices, isLinear, SHAPE_SPECS } from "../objects/shapes";
import type { BorderStyle, DocObject, FontSettings, ShapeParams, TextObject } from "../objects/types";
import { expandGroups } from "../selection/groups";
import { pickTopObject } from "../selection/hitTest";
import { SvgRenderer } from "../rendering/SvgRenderer";
import { computeFrame, frameHandlePoints } from "../selection/frame";
import { SelectionState } from "../selection/SelectionState";
import { createId } from "../utils/id";
import { EraserTool } from "../tools/EraserTool";
import { HandTool } from "../tools/HandTool";
import { ShapeTool } from "../tools/ShapeTool";
import { TextTool } from "../tools/TextTool";
import { PenTool } from "../tools/PenTool";
import { SelectTool } from "../tools/SelectTool";
import type { InvalidateFlag, EraserSettings, Modifiers, SelectMode, ShapeFocus, ShapeSettings, Tool, ToolContext, ToolId } from "../tools/types";
import { ChangeNotifier } from "../utils/ChangeNotifier";
import { Viewport } from "../viewport/Viewport";

/** Wheel zoom sensitivity (per wheel delta unit). */
const WHEEL_ZOOM_SPEED = 0.0015;
/** Trackpad pinches (Ctrl + wheel) report much smaller deltas. */
const PINCH_ZOOM_SPEED = 0.01;
/** Duplicates and pastes land this many screen pixels left of and below their source. */
const COPY_OFFSET_PX = 18;
/** Style edits (slider drags, color changes) within this window become one undo step. */
const STYLE_COMMIT_DELAY_MS = 600;

export const DEFAULT_BRUSH_SETTINGS: BrushSettings = {
  width: 4,
  color: "#111827",
  opacity: 1,
  streamline: 0.35,
};

/** Immutable snapshot the UI can subscribe to. Replaced only when something observable changes. */
export interface EngineState {
  canUndo: boolean;
  canRedo: boolean;
  activeTool: ToolId;
  selectMode: SelectMode;
  selectionCount: number;
  activeBrushId: string;
  brushSettings: BrushSettings;
  zoom: number;
  objectCount: number;
  /** True while a pointer gesture (drag, marquee, ...) is in progress. */
  gestureActive: boolean;
  /** Bounding box of the selection in screen pixels, for placing floating UI. */
  selectionBounds: Rect | null;
  /** Style of the first selected object; width is the effective on-screen thickness. */
  selectionStyle: { width: number; color: string; fill: string } | null;
  selectionInfo: SelectionInfo;
  hasClipboard: boolean;
  showGrid: boolean;
  snapToGrid: boolean;
  grid: GridSettings;
  shapeSettings: ShapeSettings;
  /** Font and color of the text being edited or selected, else of the next new text. */
  textStyle: { font: FontSettings; color: string };
  textDraft: TextDraft | null;
  mathDraft: MathDraft | null;
  /** A curve point shown under a finger, waiting for a second tap. */
  graphCursor: GraphProbe | null;
  /** Where to show the context menu (screen px), or null when closed. */
  contextMenu: { x: number; y: number; onObject: boolean } | null;
  hasLocked: boolean;
  eraser: EraserSettings;
  /** The single unlocked shape in the selection, with what can be adjusted on it. */
  shapeEdit: ShapeEditState | null;
  measure: Measure | null;
  /** Changes whenever the selection does; UI state tied to a selection resets on it. */
  pan: { x: number; y: number };
  pages: PageInfo[];
  activePageId: string;
  /** Bottom layer first. */
  layers: LayerInfo[];
  activeLayerId: string;
  /** Bumps on every content change; thumbnails redraw from it. */
  revision: number;
  graphs: readonly GraphExpression[];
  analyses: ReadonlyMap<string, Analysis>;
  /** Set when exactly one equation object is selected. */
  mathId: string | null;
  clip: { page: boolean; layer: boolean };
  /** Bumps whenever objects are copied. */
  clipboardVersion: number;
  /** Set when exactly one picture is selected. */
  imageId: string | null;
  selectionKey: string;
  page: PageSize | null;
  background: string | null;
  font: FontSettings;
  pickingColor: boolean;
}

export interface ShapeEditState {
  active: boolean;
  label: string;
  params: ShapeParams;
  controls: (keyof ShapeParams)[];
  points: boolean;
  canAddPoints: boolean;
  /** Radius of the picked corner, or null when none is picked. */
  cornerRadius: number | null;
  edgePicked: boolean;
  /** Border style of the picked edge, else of the whole shape. */
  border: BorderStyle & { width: number };
  linear: boolean;
}

/** Size and rotation of the selection, in document units and degrees. */
export interface Measure {
  width: number;
  height: number;
  rotation: number;
  locked: boolean;
}

export interface EquationArt {
  latex: string;
  markup: string;
  viewBox: { x: number; y: number; width: number; height: number };
  width: number;
  height: number;
}

export interface PageInfo {
  id: string;
  name: string;
  size: PageSize | null;
}

export interface LayerInfo {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  count: number;
  /** Bottom-most first. */
  objects: ObjectInfo[];
}

export interface ObjectInfo {
  id: string;
  name: string;
  type: DocObject["type"];
  visible: boolean;
  locked: boolean;
  selected: boolean;
  grouped: boolean;
}

export interface RenderOptions {
  pageId?: string;
  /** Export only these objects. */
  objectIds?: readonly string[];
  /** "page" uses the page's own color; null is transparent. */
  background: string | null;
  padding?: number;
  grid?: boolean;
  guides?: boolean;
}

export interface SelectionInfo {
  hasText: boolean;
  hasShape: boolean;
  hasStroke: boolean;
  locked: boolean;
  grouped: boolean;
  canGroup: boolean;
  canAlign: boolean;
}

export interface TextDraft {
  /** Set when an existing text object is being edited. */
  id: string | null;
  text: string;
  font: FontSettings;
  color: string;
  /** Local text space → screen pixels, for placing the editor. */
  matrix: readonly number[];
}

export interface MathDraft {
  /** Set when an existing equation is being edited. */
  id: string | null;
  latex: string;
  /** Local equation space → screen pixels, for placing the editor. */
  matrix: readonly number[];
}

export type Alignment = "left" | "center" | "right" | "top" | "middle" | "bottom";
export type Arrangement = "front" | "forward" | "backward" | "back";

interface PendingStyleEdit {
  before: Map<string, DocObject>;
  timer: ReturnType<typeof setTimeout> | null;
}

/**
 * Coordinates input, document, history, viewport, tools and rendering.
 * Has no dependency on React; the UI talks to it through this public API.
 */
export class DrawingEngine {
  private readonly page: Page;
  private readonly viewport: Viewport;
  private readonly history: History;
  private readonly brushes: BrushRegistry;
  private readonly selection: SelectionState;
  private readonly renderer = new SvgRenderer();
  private readonly input = new PointerInput();
  private readonly notifier = new ChangeNotifier();
  private readonly tools: Record<ToolId, Tool> & { select: SelectTool; lasso: SelectTool };

  private svg: SVGSVGElement | null = null;
  private cursor = "default";
  private activeToolId: ToolId = "pen";
  private selectMode: SelectMode = "box";
  private activeBrushId = "monoline";
  private brushSettings: BrushSettings = { ...DEFAULT_BRUSH_SETTINGS };
  private clipboard: DocObject[] = [];
  private pasteCount = 0;
  private styleEdit: PendingStyleEdit | null = null;
  private showGrid = false;
  private snapToGrid = false;
  private grid: GridSettings = DEFAULT_GRID;
  private pageClip: BoardPage | null = null;
  private layerClip: Layer | null = null;
  private clipboardVersion = 0;
  private analyzed: { list: readonly GraphExpression[]; result: ReadonlyMap<string, Analysis> } = { list: [], result: new Map() };
  private shapeSettings: ShapeSettings = { shape: "rectangle", color: "#111827", fill: "transparent", width: 3 };
  private font: FontSettings = DEFAULT_FONT;
  private textColor = "#111827";
  private draft: { id: string | null; text: string; font: FontSettings; color: string; transform: DocObject["transform"] } | null = null;
  /** `art` is the latest typeset form, which is what gets committed. */
  private mathDraft: { id: string | null; latex: string; art: EquationArt | null; transform: DocObject["transform"] } | null = null;
  private contextMenu: EngineState["contextMenu"] = null;
  private readonly plot = new TouchPlot({
    probe: (screen) => this.probeGraph(screen),
    locate: (point) => {
      const { zoom, panX, panY } = this.viewport.getState();
      return { x: panX + point.x * zoom * GRAPH_UNIT, y: panY - point.y * zoom * GRAPH_UNIT };
    },
    confirm: (point) => {
      if (point.note === "intersection") this.pinIntersection({ x: point.x, y: point.y });
      else this.togglePin(point.id, { x: point.x, y: point.y });
    },
  });
  private eraser: EraserSettings = { mode: "object", width: 24 };
  private editingShape: string | null = null;
  private pageSize: PageSize | null = null;
  /** All pages. The active one's content lives in `this.page` until it is stowed. */
  private pages: BoardPage[] = [];
  private pageHistory = new Map<string, HistoryStacks>();
  private activeLayerId = "";
  private revision = 0;
  private background: string | null = null;
  private modifiers: Modifiers = { ratio: "shiftKey", center: "altKey", multi: "ctrlKey" };
  private glide: number | null = null;
  private trail: { dx: number; dy: number; t: number }[] = [];
  private focus: ShapeFocus = { corners: [], points: [], edge: null };
  private pick: ((color: string | null) => void) | null = null;
  private menuPoint: { x: number; y: number } | null = null;

  private frameHandle: number | null = null;
  private mounted = false;
  private dirty = { document: true, viewport: true, preview: false, overlay: true };

  private snapshot: EngineState;

  constructor(page: Page = createPage(), brushes: BrushRegistry = createDefaultBrushRegistry()) {
    this.page = page;
    this.pages = [{
      id: page.id, name: "Page 1", size: null, background: null,
      viewport: { zoom: 1, panX: 0, panY: 0 }, layers: page.layers,
    }];
    this.activeLayerId = page.layers[0].id;
    this.brushes = brushes;
    this.viewport = new Viewport(page.viewport);
    this.history = new History(page, this.handleHistoryChange, 500, () => this.flushStyleEdit());
    this.selection = new SelectionState(this.handleSelectionChange);

    const context: ToolContext = {
      page: this.page,
      viewport: this.viewport,
      history: this.history,
      selection: this.selection,
      getBrush: () => {
        const brush = this.brushes.get(this.activeBrushId);
        return brush ? { brush, settings: this.brushSettings } : null;
      },
      getDrawableLayer: () => this.drawableLayer(),
      invalidate: (flag) => this.invalidate(flag),
      notifyState: () => this.refreshSnapshot(),
      setCursor: (cursor) => this.setCursor(cursor),
      panBy: (dx, dy) => {
        this.trail.push({ dx, dy, t: performance.now() });
        this.panViewport(dx, dy);
      },
      getModifiers: () => this.modifiers,
      getShapeSettings: () => this.shapeSettings,
      snap: (point) => this.snapPoint(point),
      gridSeparable: () => !["radial", "triangle", "isometric"].includes(this.grid.type),
      editText: (point) => this.editTextAt(point),
      editEquation: (point) => this.editEquationAt(point),
      selectCreated: (id) => {
        this.setTool("select");
        this.selection.set([id]);
      },
      getEraser: () => this.eraser,
      getEditingShape: () => this.editingShape,
      snapping: () => this.snapToGrid,
      getSelectedShape: () => this.singleShape(),
      getShapeFocus: () => this.focus,
      setShapeFocus: (focus) => {
        this.focus = focus;
        this.invalidate("overlay");
        this.refreshSnapshot();
      },
    };
    this.tools = {
      select: new SelectTool(context, "select"),
      lasso: new SelectTool(context, "lasso"),
      pen: new PenTool(context),
      eraser: new EraserTool(context),
      hand: new HandTool(context),
      text: new TextTool(context),
      equation: new TextTool(context, "equation"),
      shape: new ShapeTool(context),
    };
    this.snapshot = this.createSnapshot();
  }

  // ---- Public API: observation ----

  readonly subscribe = (listener: () => void): (() => void) => this.notifier.subscribe(listener);

  readonly getState = (): EngineState => this.snapshot;

  getPage(): Page {
    return this.page;
  }

  // ---- Public API: lifecycle ----

  /** Binds the engine to an SVG element and starts listening for input. */
  mount(svg: SVGSVGElement): void {
    if (this.mounted) this.unmount();
    window.addEventListener("resize", this.handleResize);
    svg.style.background = this.background ?? "";
    this.mounted = true;
    this.svg = svg;
    this.renderer.attach(svg);
    this.input.attach(svg, this.inputHandler);
    this.activeTool.activate();
    svg.style.cursor = this.cursor;
    this.dirty = { document: true, viewport: true, preview: true, overlay: true };
    this.scheduleRender();
  }

  private readonly handleResize = (): void => {
    this.dirty.viewport = true;
    this.scheduleRender();
  };

  unmount(): void {
    window.removeEventListener("resize", this.handleResize);
    this.stopGlide();
    if (!this.mounted) return;
    this.flushStyleEdit();
    this.activeTool.cancel();
    this.mounted = false;
    if (this.frameHandle !== null) cancelAnimationFrame(this.frameHandle);
    this.frameHandle = null;
    this.input.detach();
    this.renderer.detach();
    this.svg = null;
  }

  // ---- Public API: tools ----

  setTool(id: ToolId): void {
    if (id === this.activeToolId) return;
    this.commitDrafts();
    if (id === this.activeToolId) return;
    this.contextMenu = null;
    const previous = this.activeTool;
    previous.cancel();
    this.plot.clear();
    previous.deactivate();
    this.activeToolId = id;
    if (id === "select") this.selectMode = "box";
    else if (id === "lasso") this.selectMode = "lasso";
    this.tools.select.setSelectionMode(this.selectMode);
    this.tools.lasso.setSelectionMode(this.selectMode);
    this.activeTool.activate();
    this.invalidate("preview");
    this.invalidate("overlay");
    this.refreshSnapshot();
  }

  setSelectMode(mode: SelectMode): void {
    const toolId = mode === "lasso" ? "lasso" : "select";
    if (this.activeToolId !== toolId) this.setTool(toolId);
    this.selectMode = mode;
    this.tools.select.setSelectionMode(mode);
    this.tools.lasso.setSelectionMode(mode);
    this.refreshSnapshot();
  }

  setBrushSettings(partial: Partial<BrushSettings>): void {
    this.brushSettings = { ...this.brushSettings, ...partial };
    this.refreshSnapshot();
  }

  setActiveBrush(brushId: string): void {
    if (!this.brushes.get(brushId)) return;
    this.activeBrushId = brushId;
    this.refreshSnapshot();
  }

  // ---- Public API: selection and editing ----

  selectAll(): void {
    this.setTool("select");
    const ids: string[] = [];
    for (const layer of this.page.layers) {
      for (const object of layer.objects) if (isInteractive(layer, object)) ids.push(object.id);
    }
    this.selection.set(ids);
  }

  clearSelection(): void {
    this.selection.clear();
  }

  deleteSelection(): void {
    if (this.activeTool.isBusy()) return;
    const ids = new Set(this.selection.getObjects(this.page).filter((o) => !o.locked).map((o) => o.id));
    if (ids.size === 0) return;

    const entries: RemovedEntry[] = [];
    for (const layer of this.page.layers) {
      layer.objects.forEach((object, index) => {
        if (ids.has(object.id)) entries.push({ layerId: layer.id, index, object });
      });
    }
    this.history.commit(new RemoveObjectsCommand(entries));
  }

  /** Copies the selection next to the original (slightly left and down) and selects the copy. */
  duplicateSelection(): void {
    if (this.activeTool.isBusy()) return;
    const selected = this.selection.getObjects(this.page);
    if (selected.length === 0) return;
    this.addCopies(selected, 1);
  }

  /** Stores the selection in the engine's clipboard. */
  copySelection(): void {
    const selected = this.selection.getObjects(this.page);
    if (selected.length === 0) return;
    this.clipboard = [...selected];
    this.clipboardVersion += 1;
    this.pasteCount = 0;
    this.refreshSnapshot();
  }

  /** Pastes the clipboard, stepping each paste further left/down so copies never hide each other. */
  paste(at?: { x: number; y: number }): void {
    if (this.clipboard.length === 0 || this.activeTool.isBusy()) return;
    this.pasteCount += 1;
    this.setTool("select");
    this.addCopies(this.clipboard, this.pasteCount, at);
  }

  cutSelection(): void {
    if (this.selection.getObjects(this.page).some((object) => object.locked)) return;
    this.copySelection();
    this.deleteSelection();
  }

  /**
   * Changes color, fill, thickness or font of the selected, unlocked objects. Rapid calls (a slider
   * drag) are coalesced into a single undo step.
   */
  updateSelectionStyle(change: { width?: number; color?: string; fill?: string; font?: Partial<FontSettings>; params?: Partial<ShapeParams>; border?: BorderStyle; edgeStyles?: Record<string, BorderStyle> }): void {
    const selected = this.selection.getObjects(this.page).filter((object) => !object.locked);
    if (selected.length === 0) return;

    const edit = this.styleEdit ?? { before: new Map<string, DocObject>(), timer: null };
    this.styleEdit = edit;

    const next = selected.map((object): DocObject => {
      if (!edit.before.has(object.id)) edit.before.set(object.id, object);
      const style = { ...object.style };
      if (change.color !== undefined) style.color = change.color;
      if (object.type === "text") {
        const font = { ...object.font, ...change.font };
        return { ...object, style, font, bounds: textBounds(object.text, font) };
      }
      if (change.fill !== undefined && object.type === "shape") style.fill = change.fill;
      if (object.type === "shape" && change.edgeStyles) return { ...object, style, edgeStyles: change.edgeStyles };
      if (object.type === "shape" && change.border) {
        const { dash, ...rest } = change.border;
        Object.assign(style, rest);
        if (dash) style.dash = dash === "solid" ? undefined : dash;
        // Styling the whole border replaces any per-edge choices.
        return { ...object, style, edgeStyles: undefined };
      }
      if (change.params && object.type === "shape") {
        const reset = change.params.sides !== undefined || change.params.inner !== undefined;
        const params = { ...object.params, ...change.params };
        if (change.params.radius !== undefined || reset) params.radii = change.params.radii;
        return {
          ...object, style, params,
          vertices: reset ? undefined : object.vertices,
          edgeStyles: reset ? undefined : object.edgeStyles,
        };
      }
      if (change.width !== undefined) style.width = Math.max(0.1, change.width / strokeScale(object));
      return { ...object, style };
    });
    replaceObjects(this.page, next);
    this.invalidate("document");
    this.refreshSnapshot();

    if (edit.timer) clearTimeout(edit.timer);
    edit.timer = setTimeout(() => this.flushStyleEdit(), STYLE_COMMIT_DELAY_MS);
  }

  // ---- Public API: lock, group, arrange, align ----

  toggleLock(): void {
    const selected = this.selection.getObjects(this.page);
    const locked = !selected.every((object) => object.locked);
    this.replace(selected, selected.map((object) => ({ ...object, locked })));
  }

  unlockAll(): void {
    const locked = this.page.layers.flatMap((layer) => layer.objects.filter((object) => object.locked));
    this.replace(locked, locked.map((object) => ({ ...object, locked: false })));
  }

  /** Groups the selection, or ungroups it when it already is exactly one group. */
  toggleGroup(): void {
    const selected = this.selection.getObjects(this.page);
    const { grouped, canGroup } = describeSelection(selected);
    if (!grouped && !canGroup) return;
    const groupId = grouped ? undefined : createId("group");
    this.replace(selected, selected.map((object) => ({ ...object, groupId })));
  }

  arrange(how: Arrangement): void {
    const ids = new Set(this.selection.ids());
    const entries = this.page.layers.flatMap((layer) => {
      const before = [...layer.objects];
      let after = [...before];
      const moved = after.filter((o) => ids.has(o.id));
      const rest = after.filter((o) => !ids.has(o.id));
      if (how === "front") after = [...rest, ...moved];
      else if (how === "back") after = [...moved, ...rest];
      else {
        // One step: swap each selected object with its unselected neighbor.
        const step = how === "forward" ? 1 : -1;
        const start = step === 1 ? after.length - 2 : 1;
        for (let i = start; i >= 0 && i < after.length; i -= step) {
          if (ids.has(after[i].id) && !ids.has(after[i + step].id)) {
            [after[i], after[i + step]] = [after[i + step], after[i]];
          }
        }
      }
      return after.some((o, i) => o !== before[i]) ? [{ layerId: layer.id, before, after }] : [];
    });
    if (entries.length > 0) this.history.commit(new ReorderCommand(entries));
  }

  /** Lines objects up against the selection's bounding box. Groups move as one unit. */
  align(how: Alignment): void {
    const selected = this.selection.getObjects(this.page);
    if (selected.some((object) => object.locked)) return;
    const units = new Map<string, DocObject[]>();
    for (const object of selected) {
      const key = object.groupId ?? object.id;
      units.set(key, [...(units.get(key) ?? []), object]);
    }
    if (units.size < 2) return;
    const all = boundsOfPoints(selected.flatMap(getWorldCorners));
    const entries = [...units.values()].flatMap((members) => {
      const box = boundsOfPoints(members.flatMap(getWorldCorners));
      let dx = 0;
      let dy = 0;
      if (how === "left") dx = all.x - box.x;
      else if (how === "center") dx = all.x + all.width / 2 - (box.x + box.width / 2);
      else if (how === "right") dx = all.x + all.width - (box.x + box.width);
      else if (how === "top") dy = all.y - box.y;
      else if (how === "middle") dy = all.y + all.height / 2 - (box.y + box.height / 2);
      else dy = all.y + all.height - (box.y + box.height);
      return members.map((o) => ({ id: o.id, before: o.transform, after: multiply(translation(dx, dy), o.transform) }));
    });
    this.history.commit(new TransformObjectsCommand(entries));
  }

  // ---- Public API: workspace settings ----

  setShapeSettings(change: Partial<ShapeSettings>): void {
    this.shapeSettings = { ...this.shapeSettings, ...change };
    this.refreshSnapshot();
  }

  toggleGrid(): void {
    this.showGrid = !this.showGrid;
    this.dirty.viewport = true;
    this.refreshSnapshot();
    this.scheduleRender();
  }

  toggleSnap(): void {
    this.snapToGrid = !this.snapToGrid;
    this.refreshSnapshot();
  }

  setEraser(change: Partial<EraserSettings>): void {
    this.eraser = { ...this.eraser, ...change };
    if (this.activeToolId === "eraser") this.activeTool.activate(); // refresh the cursor size
    this.refreshSnapshot();
  }

  toggleShapeEdit(): void {
    const shape = this.singleShape();
    this.editingShape = this.editingShape || !shape ? null : shape.id;
    this.focus = { corners: [], points: [], edge: null };
    if (this.editingShape) this.setTool("select");
    this.invalidate("overlay");
    this.refreshSnapshot();
  }

  /** Radius, sides and the like. Changing the point count resets hand-edited points. */
  updateShapeParams(change: Partial<ShapeParams>): void {
    const { corners } = this.focus;
    const shape = this.singleShape();
    if (change.radius !== undefined && corners.length > 0 && shape) {
      const radii = { ...shape.params?.radii };
      for (const corner of corners) radii[corner] = change.radius;
      change = { radii };
    }
    this.updateSelectionStyle({ params: change });
  }

  /** Border style for the picked edge, or for whole shapes when no edge is picked. */
  setBorder(change: BorderStyle): void {
    const { edge } = this.focus;
    const shape = this.singleShape();
    if (edge && shape) {
      const current = { ...shape.edgeStyles?.[edge], ...change };
      this.updateSelectionStyle({ edgeStyles: { ...shape.edgeStyles, [edge]: current } });
    } else {
      this.updateSelectionStyle({ border: change });
    }
  }

  // ---- Public API: measurement ----

  setSize(width: number, height: number): void {
    const selected = this.selection.getObjects(this.page);
    const measure = this.measure(selected);
    if (!measure || measure.locked || !(width > 0) || !(height >= 0)) return;
    const kx = measure.width > 1e-6 ? width / measure.width : 1;
    const ky = measure.height > 1e-6 && height > 0 ? height / measure.height : 1;
    const scale: DocObject["transform"] = [kx, 0, 0, ky, 0, 0];
    const about = (x: number, y: number) => multiply(translation(x, y), multiply(scale, translation(-x, -y)));
    const all = boundsOfPoints(selected.flatMap(getWorldCorners));
    this.transform(selected, (object) => {
      // One object scales along its own axes, so rotation is preserved without skew.
      if (selected.length === 1) {
        const { x, y, width: w, height: h } = object.bounds;
        return multiply(object.transform, about(x + w / 2, y + h / 2));
      }
      return multiply(about(all.x + all.width / 2, all.y + all.height / 2), object.transform);
    });
  }

  /** Sets the angle of a single object; several objects turn together by this much. */
  setRotation(degrees: number): void {
    const selected = this.selection.getObjects(this.page);
    const measure = this.measure(selected);
    if (!measure || measure.locked || !Number.isFinite(degrees)) return;
    const delta = (-(degrees - measure.rotation) * Math.PI) / 180;
    const all = boundsOfPoints(selected.flatMap(getWorldCorners));
    const cx = all.x + all.width / 2;
    const cy = all.y + all.height / 2;
    const turn = multiply(translation(cx, cy), multiply(rotation(delta), translation(-cx, -cy)));
    this.transform(selected, (object) => multiply(turn, object.transform));
  }

  // ---- Public API: equations and graphs ----

  addExpression(latex = "", plotted = false): string {
    const list = this.page.graphs ?? [];
    const graph: GraphExpression = {
      id: createId("eq"), latex, plotted, color: GRAPH_COLORS[list.length % GRAPH_COLORS.length], limits: {}, pins: [],
    };
    this.history.commit(new GraphListCommand(graph, list.length, true));
    if (plotted) this.showGraphView();
    this.graphsChanged();
    return graph.id;
  }

  removeExpression(id: string): void {
    const list = this.page.graphs ?? [];
    const index = list.findIndex((g) => g.id === id);
    if (index < 0) return;
    this.history.commit(new GraphListCommand(list[index], index, false));
    this.graphsChanged();
  }

  /** Edits are applied directly; typing doesn't fill the undo stack. */
  updateExpression(id: string, change: Partial<Omit<GraphExpression, "id">>): void {
    this.page.graphs = (this.page.graphs ?? []).map((g) => {
      if (g.id !== id) return g;
      // Locked points belong to the old curve.
      const pins = change.latex !== undefined && change.latex !== g.latex ? (change.pins ?? [])
        : "move" in change ? repin(g.pins, g.move, change.move) : (change.pins ?? g.pins);
      if (change.latex !== undefined && change.latex !== g.latex && !("bend" in change)) change = { ...change, bend: undefined };
      return { ...g, ...change, pins };
    });
    if (change.plotted) this.showGraphView();
    this.graphsChanged();
  }

  /** Locks a point on a curve, or unlocks it when it is already there. */
  togglePin(id: string, point: { x: number; y: number }): void {
    const graph = this.page.graphs?.find((g) => g.id === id);
    if (!graph) return;
    const near = 8 / (this.viewport.zoom * GRAPH_UNIT);
    const rest = graph.pins.filter((p) => Math.hypot(p.x - point.x, p.y - point.y) > near);
    this.updateExpression(id, { pins: rest.length < graph.pins.length ? rest : [...graph.pins, point] });
  }

  /** The point on a plotted curve under the pointer (screen px), if any. */
  probeGraph(screen: { x: number; y: number }): GraphProbe | null {
    const rect = this.svg?.getBoundingClientRect();
    if (!rect) return null;
    const view = { ...this.viewport.getState(), width: rect.width, height: rect.height };
    return probe(this.page.graphs ?? [], this.analyses(), view, screen);
  }

  /** Locks a crossing on every curve that passes through it. */
  pinIntersection(point: { x: number; y: number }): void {
    for (const g of this.page.graphs ?? []) {
      const plot = this.analyses().get(g.id)?.plot;
      if (!g.plotted || !plot || plot.kind === "points" || plot.kind === "vector") continue;
      if (Math.abs(residual(plot)(point.x, point.y)) > 1e-5) continue;
      if (!g.pins.some((p) => Math.hypot(p.x - point.x, p.y - point.y) < 1e-6)) this.updateExpression(g.id, { pins: [...g.pins, point] });
    }
  }

  /** Where plotted curves cross, within the view. */
  graphIntersections(): { x: number; y: number }[] {
    const rect = this.svg?.getBoundingClientRect();
    if (!rect) return [];
    const view = { ...this.viewport.getState(), width: rect.width, height: rect.height };
    return intersections(this.page.graphs ?? [], this.analyses(), view);
  }

  /** The part of the graph now on screen, in graph units. */
  visibleGraphBox(): Required<GraphLimits> {
    const rect = this.svg?.getBoundingClientRect();
    const { zoom, panX, panY } = this.viewport.getState();
    const scale = zoom * GRAPH_UNIT;
    return {
      xMin: -panX / scale, xMax: ((rect?.width ?? 0) - panX) / scale,
      yMin: (panY - (rect?.height ?? 0)) / scale, yMax: panY / scale,
    };
  }

  /** Cuts a plotted curve to the box and turns it into ordinary strokes. Returns an error message, or "". */
  bindOut(id: string, box: Required<GraphLimits>): string {
    const graph = this.page.graphs?.find((g) => g.id === id);
    const plot = this.analyses().get(id)?.plot;
    const layer = this.drawableLayer();
    if (!graph || !plot) return "There is nothing to bind out.";
    if (plot.kind === "vector") return "Vectors can't be bound out yet.";
    if (!layer) return "The selected layer is hidden or locked.";
    const values = [box.xMin, box.xMax, box.yMin, box.yMax];
    if (!values.every(Number.isFinite) || box.xMax <= box.xMin || box.yMax <= box.yMin) return "Each range needs a smaller and a larger number.";
    const width = (box.xMax - box.xMin) * GRAPH_UNIT;
    const height = (box.yMax - box.yMin) * GRAPH_UNIT;
    if (width > 20000 || height > 20000) return "That range is too large. Keep it within 200 units.";

    const groupId = createId("group");
    let objects: DocObject[];
    if (plot.kind === "points") {
      objects = plot.points
        .filter((p) => p.x >= box.xMin && p.x <= box.xMax && p.y >= box.yMin && p.y <= box.yMax)
        .map((p) => ({
          id: createId("shape"), type: "shape", shape: "circle", layerId: layer.id, visible: true, locked: false,
          transform: translation(p.x * GRAPH_UNIT - 5, -p.y * GRAPH_UNIT - 5), bounds: { x: 0, y: 0, width: 10, height: 10 },
          style: { color: graph.color, fill: graph.color, width: 1, opacity: 1 },
        }));
    } else {
      // Sample at one board px per step, with the box as the whole view.
      const view = { zoom: 1, panX: -box.xMin * GRAPH_UNIT, panY: box.yMax * GRAPH_UNIT, width, height };
      const clip = plot.kind === "implicit" ? { ...graph.limits, ...box } : plot.kind === "y" ? { ...graph.limits, yMin: box.yMin, yMax: box.yMax } : { ...graph.limits, xMin: box.xMin, xMax: box.xMax };
      objects = sample(plot, clip, view).lines.map((line) => {
        const points = line.map((p, i) => ({
          x: p.x + box.xMin * GRAPH_UNIT, y: p.y - box.yMax * GRAPH_UNIT, pressure: 0.5, time: i,
        }));
        return {
          id: createId("stroke"), type: "stroke", layerId: layer.id, visible: true, locked: false, transform: IDENTITY,
          brushType: "monoline", style: { color: graph.color, width: 3, opacity: 1 }, points,
          geometry: { kind: "centerline", pathData: buildCenterlinePath(points) }, bounds: boundsOfPoints(points),
        } as DocObject;
      });
    }
    if (objects.length === 0) return "No part of the curve lies inside that range.";
    if (objects.length > 1) objects = objects.map((o) => ({ ...o, groupId, name: "Graph" }));
    else objects[0].name = "Graph";
    this.settle();
    this.history.commit(new BindOutCommand(objects, id));
    this.graphsChanged();
    this.setTool("select");
    this.selection.set(objects.map((o) => o.id));
    return "";
  }

  /** Brings up axes so a plot has something to be read against. */
  private showGraphView(): void {
    if (!isAxisGraph(this.grid)) this.setGrid({ type: "graph", axis: true });
    if (!this.showGrid) this.toggleGrid();
  }

  private analyses(): ReadonlyMap<string, Analysis> {
    const list = this.page.graphs ?? [];
    if (this.analyzed.list !== list) this.analyzed = { list, result: analyze(list) };
    return this.analyzed.result;
  }

  private graphsChanged(): void {
    this.dirty.viewport = true;
    this.revision += 1;
    this.refreshSnapshot();
    this.scheduleRender();
  }

  // ---- Public API: equation objects ----

  /** Places a typeset equation. `at` is in screen pixels. */
  addMath(art: EquationArt, at?: { x: number; y: number }): void {
    const layer = this.drawableLayer();
    const rect = this.svg?.getBoundingClientRect();
    if (!layer || !rect) return;
    this.settle();
    const center = this.viewport.screenToDocument(at ?? { x: rect.width / 2, y: rect.height / 2 });
    const corner = this.snapPoint({ x: center.x - art.width / 2, y: center.y - art.height / 2 });
    const object: MathObject = {
      id: createId("math"), type: "math", layerId: layer.id, visible: true, locked: false,
      transform: translation(corner.x, corner.y), style: { color: "#111827", width: 0, opacity: 1 }, ...mathContent(art),
    };
    this.history.commit(new AddObjectsCommand([object]));
    this.setTool("select");
    this.selection.set([object.id]);
  }

  getMath(id: string): MathObject | null {
    const object = this.findObject(id);
    return object?.type === "math" ? object : null;
  }

  /** Reopens an equation on the board for typing. */
  editEquation(id: string): void {
    const math = this.getMath(id);
    if (!math || math.locked) return;
    this.setTool("equation");
    this.commitDrafts();
    this.openMathDraft(math);
  }

  /** Starts a new equation in the middle of the view, for typing before the board is tapped. */
  startEquation(): void {
    const rect = this.svg?.getBoundingClientRect();
    if (this.mathDraft || !rect || !this.drawableLayer()) return;
    this.setTool("equation");
    this.editEquationAt(this.viewport.screenToDocument({ x: rect.width / 2, y: rect.height / 3 }));
  }

  setEquationDraft(latex: string): void {
    if (!this.mathDraft || this.mathDraft.latex === latex) return;
    this.mathDraft = { ...this.mathDraft, latex };
    this.refreshSnapshot();
  }

  /** The typeset form of the draft, which arrives a moment after the typing. */
  setEquationArt(art: EquationArt): void {
    if (this.mathDraft?.latex === art.latex) this.mathDraft.art = art;
  }

  /** Turns the draft into an equation object (or updates / removes the one being edited). */
  commitEquation(): void {
    const draft = this.mathDraft;
    if (!draft) return;
    this.mathDraft = null;
    this.invalidate("document");

    const existing = draft.id ? this.getMath(draft.id) : null;
    const empty = draft.latex.replace(/\\placeholder(\[[^\]]*\])?\{[^}]*\}/g, "").trim() === "";
    const art = draft.art;
    const layer = this.drawableLayer();
    let id: string | null = null;

    if (existing) {
      if (empty) {
        const owner = this.page.layers.find((l) => l.objects.includes(existing))!;
        this.history.commit(
          new RemoveObjectsCommand([{ layerId: owner.id, index: owner.objects.indexOf(existing), object: existing }]),
        );
      } else if (art && art.latex !== existing.latex) {
        id = existing.id;
        this.replace([existing], [{ ...existing, ...mathContent(art) }]);
      }
    } else if (!empty && art && layer) {
      const object: MathObject = {
        id: createId("math"), type: "math", layerId: layer.id, visible: true, locked: false,
        transform: draft.transform, style: { color: "#111827", width: 0, opacity: 1 }, ...mathContent(art),
      };
      id = object.id;
      this.history.commit(new AddObjectsCommand([object]));
    }

    if (id && this.activeToolId === "equation") {
      this.setTool("select");
      this.selection.set([id]);
    }
    this.refreshSnapshot();
  }

  // ---- Public API: grid ----

  setGrid(change: Partial<GridSettings>): void {
    const axesTurnedOn = change.axis === true && !this.grid.axis;
    this.grid = { ...this.grid, ...change };
    // With axes on, a graph has fixed proportions.
    if (isAxisGraph(this.grid)) this.grid = { ...this.grid, majorEvery: 5, dynamic: true };
    this.applyZoomLimits();
    if (axesTurnedOn) this.revealOrigin();
    this.dirty.viewport = true;
    this.refreshSnapshot();
    this.scheduleRender();
  }

  /** Axes are no use in a corner or off screen: bring the origin to the middle. */
  private revealOrigin(): void {
    const rect = this.svg?.getBoundingClientRect();
    if (!rect) return;
    const { panX, panY } = this.viewport.getState();
    const margin = 120;
    if (panX > margin && panX < rect.width - margin && panY > margin && panY < rect.height - margin) return;
    this.viewport.panBy(rect.width / 2 - panX, rect.height / 2 - panY);
    this.afterViewportChange();
  }

  private applyZoomLimits(): void {
    const rect = this.svg?.getBoundingClientRect();
    this.viewport.setUnlimited(isAxisGraph(this.grid), { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 });
    this.dirty.viewport = true;
    this.afterViewportChange();
  }

  private snapPoint<T extends { x: number; y: number }>(point: T): { x: number; y: number } {
    return this.snapToGrid ? snapToGridPoint(point, this.grid, this.viewport.zoom) : point;
  }

  // ---- Public API: images ----

  /** Places a picture, scaled to sit comfortably in view. `at` is in screen pixels. */
  addImage(image: { src: string; width: number; height: number }, at?: { x: number; y: number }): void {
    const layer = this.drawableLayer();
    const rect = this.svg?.getBoundingClientRect();
    if (!layer || !rect) return;
    this.settle();
    const zoom = this.viewport.zoom;
    const scale = Math.min(1, (rect.width * 0.6) / zoom / image.width, (rect.height * 0.6) / zoom / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    const center = this.viewport.screenToDocument(at ?? { x: rect.width / 2, y: rect.height / 2 });
    const corner = this.snapPoint({ x: center.x - width / 2, y: center.y - height / 2 });
    const object: ImageObject = {
      id: createId("image"), type: "image", layerId: layer.id, visible: true, locked: false,
      transform: translation(corner.x, corner.y), bounds: { x: 0, y: 0, width, height },
      style: { color: "#111827", width: 0, opacity: 1 }, src: image.src,
      natural: { width: image.width, height: image.height }, crop: { x: 0, y: 0, width: 1, height: 1 },
    };
    this.history.commit(new AddObjectsCommand([object]));
    this.setTool("select");
    this.selection.set([object.id]);
  }

  getImage(id: string): ImageObject | null {
    const object = this.findObject(id);
    return object?.type === "image" ? object : null;
  }

  /** Changes the visible part, keeping the pixels that stay where they are on screen. */
  cropImage(id: string, crop: ImageObject["crop"]): void {
    const image = this.getImage(id);
    if (!image || image.locked) return;
    const perX = image.bounds.width / image.crop.width;
    const perY = image.bounds.height / image.crop.height;
    const bounds = { x: 0, y: 0, width: crop.width * perX, height: crop.height * perY };
    const shift = translation((crop.x - image.crop.x) * perX + image.bounds.x, (crop.y - image.crop.y) * perY + image.bounds.y);
    this.replace([image], [{ ...image, crop, bounds, transform: multiply(image.transform, shift) }]);
  }

  /** Flips the selection about its own center. */
  mirror(axis: "horizontal" | "vertical"): void {
    const selected = this.selection.getObjects(this.page);
    if (selected.length === 0 || selected.some((o) => o.locked)) return;
    const all = boundsOfPoints(selected.flatMap(getWorldCorners));
    const cx = all.x + all.width / 2;
    const cy = all.y + all.height / 2;
    const flip: DocObject["transform"] = axis === "horizontal" ? [-1, 0, 0, 1, 0, 0] : [1, 0, 0, -1, 0, 0];
    const about = multiply(translation(cx, cy), multiply(flip, translation(-cx, -cy)));
    this.transform(selected, (object) => multiply(about, object.transform));
  }

  // ---- Public API: single objects (layers panel) ----

  selectObject(id: string, additive = false): void {
    const object = this.findObject(id);
    if (!object || !object.visible) return;
    this.commitDrafts();
    this.setTool("select");
    this.activeLayerId = object.layerId;
    if (!additive) this.selection.set([id]);
    else this.selection.set(this.selection.has(id) ? this.selection.ids().filter((v) => v !== id) : [...this.selection.ids(), id]);
    this.refreshSnapshot();
  }

  updateObject(id: string, change: { name?: string; visible?: boolean; locked?: boolean }): void {
    const object = this.findObject(id);
    if (!object) return;
    this.commitDrafts();
    this.replace([object], [{ ...object, ...change }]);
    this.revision += 1;
    this.refreshSnapshot();
  }

  deleteObject(id: string): void {
    const object = this.findObject(id);
    const layer = object && this.page.layers.find((l) => l.id === object.layerId);
    if (!object || !layer || object.locked) return;
    this.history.commit(new RemoveObjectsCommand([{ layerId: layer.id, index: layer.objects.indexOf(object), object }]));
  }

  /** Restacks an object, possibly into another layer. `index` counts from the bottom. */
  moveObject(id: string, layerId: string, index: number): void {
    const object = this.findObject(id);
    const from = this.page.layers.find((l) => l.id === object?.layerId);
    const to = this.page.layers.find((l) => l.id === layerId);
    if (!object || !from || !to) return;
    const source = from.objects.filter((o) => o.id !== id);
    const target = from === to ? source : [...to.objects];
    const at = from === to && from.objects.indexOf(object) < index ? index - 1 : index;
    target.splice(at, 0, { ...object, layerId });
    const entries = [{ layerId: to.id, before: [...to.objects], after: target }];
    if (from !== to) entries.push({ layerId: from.id, before: [...from.objects], after: source });
    this.history.commit(new ReorderCommand(entries));
  }

  // ---- Public API: page and layer clipboard ----

  copyPage(id: string): void {
    this.stowPage();
    const page = this.pages.find((p) => p.id === id);
    if (!page) return;
    this.pageClip = { ...page, layers: cloneLayers(page.layers) };
    this.refreshSnapshot();
  }

  /** Pastes after the given page, or at the end. */
  pastePage(after?: string): void {
    if (!this.pageClip) return;
    const copy = { ...this.pageClip, id: createId("page"), name: `${this.pageClip.name} copy`, layers: cloneLayers(this.pageClip.layers) };
    const index = this.pages.findIndex((p) => p.id === after);
    this.pages.splice(index < 0 ? this.pages.length : index + 1, 0, copy);
    this.switchPage(copy.id);
  }

  private findObject(id: string): DocObject | undefined {
    for (const layer of this.page.layers) {
      const found = layer.objects.find((o) => o.id === id);
      if (found) return found;
    }
    return undefined;
  }

  // ---- Public API: saving ----

  exportDocument(name?: string): BoardFile {
    this.stowPage();
    return {
      type: BOARD_FILE_TYPE,
      version: 2,
      name,
      savedAt: new Date().toISOString(),
      settings: { showGrid: this.showGrid, snapToGrid: this.snapToGrid, grid: this.grid },
      activePageId: this.page.id,
      pages: this.pages,
    };
  }

  /** Loads a saved board; throws if the data isn't one. */
  importDocument(data: unknown): void {
    const file = readBoardFile(data);
    this.pages = file.pages;
    this.pageHistory.clear();
    this.history.swap();
    this.showGrid = file.settings.showGrid;
    this.snapToGrid = file.settings.snapToGrid;
    this.grid = file.settings.grid ?? DEFAULT_GRID;
    this.applyZoomLimits();
    this.loadPage(this.pages.find((p) => p.id === file.activePageId) ?? this.pages[0]);
  }

  // ---- Public API: pages ----

  switchPage(id: string): void {
    const target = this.pages.find((p) => p.id === id);
    if (!target || id === this.page.id) return;
    this.settle();
    this.stowPage();
    this.pageHistory.set(this.page.id, this.history.swap(this.pageHistory.get(id)));
    this.loadPage(target);
  }

  addPage(): void {
    const page = createBoardPage(`Page ${this.pages.length + 1}`);
    page.size = this.pageSize;
    page.background = this.background;
    this.pages.push(page);
    this.switchPage(page.id);
  }

  duplicatePage(id: string): void {
    this.settle();
    this.stowPage();
    const index = this.pages.findIndex((p) => p.id === id);
    if (index < 0) return;
    const source = this.pages[index];
    const copy = { ...source, id: createId("page"), name: `${source.name} copy`, layers: cloneLayers(source.layers) };
    this.pages.splice(index + 1, 0, copy);
    this.switchPage(copy.id);
  }

  deletePage(id: string): void {
    if (this.pages.length < 2) return;
    const index = this.pages.findIndex((p) => p.id === id);
    if (index < 0) return;
    if (id === this.page.id) this.switchPage(this.pages[index === 0 ? 1 : index - 1].id);
    this.pages = this.pages.filter((p) => p.id !== id);
    this.pageHistory.delete(id);
    this.contentChanged();
  }

  movePage(id: string, index: number): void {
    const from = this.pages.findIndex((p) => p.id === id);
    if (from < 0) return;
    const pages = [...this.pages];
    const [page] = pages.splice(from, 1);
    pages.splice(index, 0, page);
    this.pages = pages;
    this.contentChanged();
  }

  updatePage(id: string, change: { name?: string; size?: PageSize | null; background?: string | null }): void {
    const page = this.pages.find((p) => p.id === id);
    if (!page) return;
    if (change.name !== undefined) page.name = change.name;
    if (change.background !== undefined) page.background = change.background;
    if (change.size !== undefined) page.size = change.size;
    if (id === this.page.id) {
      if (change.background !== undefined) this.setBackground(change.background);
      if (change.size !== undefined) this.setPageSize(change.size);
    }
    this.contentChanged();
  }

  // ---- Public API: layers ----

  setActiveLayer(id: string): void {
    if (!this.page.layers.some((l) => l.id === id)) return;
    this.settle();
    this.activeLayerId = id;
    this.refreshSnapshot();
  }

  addLayer(): void {
    const layer = createLayer(`Layer ${this.page.layers.length + 1}`);
    const index = this.page.layers.findIndex((l) => l.id === this.activeLayerId) + 1;
    const next = [...this.page.layers];
    next.splice(index, 0, layer);
    this.changeLayers(next, layer.id);
  }

  duplicateLayer(id: string): void {
    const index = this.page.layers.findIndex((l) => l.id === id);
    if (index < 0) return;
    const [copy] = cloneLayers([this.page.layers[index]]);
    copy.name = `${copy.name} copy`;
    const next = [...this.page.layers];
    next.splice(index + 1, 0, copy);
    this.changeLayers(next, copy.id);
  }

  deleteLayer(id: string): void {
    if (this.page.layers.length < 2) return;
    this.changeLayers(this.page.layers.filter((l) => l.id !== id));
  }

  moveLayer(id: string, index: number): void {
    const from = this.page.layers.findIndex((l) => l.id === id);
    if (from < 0 || from === index) return;
    const next = [...this.page.layers];
    const [layer] = next.splice(from, 1);
    next.splice(index, 0, layer);
    this.changeLayers(next);
  }

  copyLayer(id: string): void {
    const layer = this.page.layers.find((l) => l.id === id);
    if (!layer) return;
    [this.layerClip] = cloneLayers([layer]);
    this.refreshSnapshot();
  }

  /** Pastes above the selected layer, on this page or another. */
  pasteLayer(): void {
    if (!this.layerClip) return;
    const [copy] = cloneLayers([this.layerClip]);
    copy.name = `${copy.name} copy`;
    const next = [...this.page.layers];
    next.splice(next.findIndex((l) => l.id === this.activeLayerId) + 1, 0, copy);
    this.changeLayers(next, copy.id);
  }

  updateLayer(id: string, change: { name?: string; visible?: boolean; locked?: boolean }): void {
    const layer = this.page.layers.find((l) => l.id === id);
    if (!layer) return;
    this.settle();
    Object.assign(layer, change);
    if (!layer.visible || layer.locked) this.selection.clear();
    this.contentChanged();
  }

  // ---- Public API: rendering for thumbnails and export ----

  renderSvg(options: RenderOptions): SvgResult {
    this.stowPage();
    const page = this.pages.find((p) => p.id === options.pageId) ?? this.pages.find((p) => p.id === this.page.id)!;
    const ids = options.objectIds && new Set(options.objectIds);
    const objects = page.layers
      .filter((l) => l.visible)
      .flatMap((l) => l.objects)
      .filter((o) => !ids || ids.has(o.id));
    return exportSvg({
      objects,
      page: ids ? null : page.size,
      background: options.background === "page" ? (page.background ?? "#ffffff") : options.background,
      defs: this.svg?.querySelector("defs") ?? null,
      padding: options.padding,
      grid: options.grid ? this.grid : undefined,
      guides: options.guides,
      ...(ids ? undefined : this.pageGraphs(page)),
    });
  }

  /** A small picture of a page, or of one of its layers. */
  thumbnail(pageId: string, layerId?: string, objectId?: string): string {
    this.stowPage();
    const page = this.pages.find((p) => p.id === pageId);
    if (!page) return "";
    const layers = layerId ? page.layers.filter((l) => l.id === layerId) : page.layers.filter((l) => l.visible);
    return exportSvg({
      objects: layers.flatMap((l) => l.objects).filter((o) => !objectId || o.id === objectId).map((o) => (objectId ? { ...o, visible: true } : o)),
      page: objectId ? null : page.size,
      ...(layerId || objectId ? undefined : this.pageGraphs(page)),
      background: null,
      defs: this.svg?.querySelector("defs") ?? null,
      padding: 16,
    }).svg;
  }

  /** A page's curves, and the part of the graph it was last looking at. */
  private pageGraphs(page: BoardPage) {
    const list = page.graphs ?? [];
    if (!list.some((g) => g.plotted)) return {};
    const rect = this.svg?.getBoundingClientRect();
    const { zoom, panX, panY } = page.viewport;
    return {
      graphs: { list, analyses: analyze(list) },
      area: { x: -panX / zoom, y: -panY / zoom, width: (rect?.width ?? 800) / zoom, height: (rect?.height ?? 600) / zoom },
    };
  }

  private stowPage(): void {
    const record = this.pages.find((p) => p.id === this.page.id);
    if (!record) return;
    const { zoom, panX, panY } = this.viewport.getState();
    Object.assign(record, {
      layers: this.page.layers,
      graphs: this.page.graphs ?? [],
      size: this.pageSize,
      background: this.background,
      viewport: { zoom, panX, panY },
    });
  }

  private loadPage(record: BoardPage): void {
    Object.assign(this.page, { id: record.id, name: record.name, layers: record.layers, graphs: record.graphs ?? [] });
    this.pageSize = record.size;
    this.background = record.background;
    if (this.svg) this.svg.style.background = this.background ?? "";
    this.activeLayerId = record.layers[record.layers.length - 1].id;
    this.viewport.reset();
    this.viewport.zoomAt({ x: 0, y: 0 }, record.viewport.zoom);
    this.viewport.panBy(record.viewport.panX, record.viewport.panY);
    this.dirty.viewport = true;
    this.contentChanged();
    this.afterViewportChange();
    for (const layer of record.layers) {
      for (const object of layer.objects) {
        if (object.type === "text") void loadFont(object.font).then(() => this.remeasureText());
      }
    }
  }

  /** Finishes anything in progress before the page or layers change under it. */
  private settle(): void {
    this.commitDrafts();
    this.stopGlide();
    this.activeTool.cancel();
    this.flushStyleEdit();
    this.editingShape = null;
    this.selection.clear();
  }

  private drawableLayer(): Layer | undefined {
    const active = this.page.layers.find((l) => l.id === this.activeLayerId) ?? this.page.layers[this.page.layers.length - 1];
    return active.visible && !active.locked ? active : undefined;
  }

  private changeLayers(next: Layer[], activate?: string): void {
    this.settle();
    if (activate) this.activeLayerId = activate;
    this.history.commit(new LayersCommand([...this.page.layers], next));
    if (!next.some((l) => l.id === this.activeLayerId)) this.activeLayerId = next[next.length - 1].id;
    this.refreshSnapshot();
  }

  private contentChanged(): void {
    this.invalidate("document");
    this.dirty.overlay = true;
    this.revision += 1;
    this.refreshSnapshot();
    this.scheduleRender();
  }

  setModifiers(modifiers: Modifiers): void {
    this.modifiers = modifiers;
  }

  setBackground(color: string | null): void {
    this.background = color;
    if (this.svg) this.svg.style.background = color ?? "";
    this.refreshSnapshot();
  }

  /** A fixed page draws a frame; drawing outside it stays possible. */
  setPageSize(page: PageSize | null): void {
    this.pageSize = page;
    this.dirty.viewport = true;
    const rect = this.svg?.getBoundingClientRect();
    if (page && rect) {
      const zoom = Math.min(1, (rect.width - 160) / page.width, (rect.height - 200) / page.height);
      this.viewport.reset();
      this.viewport.zoomAt({ x: 0, y: 0 }, Math.max(0.05, zoom));
      this.viewport.panBy((rect.width - page.width * zoom) / 2, (rect.height - page.height * zoom) / 2);
      this.afterViewportChange();
    }
    this.refreshSnapshot();
    this.scheduleRender();
  }


  /** Removes everything (undoable). */
  clearCanvas(): void {
    const entries = this.page.layers
      .filter((layer) => layer.objects.length > 0)
      .map((layer) => ({ layerId: layer.id, before: [...layer.objects], after: [] }));
    if (entries.length > 0) this.history.commit(new ReorderCommand(entries));
  }

  /** Resolves with the color of the next thing clicked on the canvas. */
  pickColor(): Promise<string | null> {
    this.pick?.(null);
    return new Promise((resolve) => {
      this.pick = resolve;
      this.setCursor("crosshair");
      this.refreshSnapshot();
    });
  }

  isPickingColor(): boolean {
    return this.pick !== null;
  }

  closeContextMenu(): void {
    if (!this.contextMenu) return;
    this.contextMenu = null;
    this.refreshSnapshot();
  }

  /** Pastes where the context menu was opened. */
  pasteAtMenu(): void {
    this.paste(this.menuPoint ?? undefined);
  }

  // ---- Public API: text ----

  /** Changes the text being edited, else the selected text, and the defaults for new text. */
  setTextStyle(change: Partial<FontSettings> & { color?: string }): void {
    const { color, ...font } = change;
    this.font = { ...(this.draft?.font ?? this.currentTextStyle().font), ...font };
    this.textColor = color ?? this.currentTextStyle().color;
    if (this.draft) this.draft = { ...this.draft, font: this.font, color: this.textColor };
    else if (this.selection.size > 0) this.updateSelectionStyle({ color, font });
    this.refreshSnapshot();
    void loadFont(this.draft?.font ?? this.font).then(() => this.remeasureText());
  }

  setDraftText(text: string): void {
    if (!this.draft) return;
    this.draft = { ...this.draft, text };
    this.refreshSnapshot();
  }

  private commitDrafts(): void {
    this.commitText();
    this.commitEquation();
  }

  /** Turns the draft into a selectable object (or updates / removes the one being edited). */
  commitText(): void {
    const draft = this.draft;
    if (!draft) return;
    this.draft = null;
    this.invalidate("document");

    const existing = this.page.layers.flatMap((l) => l.objects).find((o) => o.id === draft.id);
    const layer = this.drawableLayer();
    const empty = draft.text.trim() === "";
    let id: string | null = null;

    if (existing?.type === "text") {
      if (empty) {
        const owner = this.page.layers.find((l) => l.objects.includes(existing))!;
        this.history.commit(
          new RemoveObjectsCommand([{ layerId: owner.id, index: owner.objects.indexOf(existing), object: existing }]),
        );
      } else {
        id = existing.id;
        this.replace([existing], [{
          ...existing, text: draft.text, font: draft.font,
          style: { ...existing.style, color: draft.color }, bounds: textBounds(draft.text, draft.font),
        }]);
      }
    } else if (!empty && layer) {
      const object: TextObject = {
        id: createId("text"), type: "text", layerId: layer.id, visible: true, locked: false,
        transform: draft.transform, text: draft.text, font: draft.font,
        style: { color: draft.color, width: 0, opacity: 1 }, bounds: textBounds(draft.text, draft.font),
      };
      id = object.id;
      this.history.commit(new AddObjectsCommand([object]));
    }

    if (id && this.activeToolId === "text") {
      this.setTool("select");
      this.selection.set([id]);
    }
    this.refreshSnapshot();
  }

  /** Escape: abort the current gesture, otherwise clear the selection. */
  escape(): void {
    if (this.pick) this.finishPick(null);
    else if (this.activeTool.isBusy()) this.activeTool.cancel();
    else if (this.editingShape) this.toggleShapeEdit();
    else this.selection.clear();
  }

  // ---- Public API: history and viewport ----

  undo(): void {
    if (this.activeTool.isBusy()) return;
    this.history.undo();
  }

  redo(): void {
    if (this.activeTool.isBusy()) return;
    this.history.redo();
  }

  /** Zooms about the center of the workspace. */
  setZoom(zoom: number): void {
    const rect = this.svg?.getBoundingClientRect();
    if (!rect || !(zoom > 0)) return;
    this.viewport.zoomAt({ x: rect.width / 2, y: rect.height / 2 }, zoom / this.viewport.zoom);
    this.afterViewportChange();
  }

  resetViewport(): void {
    this.viewport.reset();
    this.afterViewportChange();
  }

  // ---- Input ----

  private get activeTool(): Tool {
    return this.tools[this.activeToolId];
  }

  private readonly inputHandler: PointerInputHandler = {
    onPointerDown: (sample) => {
      this.stopGlide();
      this.trail = [];
      this.closeContextMenu();
      if (this.pick) {
        this.finishPick(this.colorAt(sample));
        return false;
      }
      // A finger on a plotted curve reads and places points instead of starting a selection.
      if (sample.pointerType === "touch" && this.activeToolId === "select" && this.plot.down(sample)) {
        this.refreshSnapshot();
        return true;
      }
      if (sample.pointerType === "touch") this.refreshSnapshot();
      return this.activeTool.onPointerDown(sample);
    },
    onPointerMove: (samples) => {
      if (this.plot.busy) {
        this.plot.move(samples[samples.length - 1]);
        this.refreshSnapshot();
        return;
      }
      this.activeTool.onPointerMove(samples);
      // Keeps the measurement readout live while objects are being dragged.
      if (this.activeToolId === "select" && this.activeTool.isBusy()) this.refreshSnapshot();
    },
    onHover: (sample) => this.activeTool.onHover(sample),
    onPointerUp: (sample) => {
      if (this.plot.busy) {
        this.plot.up(sample);
        this.refreshSnapshot();
        return;
      }
      this.activeTool.onPointerUp(sample);
      if (this.activeToolId === "hand") this.startGlide();
    },
    onPointerCancel: () => {
      if (!this.plot.busy) return this.activeTool.cancel();
      this.plot.cancel();
      this.refreshSnapshot();
    },
    onPinch: (x, y, dx, dy, factor) => {
      this.stopGlide();
      this.viewport.panBy(dx, dy);
      this.viewport.zoomAt({ x, y }, factor);
      this.afterViewportChange();
    },
    onPinchEnd: () => this.activeTool.activate(),
    onWheel: (sample) => this.handleWheel(sample),
    onPanStart: () => {
      this.stopGlide();
      this.setCursor("grabbing");
    },
    onPan: (dx, dy) => {
      this.trail.push({ dx, dy, t: performance.now() });
      this.panViewport(dx, dy);
    },
    onPanEnd: () => {
      this.startGlide();
      this.activeTool.activate(); // restores the tool's cursor
    },
    onContextMenu: (x, y) => this.openContextMenu(x, y),
    onDoubleClick: (x, y) => {
      if (this.activeToolId !== "select") return;
      if ((this.activeTool as SelectTool).onDoubleClick({ x, y })) {
        this.refreshSnapshot();
        return;
      }
      const point = this.viewport.screenToDocument({ x, y });
      const hit = pickTopObject(this.page, point, 4 / this.viewport.zoom);
      if (hit?.type === "text") {
        this.setTool("text");
        this.editTextAt(point);
      } else if (hit?.type === "math") this.editEquation(hit.id);
    },
  };

  private handleWheel(sample: WheelSample): void {
    this.contextMenu = null;
    // The wheel zooms; Shift + wheel (or a sideways swipe) still pans.
    if (!sample.zoomModifier && (sample.shiftKey || Math.abs(sample.deltaX) > Math.abs(sample.deltaY))) {
      this.viewport.panBy(-(sample.deltaX || sample.deltaY), 0);
    } else {
      const speed = sample.zoomModifier ? PINCH_ZOOM_SPEED : WHEEL_ZOOM_SPEED;
      const delta = Math.max(-240, Math.min(240, sample.deltaY));
      this.viewport.zoomAt({ x: sample.x, y: sample.y }, Math.exp(-delta * speed));
    }
    this.afterViewportChange();
  }

  // ---- Internals ----

  private openContextMenu(x: number, y: number): void {
    this.commitDrafts();
    this.activeTool.cancel();
    const point = this.viewport.screenToDocument({ x, y });
    this.menuPoint = point;
    const hit = pickTopObject(this.page, point, 6 / this.viewport.zoom, true);
    if (hit && !this.selection.has(hit.id)) {
      this.setTool("select");
      this.selection.set(expandGroups(this.page, [hit.id]));
    }
    this.contextMenu = { x, y, onObject: this.selection.size > 0 };
    this.refreshSnapshot();
  }

  private colorAt(screen: { x: number; y: number }): string {
    const point = this.viewport.screenToDocument(screen);
    const object = pickTopObject(this.page, point, 4 / this.viewport.zoom, true);
    if (!object) return "#ffffff";
    const fill = object.style.fill;
    if (object.type !== "shape" || !fill || fill === "transparent") return object.style.color;
    // On a filled shape, the border wins only near the border.
    const onBorder = pickTopObject(
      { ...this.page, layers: [{ ...this.page.layers[0], objects: [{ ...object, style: { ...object.style, fill: "transparent" } }] }] },
      point,
      0,
      true,
    );
    return onBorder ? object.style.color : fill;
  }

  private finishPick(color: string | null): void {
    const resolve = this.pick;
    this.pick = null;
    this.activeTool.activate();
    this.refreshSnapshot();
    resolve?.(color);
  }

  private singleShape() {
    const [object, ...rest] = this.selection.getObjects(this.page);
    return object?.type === "shape" && !object.locked && rest.length === 0 ? object : null;
  }

  /** Size and angle (anticlockwise) of the selection, including a drag that is still under way. */
  private measure(selected: readonly DocObject[]): Measure | null {
    if (selected.length === 0) return null;
    const locked = selected.some((object) => object.locked);
    const [object] = selected;
    if (selected.length === 1) {
      const { sx, sy } = axisScales(object);
      const angle = (-Math.atan2(object.transform[1], object.transform[0]) * 180) / Math.PI;
      return {
        width: object.bounds.width * sx,
        height: object.bounds.height * sy,
        rotation: ((Math.round(angle * 10) / 10) % 360 + 360) % 360,
        locked,
      };
    }
    const all = boundsOfPoints(selected.flatMap(getWorldCorners));
    return { width: all.width, height: all.height, rotation: 0, locked };
  }

  private transform(objects: readonly DocObject[], next: (object: DocObject) => DocObject["transform"]): void {
    this.history.commit(
      new TransformObjectsCommand(objects.map((o) => ({ id: o.id, before: o.transform, after: next(o) }))),
    );
  }

  private shapeEditState(): ShapeEditState | null {
    const shape = this.singleShape();
    if (!shape) return null;
    const spec = SHAPE_SPECS[shape.shape];
    return {
      active: this.editingShape === shape.id,
      label: spec.label,
      params: { ...spec.defaults, ...shape.params },
      controls: spec.controls ?? [],
      points: hasVertices(shape.shape),
      canAddPoints: hasVertices(shape.shape) && !spec.faces,
      cornerRadius: this.focus.corners.length ? cornerRadius(shape, this.focus.corners[0]) : null,
      edgePicked: this.focus.edge !== null,
      border: {
        dash: shape.style.dash,
        dashLength: shape.style.dashLength,
        gap: shape.style.gap,
        ...(this.focus.edge ? shape.edgeStyles?.[this.focus.edge] : undefined),
        width: shape.style.width * strokeScale(shape),
      },
      linear: isLinear(shape.shape),
    };
  }

  private editTextAt(point: { x: number; y: number }): void {
    if (this.draft) return this.commitDrafts();
    const hit = pickTopObject(this.page, point, 4 / this.viewport.zoom);
    if (hit?.type === "text") {
      this.draft = { id: hit.id, text: hit.text, font: hit.font, color: hit.style.color, transform: hit.transform };
    } else {
      const { x, y } = this.snapPoint(point);
      // The click lands in the middle of the first line.
      const top = this.snapToGrid ? y : y - (this.font.size * this.font.lineHeight) / 2;
      this.draft = { id: null, text: "", font: { ...this.font, boxWidth: undefined }, color: this.textColor, transform: translation(x, top) };
    }
    this.invalidate("document");
    this.refreshSnapshot();
    void loadFont(this.draft.font).then(() => this.remeasureText());
  }

  private editEquationAt(point: { x: number; y: number }): void {
    if (this.mathDraft) return this.commitEquation();
    const hit = pickTopObject(this.page, point, 4 / this.viewport.zoom);
    if (hit?.type === "math") return this.openMathDraft(hit);
    if (!this.drawableLayer()) return;
    this.selection.clear();
    const { x, y } = this.snapPoint(point);
    // The click lands in the middle of the line.
    this.mathDraft = { id: null, latex: "", art: null, transform: translation(x, this.snapToGrid ? y : y - 20) };
    this.refreshSnapshot();
  }

  private openMathDraft(math: MathObject): void {
    const { latex, markup, viewBox, bounds, transform } = math;
    this.selection.clear();
    this.mathDraft = { id: math.id, latex, art: { latex, markup, viewBox, width: bounds.width, height: bounds.height }, transform };
    this.invalidate("document");
    this.refreshSnapshot();
  }

  /** Once a web font arrives, text that uses it has to be measured and drawn again. */
  private remeasureText(): void {
    for (const layer of this.page.layers) {
      layer.objects = layer.objects.map((o) => (o.type === "text" ? { ...o, style: { ...o.style }, bounds: textBounds(o.text, o.font) } : o));
    }
    if (this.draft) this.draft = { ...this.draft };
    this.invalidate("document");
    this.refreshSnapshot();
  }

  private currentTextStyle(): { font: FontSettings; color: string } {
    if (this.draft) return { font: this.draft.font, color: this.draft.color };
    const text = this.selection.getObjects(this.page).find((o) => o.type === "text");
    return text?.type === "text" ? { font: text.font, color: text.style.color } : { font: this.font, color: this.textColor };
  }

  private replace(before: DocObject[], after: DocObject[]): void {
    if (before.length > 0) this.history.commit(new ReplaceObjectsCommand(before, after));
  }

  private addCopies(source: readonly DocObject[], step: number, at?: { x: number; y: number }): void {
    const offset = (COPY_OFFSET_PX * step) / this.viewport.zoom;
    let shift = translation(-offset, offset);
    if (at) {
      const box = boundsOfPoints(source.flatMap(getWorldCorners));
      shift = translation(at.x - box.x, at.y - box.y);
    }
    if (this.snapToGrid) {
      const [a, b, c, d, e, f] = shift;
      const to = this.snapPoint({ x: e, y: f });
      shift = [a, b, c, d, to.x, to.y];
    }
    const groups = new Map<string, string>();
    const fallbackLayer = this.drawableLayer();

    const copies: DocObject[] = [];
    for (const object of source) {
      const layerExists = this.page.layers.some((layer) => layer.id === object.layerId && !layer.locked);
      const layerId = layerExists ? object.layerId : fallbackLayer?.id;
      if (!layerId) continue;
      if (object.groupId && !groups.has(object.groupId)) groups.set(object.groupId, createId("group"));
      copies.push({
        ...object,
        locked: false,
        groupId: object.groupId && groups.get(object.groupId),
        id: createId(object.type),
        layerId,
        transform: multiply(shift, object.transform),
      });
    }
    if (copies.length === 0) return;

    this.history.commit(new AddObjectsCommand(copies));
    this.selection.set(copies.map((copy) => copy.id));
  }

  /** Records pending style edits as one undo step. Safe to call at any time. */
  private flushStyleEdit(): void {
    const edit = this.styleEdit;
    if (!edit) return;
    this.styleEdit = null;
    if (edit.timer) clearTimeout(edit.timer);

    const after = this.page.layers.flatMap((l) => l.objects.filter((o) => edit.before.has(o.id)));
    const before = after.map((o) => edit.before.get(o.id)!);
    if (after.length > 0) this.history.record(new ReplaceObjectsCommand(before, after));
  }

  private viewportMatrix(): DocObject["transform"] {
    const { zoom, panX, panY } = this.viewport.getState();
    return [zoom, 0, 0, zoom, panX, panY];
  }

  private computeSelectionBounds(selected: readonly DocObject[]): Rect | null {
    const frame = computeFrame(selected);
    if (!frame) return null;
    return boundsOfPoints(frameHandlePoints(frame).map((p) => this.viewport.documentToScreen(p)));
  }

  /** Lets the board drift on after a flick, slowing to a stop. */
  private startGlide(): void {
    const now = performance.now();
    const recent = this.trail.filter((step) => now - step.t < 80);
    this.trail = [];
    if (recent.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let vx = recent.reduce((sum, s) => sum + s.dx, 0) / 5;
    let vy = recent.reduce((sum, s) => sum + s.dy, 0) / 5;
    const tick = () => {
      vx *= 0.92;
      vy *= 0.92;
      if (Math.hypot(vx, vy) < 0.3) return void (this.glide = null);
      this.panViewport(vx, vy);
      this.glide = requestAnimationFrame(tick);
    };
    this.glide = requestAnimationFrame(tick);
  }

  private stopGlide(): void {
    if (this.glide !== null) cancelAnimationFrame(this.glide);
    this.glide = null;
  }

  private panViewport(dx: number, dy: number): void {
    this.viewport.panBy(dx, dy);
    this.afterViewportChange();
  }

  private setCursor(cursor: string): void {
    this.cursor = cursor;
    if (this.svg) this.svg.style.cursor = cursor;
  }

  private invalidate(flag: InvalidateFlag): void {
    // Document edits also move selection handles.
    if (flag === "document") this.dirty.overlay = true;
    this.dirty[flag] = true;
    this.scheduleRender();
  }

  private afterViewportChange(): void {
    this.page.viewport = this.viewport.getState();
    this.dirty.viewport = true;
    this.dirty.overlay = true;
    this.refreshSnapshot();
    this.scheduleRender();
  }

  private readonly handleHistoryChange = (): void => {
    this.dirty.viewport = true;
    this.revision += 1;
    this.selection.prune(this.page);
    this.dirty.document = true;
    this.dirty.overlay = true;
    this.refreshSnapshot();
    this.scheduleRender();
  };

  private readonly handleSelectionChange = (): void => {
    if (this.editingShape && !this.selection.has(this.editingShape)) this.editingShape = null;
    this.focus = { corners: [], points: [], edge: null };
    this.dirty.overlay = true;
    this.refreshSnapshot();
    this.scheduleRender();
  };

  private createSnapshot(): EngineState {
    const selected = this.selection.getObjects(this.page);
    const first = selected[0];
    return {
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
      activeTool: this.activeToolId,
      selectMode: this.selectMode,
      selectionCount: this.selection.size,
      activeBrushId: this.activeBrushId,
      brushSettings: { ...this.brushSettings },
      zoom: this.viewport.zoom,
      objectCount: countObjects(this.page),
      gestureActive: this.activeTool.isBusy(),
      selectionBounds: this.computeSelectionBounds(selected),
      selectionStyle: first
        ? {
            width: roundTo(first.style.width * strokeScale(first), 1),
            color: first.style.color,
            fill: selected.find((o) => o.type === "shape")?.style.fill ?? "transparent",
          }
        : null,
      selectionInfo: describeSelection(selected),
      hasClipboard: this.clipboard.length > 0,
      showGrid: this.showGrid,
      snapToGrid: this.snapToGrid,
      shapeSettings: this.shapeSettings,
      textStyle: this.currentTextStyle(),
      textDraft: this.draft && {
        id: this.draft.id,
        text: this.draft.text,
        font: this.draft.font,
        color: this.draft.color,
        matrix: multiply(this.viewportMatrix(), this.draft.transform),
      },
      mathDraft: this.mathDraft && {
        id: this.mathDraft.id,
        latex: this.mathDraft.latex,
        matrix: multiply(this.viewportMatrix(), this.mathDraft.transform),
      },
      contextMenu: this.contextMenu,
      graphCursor: this.plot.cursor,
      eraser: this.eraser,
      shapeEdit: this.shapeEditState(),
      measure: this.measure(selected),
      selectionKey: this.selection.ids().join("|"),
      page: this.pageSize,
      background: this.background,
      font: this.currentTextStyle().font,
      pages: this.pages.map((p) => ({
        id: p.id,
        name: p.name,
        size: p.id === this.page.id ? this.pageSize : p.size,
      })),
      activePageId: this.page.id,
      layers: this.page.layers.map((l) => ({ id: l.id, name: l.name, visible: l.visible, locked: l.locked, count: l.objects.length,
        objects: l.objects.map((o) => ({
          id: o.id, name: o.name ?? defaultName(o), type: o.type, visible: o.visible, locked: o.locked,
          selected: this.selection.has(o.id), grouped: !!o.groupId,
        })),
      })),
      activeLayerId: (this.page.layers.find((l) => l.id === this.activeLayerId) ?? this.page.layers[this.page.layers.length - 1]).id,
      revision: this.revision,
      graphs: this.page.graphs ?? [],
      analyses: this.analyses(),
      mathId: selected.length === 1 && selected[0].type === "math" ? selected[0].id : null,
      clipboardVersion: this.clipboardVersion,
      imageId: selected.length === 1 && selected[0].type === "image" ? selected[0].id : null,
      clip: { page: !!this.pageClip, layer: !!this.layerClip },
      grid: this.grid,
      pan: { x: this.viewport.getState().panX, y: this.viewport.getState().panY },
      pickingColor: this.pick !== null,
      hasLocked: this.page.layers.some((l) => l.objects.some((o) => o.locked)),
    };
  }

  private refreshSnapshot(): void {
    this.snapshot = this.createSnapshot();
    this.notifier.notify();
  }

  private scheduleRender(): void {
    if (!this.mounted || this.frameHandle !== null) return;
    this.frameHandle = requestAnimationFrame(this.flush);
  }

  /** Applies pending changes to the SVG once per animation frame. */
  private readonly flush = (): void => {
    this.frameHandle = null;
    if (!this.mounted) return;

    if (this.dirty.document) {
      // The text being edited is shown by the editor instead.
      const editingId = this.draft?.id ?? this.mathDraft?.id;
      this.renderer.renderPage(
        editingId
          ? { ...this.page, layers: this.page.layers.map((l) => ({ ...l, objects: l.objects.filter((o) => o.id !== editingId) })) }
          : this.page,
      );
      this.dirty.document = false;
    }
    if (this.dirty.viewport) {
      this.renderer.renderViewport(this.viewport.getState());
      this.renderer.renderPageFrame(this.viewport.getState(), this.pageSize);
      this.renderer.renderGrid(this.viewport.getState(), this.showGrid ? this.grid : null);
      this.renderer.renderGraphs(this.page.graphs ?? [], this.analyses(), this.viewport.getState());
      this.dirty.viewport = false;
    }
    if (this.dirty.preview) {
      this.renderer.renderPreview(this.activeTool.getPreview?.() ?? null);
      this.dirty.preview = false;
    }
    if (this.dirty.overlay) {
      this.renderer.renderOverlay(this.activeTool.getOverlay?.() ?? null);
      this.dirty.overlay = false;
    }
  };
}

/** The parts of an equation object that come from typesetting it. */
function mathContent({ latex, markup, viewBox, width, height }: EquationArt) {
  return { latex, markup, viewBox, bounds: { x: 0, y: 0, width, height } };
}

function textBounds(text: string, font: FontSettings) {
  const { width, height } = measureText(text, font);
  return { x: 0, y: 0, width, height };
}

function describeSelection(selected: readonly DocObject[]): SelectionInfo {
  const groups = new Set(selected.map((o) => o.groupId));
  const grouped = selected.length > 1 && groups.size === 1 && !groups.has(undefined);
  const units = new Set(selected.map((o) => o.groupId ?? o.id)).size;
  const locked = selected.length > 0 && selected.every((o) => o.locked);
  return {
    hasText: selected.some((o) => o.type === "text"),
    hasShape: selected.some((o) => o.type === "shape"),
    hasStroke: selected.some((o) => o.type === "stroke"),
    locked,
    grouped,
    canGroup: !grouped && units > 1,
    canAlign: units > 1 && !selected.some((o) => o.locked),
  };
}

function defaultName(object: DocObject): string {
  if (object.type === "math") return "Equation";
  if (object.type === "shape") return SHAPE_SPECS[object.shape].label;
  if (object.type === "text") return object.text.split("\n")[0].slice(0, 28) || "Text";
  return object.type === "image" ? "Image" : "Stroke";
}
