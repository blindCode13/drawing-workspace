import { DEFAULT_BRUSH_SETTINGS, type BrushSettings, type ToolId } from "@/engine";
import { DEFAULT_SHAPE, isShapeId, type ShapeId } from "./shapeCatalog";
import { TOOL_BY_ID, TOOL_CATALOG } from "./toolCatalog";
import type { Placement } from "./toolbarLayout";

export interface ToolSlot {
  id: string;
  toolId: ToolId;
  /** Pen slots each carry their own brush, so two pens can be two different colors. */
  brush?: BrushSettings;
  /** Shape slots each hold one shape. */
  shape?: ShapeId;
}

export interface ToolbarState {
  slots: ToolSlot[];
  /** The slot the user last clicked. The engine's active tool has the final say (see Toolbar). */
  activeSlotId: string;
  /** Squished: only the active tool and the expand button are shown. */
  minimized: boolean;
  placement: Placement;
}

const STORAGE_KEY = "drawing-workplace.toolbar.v2";
/** The previous layout format. Only its position is carried over. */
const LEGACY_KEY = "drawing-workplace.toolbar.v1";

const DEFAULT_TOOLS: readonly ToolId[] = ["select", "pen", "eraser", "lasso", "hand", "text", "equation", "shape"];
/** Tools that existed before saved bars started listing the tools they know about. */
const ORIGINAL_TOOLS: readonly ToolId[] = ["select", "pen", "eraser", "lasso", "hand", "text", "shape"];
const DEFAULT_PLACEMENT: Placement = { mode: "docked", edge: "bottom", offset: 0.5 };

function createSlot(id: string, toolId: ToolId, extras?: { brush?: BrushSettings; shape?: ShapeId }): ToolSlot {
  if (toolId === "pen") return { id, toolId, brush: { ...(extras?.brush ?? DEFAULT_BRUSH_SETTINGS) } };
  if (toolId === "shape") return { id, toolId, shape: extras?.shape ?? DEFAULT_SHAPE };
  return { id, toolId };
}

function isBrush(value: unknown): value is BrushSettings {
  if (!value || typeof value !== "object") return false;
  const b = value as Record<string, unknown>;
  return (
    typeof b.color === "string" &&
    typeof b.width === "number" &&
    typeof b.opacity === "number" &&
    typeof b.streamline === "number"
  );
}

function isPlacement(value: unknown): value is Placement {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  if (p.mode === "docked") {
    return ["left", "right", "top", "bottom"].includes(p.edge as string) && typeof p.offset === "number";
  }
  if (p.mode === "free") {
    return (
      typeof p.x === "number" &&
      typeof p.y === "number" &&
      (p.orientation === "horizontal" || p.orientation === "vertical")
    );
  }
  return false;
}

function createDefaultState(placement: Placement = DEFAULT_PLACEMENT): ToolbarState {
  const slots = DEFAULT_TOOLS.map((toolId) => createSlot(`slot-${toolId}`, toolId));
  return { slots, activeSlotId: "slot-pen", minimized: false, placement };
}

/** Used for server rendering and as the fallback when nothing valid is stored. */
const DEFAULT_STATE = createDefaultState();

function readJson(key: string): Record<string, unknown> | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function loadState(): ToolbarState {
  if (typeof window === "undefined") return DEFAULT_STATE;

  const data = readJson(STORAGE_KEY);
  if (!data) {
    // First run of this layout format: keep wherever the user had put the bar.
    const legacy = readJson(LEGACY_KEY);
    return legacy && isPlacement(legacy.placement) ? createDefaultState(legacy.placement) : DEFAULT_STATE;
  }

  const seen = new Set<ToolId>();
  const slots: ToolSlot[] = [];
  if (Array.isArray(data.slots)) {
    for (const raw of data.slots as Partial<ToolSlot>[]) {
      if (!raw || typeof raw.id !== "string" || !(raw.toolId && raw.toolId in TOOL_BY_ID)) continue;
      const definition = TOOL_BY_ID[raw.toolId];
      // Selection, Eraser, Lasso, Hand and Text can only appear once.
      if (!definition.multiple && seen.has(raw.toolId)) continue;
      seen.add(raw.toolId);
      slots.push(
        createSlot(raw.id, raw.toolId, {
          brush: isBrush(raw.brush) ? raw.brush : undefined,
          shape: isShapeId(raw.shape) ? raw.shape : undefined,
        }),
      );
    }
  }
  if (slots.length === 0) return DEFAULT_STATE;

  // A tool added by an update joins a saved bar once, after its neighbour. Removing it sticks.
  const known = Array.isArray(data.known) ? (data.known as ToolId[]) : ORIGINAL_TOOLS;
  for (const toolId of DEFAULT_TOOLS) {
    if (known.includes(toolId) || seen.has(toolId)) continue;
    const before = slots.findIndex((slot) => slot.toolId === DEFAULT_TOOLS[DEFAULT_TOOLS.indexOf(toolId) - 1]);
    slots.splice(before < 0 ? slots.length : before + 1, 0, createSlot(`slot-${toolId}`, toolId));
  }

  const preferred = slots.find((slot) => slot.toolId === "pen") ?? slots[0];
  return {
    slots,
    activeSlotId: preferred.id,
    minimized: data.minimized === true,
    placement: isPlacement(data.placement) ? data.placement : DEFAULT_PLACEMENT,
  };
}

function saveState(state: ToolbarState): void {
  try {
    // The active slot is not persisted: the engine always starts on the pen.
    const { slots, minimized, placement } = state;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ slots, minimized, placement, known: DEFAULT_TOOLS }));
  } catch {
    // Storage can be unavailable (private mode, quota); the toolbar still works for this session.
  }
}

let current: ToolbarState | null = null;
const listeners = new Set<() => void>();

function commit(next: ToolbarState, persist = true): void {
  current = next;
  if (persist) saveState(next);
  for (const listener of [...listeners]) listener();
}

export const subscribeToolbar = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getToolbarSnapshot = (): ToolbarState => {
  current ??= loadState();
  return current;
};

export const getToolbarServerSnapshot = (): ToolbarState => DEFAULT_STATE;

let slotCounter = 0;
const newSlotId = () => `slot-${Date.now().toString(36)}-${(slotCounter++).toString(36)}`;

/** Tools that can only live on the bar once and are currently missing from it. */
export function missingSingleTools(slots: readonly ToolSlot[]): ToolId[] {
  const present = new Set(slots.map((slot) => slot.toolId));
  return TOOL_CATALOG.filter((tool) => !tool.multiple && !present.has(tool.id)).map((tool) => tool.id);
}

export const toolbarActions = {
  setPlacement(placement: Placement): void {
    commit({ ...getToolbarSnapshot(), placement });
  },

  setMinimized(minimized: boolean): void {
    commit({ ...getToolbarSnapshot(), minimized });
  },

  selectSlot(slotId: string): void {
    const state = getToolbarSnapshot();
    if (!state.slots.some((slot) => slot.id === slotId)) return;
    commit({ ...state, activeSlotId: slotId }, false);
  },

  /**
   * Appends a tool to the bar and makes its slot the active one. A single-instance tool that is already
   * on the bar is not added again; its existing slot is returned.
   */
  addTool(toolId: ToolId, shape?: ShapeId): ToolSlot {
    const state = getToolbarSnapshot();
    if (!TOOL_BY_ID[toolId].multiple) {
      const existing = state.slots.find((slot) => slot.toolId === toolId);
      if (existing) {
        commit({ ...state, activeSlotId: existing.id }, false);
        return existing;
      }
    }
    const slot = createSlot(newSlotId(), toolId, { shape });
    commit({ ...state, slots: [...state.slots, slot], activeSlotId: slot.id });
    return slot;
  },

  /** Removes a slot (the bar always keeps at least one). Returns the slot that takes over, or null if refused. */
  removeSlot(slotId: string): ToolSlot | null {
    const state = getToolbarSnapshot();
    const index = state.slots.findIndex((slot) => slot.id === slotId);
    if (index === -1 || state.slots.length <= 1) return null;
    const slots = state.slots.filter((slot) => slot.id !== slotId);
    const neighbor = slots[Math.min(index, slots.length - 1)];
    commit({ ...state, slots, activeSlotId: state.activeSlotId === slotId ? neighbor.id : state.activeSlotId });
    return neighbor;
  },

  /** Puts the slots in a new order (the ids must be exactly the current slots). */
  setOrder(ids: readonly string[]): void {
    const state = getToolbarSnapshot();
    if (ids.length !== state.slots.length) return;
    const byId = new Map(state.slots.map((slot) => [slot.id, slot]));
    const slots = ids.map((id) => byId.get(id));
    if (slots.some((slot) => !slot)) return;
    commit({ ...state, slots: slots as ToolSlot[] });
  },

  /** Changes a pen slot's own brush (color, width, ...). */
  updateSlotBrush(slotId: string, change: Partial<BrushSettings>): void {
    const state = getToolbarSnapshot();
    commit({
      ...state,
      slots: state.slots.map((slot) =>
        slot.id === slotId && slot.brush ? { ...slot, brush: { ...slot.brush, ...change } } : slot,
      ),
    });
  },

  /** Chooses which shape a Shape slot draws. */
  setSlotShape(slotId: string, shape: ShapeId): void {
    const state = getToolbarSnapshot();
    commit({
      ...state,
      slots: state.slots.map((slot) => (slot.id === slotId && slot.toolId === "shape" ? { ...slot, shape } : slot)),
    });
  },
};
