"use client";

import type { BrushSettings, DrawingEngine, ToolId } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Ellipsis,
  Plus,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { AnchoredPanel } from "./AnchoredPanel";
import { Collapse } from "./Collapse";
import { AddToolMenu, MoreMenu, EraserOptions, PenOptions, ShapeOptions } from "./panels";
import { SHAPE_BY_ID, type ShapeId } from "./shapeCatalog";
import { SmoothScroller } from "./smoothScroll";
import {
  dragPlacement,
  orientationOf,
  panelSide,
  resolvePosition,
  type Box,
  type DragLock,
  type Placement,
  type Side,
} from "./toolbarLayout";
import {
  getToolbarServerSnapshot,
  getToolbarSnapshot,
  missingSingleTools,
  subscribeToolbar,
  toolbarActions,
  type ToolSlot,
} from "./toolbarStore";
import { ToolButton } from "./ToolButton";
import { TOOL_BY_ID } from "./toolCatalog";
import { useElementSize } from "./useElementSize";
import { useIsMobile } from "@/features/layout/useIsMobile";
import { usePresence } from "./usePresence";

/**
 * Press-and-hold time. In edit mode, holding a tool with the left button picks it up. Touch and pen,
 * which have no right button, also hold to pick up the whole bar.
 */
const HOLD_MS = 350;
const HOLD_MOVE_TOLERANCE_PX = 6;
/** How long exit animations keep a popover mounted. */
const EXIT_MS = 160;
/** Near the ends of the tool list, dragging a tool scrolls the list. */
const AUTO_SCROLL_ZONE_PX = 28;
const AUTO_SCROLL_STEP_PX = 14;
/** Length of the animated size change when squishing/expanding or entering edit mode. */
const SIZE_ANIMATION_MS = 380;

/** The tool list shows the eight default tools, then scrolls. */
const LIST_MAX_VERTICAL = "max(120px, min(386px, calc(100dvh - 240px)))";
const PHONE_TOOLS = { vertical: 5, horizontal: 4 };
const LIST_MAX_HORIZONTAL = "max(120px, min(386px, calc(100vw - 260px)))";

function listLimit(vertical: boolean, mobile: boolean, editing: boolean, phoneLength: number | null) {
  // Editing needs room to drag tools around.
  const phone = editing ? "calc(100vw - 110px)" : phoneLength;
  const size = mobile && phone ? phone : vertical ? LIST_MAX_VERTICAL : LIST_MAX_HORIZONTAL;
  if (!vertical) return { maxWidth: size };
  // A phone on its side is too short for all five.
  if (!mobile) return { maxHeight: size };
  return { maxHeight: editing ? "calc(100dvh - 180px)" : `min(${typeof size === "number" ? `${size}px` : size}, calc(100dvh - 150px))` };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

function sameBrush(a: BrushSettings, b: BrushSettings): boolean {
  return (
    a.color === b.color &&
    a.width === b.width &&
    a.opacity === b.opacity &&
    a.streamline === b.streamline &&
    a.kind === b.kind
  );
}

/** Moves `id` to the position currently held by `targetId`, shifting the ones in between. */
function moveBefore(
  order: readonly string[],
  id: string,
  targetId: string,
): string[] {
  const from = order.indexOf(id);
  const to = order.indexOf(targetId);
  if (from === -1 || to === -1 || from === to) return [...order];
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

interface Tip {
  label: string;
  shortcut?: string;
  anchor: Box;
}

/** What the pointer that is currently pressed on the bar is doing. */
interface Gesture {
  mode: "pending" | "bar" | "tool" | "scroll" | "none";
  pointerId: number;
  pointerType: string;
  /** True for the mouse's right button, which moves the whole bar. */
  right: boolean;
  /** Where the press started. */
  x: number;
  y: number;
  /** Last pointer position along the list's axis, for drag-scrolling. */
  lastAlong: number;
  fromList: boolean;
  /** The tool the press started on, if any. */
  slotId: string | null;
  /** What holding still does: pick up the tool (edit mode) or the whole bar (touch/pen). */
  holdAction: "tool" | "bar" | null;
  timer: ReturnType<typeof setTimeout> | null;
}

interface Reorder {
  slotId: string;
  /** Slot ids in their live, previewed order. */
  order: string[];
  /** Pointer position inside the workspace, for the floating drag icon. */
  x: number;
  y: number;
}

function Divider({ vertical }: { vertical: boolean }) {
  return (
    <span
      aria-hidden
      className={
        vertical
          ? "my-1.5 h-px w-7 shrink-0 bg-zinc-200"
          : "mx-1.5 h-8 w-px shrink-0 bg-zinc-200"
      }
    />
  );
}

function IconButton(props: {
  label: string;
  disabled?: boolean;
  active?: boolean;
  onClick: (element: HTMLElement) => void;
  onTip?: (element: Element) => void;
  onTipEnd?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={props.label}
      disabled={props.disabled}
      onClick={(event) => props.onClick(event.currentTarget)}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") props.onTip?.(event.currentTarget);
      }}
      onPointerLeave={props.onTipEnd}
      className={`flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-900 transition-colors duration-150 disabled:cursor-not-allowed disabled:text-zinc-300 ${
        props.active
          ? "bg-zinc-200/80"
          : "hover:bg-zinc-100 disabled:hover:bg-transparent"
      }`}
    >
      {props.children}
    </button>
  );
}

function TipBubble({ tip, side }: { tip: Tip; side: Side }) {
  const { anchor } = tip;
  const gap = 12;
  const centerX = anchor.left + anchor.width / 2;
  const centerY = anchor.top + anchor.height / 2;
  const placement = {
    top: {
      left: centerX,
      top: anchor.top - gap,
      transform: "translate(-50%, -100%)",
    },
    bottom: {
      left: centerX,
      top: anchor.top + anchor.height + gap,
      transform: "translate(-50%, 0)",
    },
    left: {
      left: anchor.left - gap,
      top: centerY,
      transform: "translate(-100%, -50%)",
    },
    right: {
      left: anchor.left + anchor.width + gap,
      top: centerY,
      transform: "translate(0, -50%)",
    },
  }[side];

  return (
    <div
      role="tooltip"
      className="anim-fade-in pointer-events-none absolute z-50 flex items-center gap-2 whitespace-nowrap rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"
      style={placement}
    >
      {tip.label}
      {tip.shortcut && (
        <kbd className="rounded bg-white/15 px-1.5 py-0.5 text-[10px]">
          {tip.shortcut}
        </kbd>
      )}
    </div>
  );
}

/**
 * The toolbar: `tools | undo redo ... expand`.
 * - Right-drag the bar to move it. Near a screen edge it docks, slides along the edge (snapping to the middle),
 *   turns vertical/horizontal to match, and releases when dragged far away.
 * - Left-drag the tool list to scroll it.
 * - "..." > Edit toolbar dims the screen and lets tools be removed, added and dragged to any position.
 * - Clicking the active pen or shape tool again opens its settings.
 */
export function Toolbar({
  engine,
  containerRef,
}: {
  engine: DrawingEngine;
  containerRef: RefObject<HTMLElement | null>;
}) {
  const toolbar = useSyncExternalStore(
    subscribeToolbar,
    getToolbarSnapshot,
    getToolbarServerSnapshot,
  );
  const engineState = useEngineState(engine);
  const area = useElementSize(containerRef);
  const barRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const barSize = useElementSize(barRef);

  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  /** Right button held: the bar can be repositioned. */
  const [armed, setArmed] = useState(false);
  const [dragPlace, setDragPlace] = useState<Placement | null>(null);
  const [settled, setSettled] = useState(false);
  const [animatingSize, setAnimatingSize] = useState(false);
  const [popover, setPopover] = useState<{
    slotId: string;
    anchor: Box;
  } | null>(null);
  const [addAnchor, setAddAnchor] = useState<Box | null>(null);
  const [moreAnchor, setMoreAnchor] = useState<Box | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const [reorder, setReorder] = useState<Reorder | null>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const gesture = useRef<Gesture | null>(null);
  const grab = useRef({ rx: 0.5, ry: 0.5 });
  const latestPlacement = useRef<Placement | null>(null);
  const latestLock = useRef<DragLock | null>(null);
  const latestReorder = useRef<Reorder | null>(null);
  const suppressClick = useRef(false);
  const flip = useRef({
    layoutKey: "",
    offsets: new Map<string, { x: number; y: number }>(),
  });
  const sizeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [scroller] = useState(() => new SmoothScroller());

  // ---- Derived layout ----
  const placement = dragPlace ?? toolbar.placement;
  const vertical = orientationOf(placement) === "vertical";
  const position = resolvePosition(placement, barSize, area);
  const measured = barSize.width > 0 && area.width > 0;
  const side = panelSide(
    placement,
    {
      left: position.x,
      top: position.y,
      width: barSize.width,
      height: barSize.height,
    },
    area,
  );
  const collapsed = toolbar.minimized && !editing;

  const displaySlots: ToolSlot[] = reorder
    ? reorder.order.flatMap(
        (id) => toolbar.slots.find((slot) => slot.id === id) ?? [],
      )
    : toolbar.slots;
  const renderedKey = displaySlots.map((slot) => slot.id).join(",");
  const layoutKey = `${vertical ? "v" : "h"}-${collapsed ? "c" : "x"}-${editing ? "e" : "n"}`;

  // The engine decides which tool is active (shortcuts can change it); find the matching slot.
  const engineTool = engineState.activeTool;
  const activeSlot =
    toolbar.slots.find(
      (slot) => slot.id === toolbar.activeSlotId && slot.toolId === engineTool,
    ) ??
    toolbar.slots.find((slot) => slot.toolId === engineTool) ??
    null;
  const activeId = activeSlot?.id;

  const popoverView = usePresence(popover, EXIT_MS);
  const addView = usePresence(addAnchor, EXIT_MS);
  const moreView = usePresence(moreAnchor, EXIT_MS);
  const editView = usePresence(editing ? true : null, EXIT_MS);
  const mobile = useIsMobile();
  /** On a phone the list shows five tools upright, four lying flat; the rest scroll. */
  const [phoneLength, setPhoneLength] = useState<number | null>(null);
  const popoverSlot = popoverView.value
    ? toolbar.slots.find((slot) => slot.id === popoverView.value?.slotId)
    : undefined;

  // ---- Helpers ----
  /** An element's box in workspace coordinates (the bar's positioned parent is the workspace). */
  const relativeBox = (element: Element): Box => {
    const rect = element.getBoundingClientRect();
    const origin = element
      .closest<HTMLElement>("[data-toolbar-ui]")
      ?.offsetParent?.getBoundingClientRect();
    return {
      left: rect.left - (origin?.left ?? 0),
      top: rect.top - (origin?.top ?? 0),
      width: rect.width,
      height: rect.height,
    };
  };
  const showTip = (element: Element, label: string, shortcut?: string) =>
    setTip({ label, shortcut, anchor: relativeBox(element) });
  const hideTip = () => setTip(null);
  const closePopover = useCallback(() => setPopover(null), []);
  const closeAddMenu = useCallback(() => setAddAnchor(null), []);
  const closeMoreMenu = useCallback(() => setMoreAnchor(null), []);
  const closeFloating = () => {
    setPopover(null);
    setAddAnchor(null);
    setMoreAnchor(null);
    setTip(null);
  };
  /** Position changes caused by the bar changing size must not lag behind it. */
  const flashSize = () => {
    setAnimatingSize(true);
    if (sizeTimer.current) clearTimeout(sizeTimer.current);
    sizeTimer.current = setTimeout(
      () => setAnimatingSize(false),
      SIZE_ANIMATION_MS,
    );
  };

  // ---- Effects ----

  // Each pen carries its own brush: whichever pen slot is active decides the engine's brush.
  const activeBrush =
    activeSlot?.toolId === "pen" ? activeSlot.brush : undefined;
  useEffect(() => {
    if (!activeBrush) return;
    if (!sameBrush(engine.getState().brushSettings, activeBrush))
      engine.setBrushSettings(activeBrush);
  }, [engine, activeBrush]);

  // Each Shape tool holds its own shape.
  const activeShape =
    activeSlot?.toolId === "shape" ? activeSlot.shape : undefined;
  useEffect(() => {
    if (activeShape) engine.setShapeSettings({ shape: activeShape });
  }, [engine, activeShape]);

  // Position animation only starts after the first measurement so the bar doesn't fly in from the corner.
  useEffect(() => {
    if (!measured) return;
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, [measured]);

  // Drive the tool list with the smooth scroller (eased wheel scrolling, momentum for drags).
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    scroller.attach(list, vertical);
    const onWheel = (event: WheelEvent) => {
      const scrollable = vertical
        ? list.scrollHeight > list.clientHeight
        : list.scrollWidth > list.clientWidth;
      if (!scrollable) return;
      const raw =
        vertical || Math.abs(event.deltaY) >= Math.abs(event.deltaX)
          ? event.deltaY
          : event.deltaX;
      if (raw === 0) return;
      event.preventDefault();
      scroller.scrollBy(raw * (event.deltaMode === 1 ? 16 : 1));
    };
    list.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      list.removeEventListener("wheel", onWheel);
      scroller.detach();
    };
  }, [scroller, vertical, layoutKey]);

  // Show a shadow on whichever end of the tool list has more tools hidden beyond it.
  const updateEdges = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const position = vertical ? list.scrollTop : list.scrollLeft;
    const visible = vertical ? list.clientHeight : list.clientWidth;
    const total = vertical ? list.scrollHeight : list.scrollWidth;
    const next = { start: position > 1, end: position + visible < total - 1 };
    setEdges((previous) =>
      previous.start === next.start && previous.end === next.end
        ? previous
        : next,
    );
  }, [vertical]);

  useEffect(() => {
    const list = listRef.current;
    const content = contentRef.current;
    if (!list || !content) return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(list);
    observer.observe(content);
    return () => observer.disconnect();
  }, [updateEdges, layoutKey]);

  // Keep the active tool visible inside the scrolling list, gliding there.
  useEffect(() => {
    const list = listRef.current;
    const content = contentRef.current;
    const item = list
      ?.querySelector<HTMLElement>("[aria-pressed='true']")
      ?.closest<HTMLElement>("[data-slot-id]");
    if (!list || !content || !item) return;
    const itemRect = item.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    const start = vertical
      ? itemRect.top - contentRect.top
      : itemRect.left - contentRect.left;
    const length = vertical ? itemRect.height : itemRect.width;
    const position = vertical ? list.scrollTop : list.scrollLeft;
    const visible = vertical ? list.clientHeight : list.clientWidth;
    if (start < position) scroller.scrollTo(start - 4);
    else if (start + length > position + visible)
      scroller.scrollTo(start + length - visible + 4);
  }, [scroller, activeId, renderedKey, layoutKey, vertical]);

  // When tools change places (live while dragging in edit mode), slide each one to its new spot.
  useLayoutEffect(() => {
    const list = listRef.current;
    const content = contentRef.current;
    if (!list || !content) return;
    const contentRect = content.getBoundingClientRect();
    const next = new Map<string, { x: number; y: number }>();
    const previous = flip.current;
    const comparable = previous.layoutKey === layoutKey;
    list.querySelectorAll<HTMLElement>("[data-slot-id]").forEach((element) => {
      const id = element.dataset.slotId;
      if (!id) return;
      const rect = element.getBoundingClientRect();
      const spot = {
        x: rect.left - contentRect.left,
        y: rect.top - contentRect.top,
      };
      next.set(id, spot);
      const old = previous.offsets.get(id);
      if (
        comparable &&
        old &&
        (Math.abs(old.x - spot.x) > 1 || Math.abs(old.y - spot.y) > 1) &&
        typeof element.animate === "function"
      ) {
        element.animate(
          [
            {
              transform: `translate(${old.x - spot.x}px, ${old.y - spot.y}px)`,
            },
            { transform: "none" },
          ],
          { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
      }
    });
    flip.current = { layoutKey, offsets: next };
  }, [renderedKey, layoutKey]);

  useLayoutEffect(() => {
    const items = contentRef.current?.querySelectorAll<HTMLElement>("[data-slot-id]");
    const last = items?.[Math.min(vertical ? PHONE_TOOLS.vertical : PHONE_TOOLS.horizontal, items.length) - 1];
    const length = last && (vertical ? last.offsetTop + last.offsetHeight : last.offsetLeft + last.offsetWidth);
    setPhoneLength(length || null);
  }, [renderedKey, layoutKey, vertical, mobile]);

  // Escape leaves edit mode.
  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditing(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing]);

  useEffect(
    () => () => {
      if (gesture.current?.timer) clearTimeout(gesture.current.timer);
      if (sizeTimer.current) clearTimeout(sizeTimer.current);
    },
    [],
  );

  // ---- Actions ----
  const handleToolClick = (slot: ToolSlot, element: HTMLElement) => {
    if (editing) return;
    hideTip();
    setAddAnchor(null);
    setMoreAnchor(null);
    if (slot.id === activeId) {
      // Clicking the active tool again toggles its settings, for tools that have any.
      if (!TOOL_BY_ID[slot.toolId].hasOptions) return;
      const anchor = relativeBox(element);
      setPopover((open) =>
        open?.slotId === slot.id ? null : { slotId: slot.id, anchor },
      );
      return;
    }
    toolbarActions.selectSlot(slot.id);
    engine.setTool(slot.toolId);
    setPopover(null);
  };

  const handleRemove = (slot: ToolSlot) => {
    const wasActive = slot.id === activeId;
    const next = toolbarActions.removeSlot(slot.id);
    if (next && wasActive) engine.setTool(next.toolId);
  };

  const handleAddTool = (toolId: ToolId) => {
    toolbarActions.addTool(toolId);
    engine.setTool(toolId);
    setAddAnchor(null);
  };

  const handleAddShape = (shape: ShapeId) => {
    toolbarActions.addTool("shape", shape);
    engine.setTool("shape");
    setAddAnchor(null);
  };

  const enterEdit = () => {
    cancelGesture();
    closeFloating();
    flashSize();
    if (toolbar.minimized) toolbarActions.setMinimized(false);
    setEditing(true);
  };

  const exitEdit = () => {
    cancelGesture();
    closeFloating();
    flashSize();
    setReorder(null);
    latestReorder.current = null;
    setEditing(false);
  };

  const toggleCollapsed = () => {
    closeFloating();
    flashSize();
    toolbarActions.setMinimized(!toolbar.minimized);
  };

  // ---- Pointer gestures on the bar ----
  const cancelGesture = () => {
    if (gesture.current?.timer) clearTimeout(gesture.current.timer);
    gesture.current = null;
  };

  const releaseClickSuppression = () => {
    // The click that follows a drag must not trigger the button under the pointer.
    setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  };

  const capture = (pointerId: number) => {
    try {
      barRef.current?.setPointerCapture(pointerId);
    } catch {
      // Dragging still works while the pointer stays over the bar.
    }
  };

  const beginBarDrag = () => {
    const current = gesture.current;
    const bar = barRef.current;
    if (!current || current.mode !== "pending" || !bar) return;
    if (current.timer) clearTimeout(current.timer);
    current.timer = null;
    const rect = bar.getBoundingClientRect();
    const container = containerRef.current?.getBoundingClientRect();
    grab.current = {
      rx: clamp01((current.x - rect.left) / Math.max(rect.width, 1)),
      ry: clamp01((current.y - rect.top) / Math.max(rect.height, 1)),
    };
    capture(current.pointerId);
    current.mode = "bar";
    suppressClick.current = true;
    latestPlacement.current = getToolbarSnapshot().placement;
    // No edge change until the pointer has travelled a little, so a drag that starts in a corner doesn't flip.
    latestLock.current = {
      x: current.x - (container?.left ?? 0),
      y: current.y - (container?.top ?? 0),
    };
    setDragPlace(latestPlacement.current);
    setDragging(true);
    closeFloating();
  };

  const beginToolDrag = () => {
    const current = gesture.current;
    if (!current || current.mode !== "pending" || !current.slotId) return;
    if (current.timer) clearTimeout(current.timer);
    current.timer = null;
    current.mode = "tool";
    capture(current.pointerId);
    suppressClick.current = true;
    closeFloating();
    const container = containerRef.current?.getBoundingClientRect();
    const start: Reorder = {
      slotId: current.slotId,
      order: getToolbarSnapshot().slots.map((slot) => slot.id),
      x: current.x - (container?.left ?? 0),
      y: current.y - (container?.top ?? 0),
    };
    latestReorder.current = start;
    setReorder(start);
  };

  const canScrollList = () => {
    const list = listRef.current;
    if (!list) return false;
    return vertical
      ? list.scrollHeight > list.clientHeight
      : list.scrollWidth > list.clientWidth;
  };

  const beginScrollDrag = (current: Gesture) => {
    capture(current.pointerId);
    current.mode = "scroll";
    current.lastAlong = vertical ? current.y : current.x;
    suppressClick.current = true;
    closeFloating();
  };

  /** The tool under the pointer (other than the one being dragged), with its box. */
  const slotUnder = (clientX: number, clientY: number, exclude: string) => {
    const list = listRef.current;
    if (!list) return null;
    const bounds = list.getBoundingClientRect();
    if (
      clientX < bounds.left ||
      clientX > bounds.right ||
      clientY < bounds.top ||
      clientY > bounds.bottom
    ) {
      return null;
    }
    for (const element of list.querySelectorAll<HTMLElement>(
      "[data-slot-id]",
    )) {
      const id = element.dataset.slotId;
      if (!id || id === exclude) continue;
      const rect = element.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        return { id, rect };
      }
    }
    return null;
  };

  const autoScrollList = (clientX: number, clientY: number) => {
    const list = listRef.current;
    if (!list) return;
    const bounds = list.getBoundingClientRect();
    const pointer = vertical ? clientY : clientX;
    const start = vertical ? bounds.top : bounds.left;
    const end = vertical ? bounds.bottom : bounds.right;
    const cross = vertical ? clientX : clientY;
    const crossStart = vertical ? bounds.left : bounds.top;
    const crossEnd = vertical ? bounds.right : bounds.bottom;
    if (cross < crossStart || cross > crossEnd) return;
    const delta =
      pointer < start + AUTO_SCROLL_ZONE_PX
        ? -AUTO_SCROLL_STEP_PX
        : pointer > end - AUTO_SCROLL_ZONE_PX
          ? AUTO_SCROLL_STEP_PX
          : 0;
    if (delta !== 0) scroller.dragBy(delta);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const isMouse = event.pointerType === "mouse";
    if (isMouse && event.button !== 0 && event.button !== 2) return;
    cancelGesture();
    const right = isMouse && event.button === 2;
    // Show the positioning outline as soon as the button is down.
    if (right) {
      setArmed(true);
      // Capture straight away, so a quick flick off the bar isn't lost.
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Dragging still works while the pointer stays over the bar.
      }
    }
    const target = event.target instanceof Element ? event.target : null;
    const slotId =
      target?.closest("[data-slot-id]")?.getAttribute("data-slot-id") ?? null;
    // Edit mode: holding a tool with the left button picks it up. Touch/pen elsewhere hold to move the bar.
    const holdAction: Gesture["holdAction"] = right
      ? null
      : editing && slotId
        ? "tool"
        : !isMouse
          ? "bar"
          : null;
    gesture.current = {
      mode: "pending",
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      right,
      x: event.clientX,
      y: event.clientY,
      lastAlong: vertical ? event.clientY : event.clientX,
      fromList: target?.closest("[data-tool-list]") != null,
      slotId,
      holdAction,
      timer: holdAction
        ? setTimeout(
            holdAction === "tool" ? beginToolDrag : beginBarDrag,
            HOLD_MS,
          )
        : null,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const container = containerRef.current?.getBoundingClientRect();

    if (current.mode === "pending") {
      if (
        Math.hypot(event.clientX - current.x, event.clientY - current.y) <=
        // A resting finger wanders more than a mouse.
        (current.pointerType === "touch" ? HOLD_MOVE_TOLERANCE_PX * 2 : HOLD_MOVE_TOLERANCE_PX)
      )
        return;
      if (current.timer) clearTimeout(current.timer);
      current.timer = null;

      if (current.right) {
        beginBarDrag(); // right-drag moves the whole bar
      } else if (current.fromList && canScrollList()) {
        beginScrollDrag(current); // moving before the hold completes scrolls the list
      } else {
        current.mode = "none";
      }
      return;
    }

    if (current.mode === "scroll") {
      const along = vertical ? event.clientY : event.clientX;
      scroller.dragBy(current.lastAlong - along);
      current.lastAlong = along;
      return;
    }

    if (!container) return;
    const pointer = {
      x: event.clientX - container.left,
      y: event.clientY - container.top,
    };

    if (current.mode === "bar") {
      const previous =
        latestPlacement.current ?? getToolbarSnapshot().placement;
      const result = dragPlacement(
        previous,
        pointer,
        grab.current,
        barSize,
        area,
        latestLock.current,
      );
      grab.current = result.grab; // re-anchored when the bar docks or changes edge
      latestPlacement.current = result.placement;
      latestLock.current = result.lock;
      setDragPlace(result.placement);
    } else if (current.mode === "tool" && latestReorder.current) {
      const dragged = latestReorder.current;
      autoScrollList(event.clientX, event.clientY);
      let order = dragged.order;
      const hit = slotUnder(event.clientX, event.clientY, dragged.slotId);
      if (hit) {
        // Move past a neighbour only once the pointer crosses its middle, so items don't flicker back and forth.
        const middle = vertical
          ? hit.rect.top + hit.rect.height / 2
          : hit.rect.left + hit.rect.width / 2;
        const along = vertical ? event.clientY : event.clientX;
        const forward = order.indexOf(dragged.slotId) < order.indexOf(hit.id);
        if (forward ? along > middle : along < middle)
          order = moveBefore(order, dragged.slotId, hit.id);
      }
      const next: Reorder = { ...dragged, order, x: pointer.x, y: pointer.y };
      latestReorder.current = next;
      setReorder(next);
    }
  };

  const endPress = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (current.timer) clearTimeout(current.timer);
    gesture.current = null;
    setArmed(false);

    if (current.mode === "bar") {
      const final = latestPlacement.current;
      latestPlacement.current = null;
      latestLock.current = null;
      if (final) toolbarActions.setPlacement(final);
      setDragPlace(null);
      setDragging(false);
      releaseClickSuppression();
    } else if (current.mode === "tool") {
      const result = latestReorder.current;
      latestReorder.current = null;
      if (event.type === "pointerup" && result)
        toolbarActions.setOrder(result.order);
      setReorder(null);
      releaseClickSuppression();
    } else if (current.mode === "scroll") {
      if (event.type === "pointerup") scroller.release();
      releaseClickSuppression();
    }
  };

  // ---- Rendering ----
  const shadow =
    "pointer-events-none absolute from-zinc-900/10 to-transparent transition-opacity duration-300";

  const toolItem = (slot: ToolSlot, open: boolean) => {
    const def = TOOL_BY_ID[slot.toolId];
    const shape =
      slot.toolId === "shape"
        ? SHAPE_BY_ID[slot.shape ?? "rectangle"]
        : undefined;
    const penColor =
      slot.toolId === "pen"
        ? (slot.brush?.color ?? engineState.brushSettings.color)
        : undefined;
    return (
      <ToolButton
        key={slot.id}
        slotId={slot.id}
        label={shape ? shape.label : def.label}
        Icon={shape ? shape.Icon : def.Icon}
        active={slot.id === activeId}
        vertical={vertical}
        open={open}
        editing={editing}
        hasOptions={def.hasOptions}
        colorLine={penColor}
        placeholder={reorder?.slotId === slot.id}
        canRemove={toolbar.slots.length > 1}
        onClick={(element) => handleToolClick(slot, element)}
        onRemove={() => handleRemove(slot)}
        onTip={(element) =>
          showTip(element, shape ? shape.label : def.label, def.shortcut)
        }
        onTipEnd={hideTip}
      />
    );
  };

  const dragged = reorder
    ? toolbar.slots.find((slot) => slot.id === reorder.slotId)
    : undefined;
  const draggedShape =
    dragged?.toolId === "shape"
      ? SHAPE_BY_ID[dragged.shape ?? "rectangle"]
      : undefined;
  const DraggedIcon = dragged
    ? draggedShape
      ? draggedShape.Icon
      : TOOL_BY_ID[dragged.toolId].Icon
    : null;

  const CollapseIcon = vertical
    ? collapsed
      ? ChevronDown
      : ChevronUp
    : collapsed
      ? ChevronRight
      : ChevronLeft;

  return (
    <>
      {/* Edit mode: dim everything except the toolbar so nothing is touched by accident. */}
      {editView.value && (
        <>
          <div
            className={`absolute inset-0 z-20 bg-zinc-900/40 ${editView.closing ? "anim-fade-out" : "anim-fade-in"}`}
            onContextMenu={(event) => event.preventDefault()}
          />
          <div
            className={`pointer-events-none absolute left-1/2 z-30 w-max max-w-[92vw] -translate-x-1/2 text-center rounded-2xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-lg ${
              side === "bottom" ? "bottom-5" : "top-5"
            } ${editView.closing ? "anim-fade-out" : "anim-fade-in"}`}
          >
            Editing toolbar · hold and drag a tool to move it · ✕ removes · +
            adds
          </div>
        </>
      )}

      <div
        ref={barRef}
        data-toolbar-ui
        data-toolbar-bar
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPress}
        onPointerCancel={endPress}
        onContextMenu={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (suppressClick.current) {
            event.stopPropagation();
            event.preventDefault();
          }
        }}
        className={`absolute z-30 touch-none select-none [-webkit-touch-callout:none] [&_*]:touch-none ${dragging || reorder ? "cursor-grabbing" : ""}`}
        style={{
          left: position.x,
          top: position.y,
          visibility: measured ? "visible" : "hidden",
          transition:
            !settled || animatingSize
              ? "none"
              : dragging
                ? "none"
                : "left 260ms cubic-bezier(0.2, 0.8, 0.2, 1), top 260ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        <div
          key={`${vertical}-${editing}`}
          className={`anim-bar-pop flex items-center rounded-2xl border bg-white px-1.5 py-1.75 shadow-[0_2px_12px_rgba(0,0,0,0.09)] transition-[border-color,box-shadow] duration-150 ${
            vertical ? "flex-col" : "flex-row"
          } ${dragging || armed ? "border-zinc-500 ring-2 ring-zinc-500" : "border-zinc-200/90"}`}
        >
          {/* Tools */}
          <div className="relative min-h-0 min-w-0 overflow-hidden rounded-xl">
            <div
              ref={listRef}
              data-tool-list
              onScroll={updateEdges}
              className={`flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                vertical
                  ? "overflow-y-auto overflow-x-hidden"
                  : "overflow-x-auto overflow-y-hidden"
              }`}
              style={listLimit(vertical, mobile, editing, collapsed ? null : phoneLength)}
            >
              <div
                ref={contentRef}
                className={`relative flex gap-1.5 ${vertical ? "flex-col" : "flex-row"}`}
              >
                {displaySlots.map((slot) =>
                  toolItem(slot, !collapsed || slot.id === activeId),
                )}
                {collapsed &&
                  !activeSlot &&
                  toolItem({ id: "virtual", toolId: engineTool }, true)}
                {editing && (
                  <IconButton
                    label="Add tool"
                    active={addAnchor !== null}
                    onClick={(element) => {
                      const anchor = relativeBox(element);
                      setAddAnchor((open) => (open ? null : anchor));
                    }}
                    onTip={(element) => showTip(element, "Add tool")}
                    onTipEnd={hideTip}
                  >
                    <Plus size={21} strokeWidth={1.8} />
                  </IconButton>
                )}
              </div>
            </div>
            {/* Inner shadows: only on a side that has more tools hidden beyond it. */}
            <div
              aria-hidden
              className={`${shadow} ${
                vertical
                  ? "inset-x-0 top-0 h-6 bg-gradient-to-b"
                  : "inset-y-0 left-0 w-6 bg-gradient-to-r"
              } ${edges.start ? "opacity-100" : "opacity-0"}`}
            />
            <div
              aria-hidden
              className={`${shadow} ${
                vertical
                  ? "inset-x-0 bottom-0 h-6 bg-gradient-to-t"
                  : "inset-y-0 right-0 w-6 bg-gradient-to-l"
              } ${edges.end ? "opacity-100" : "opacity-0"}`}
            />
          </div>

          {editing ? (
            <>
              <Divider vertical={vertical} />
              <button
                type="button"
                tabIndex={-1}
                aria-label="Done editing"
                onClick={exitEdit}
                className={`flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 text-sm font-medium text-white transition-colors hover:bg-zinc-700 ${
                  vertical ? "w-9" : "px-3"
                }`}
              >
                <Check size={18} strokeWidth={2.2} />
                {!vertical && "Done"}
              </button>
            </>
          ) : (
            <>
              {/* Undo / redo / more: hidden when the bar is squished. */}
              <Collapse open={!collapsed} vertical={vertical}>
                <div
                  className={`flex items-center ${vertical ? "flex-col" : "flex-row"}`}
                >
                  <Divider vertical={vertical} />
                  <IconButton
                    label="More"
                    active={moreAnchor !== null}
                    onClick={(element) => {
                      hideTip();
                      setPopover(null);
                      setAddAnchor(null);
                      const anchor = relativeBox(element);
                      setMoreAnchor((open) => (open ? null : anchor));
                    }}
                    onTip={(element) => showTip(element, "More")}
                    onTipEnd={hideTip}
                  >
                    <Ellipsis size={21} strokeWidth={1.8} />
                  </IconButton>
                </div>
              </Collapse>
              <IconButton
                label={collapsed ? "Expand toolbar" : "Collapse toolbar"}
                onClick={toggleCollapsed}
                onTip={(element) =>
                  showTip(
                    element,
                    collapsed ? "Expand toolbar" : "Collapse toolbar",
                  )
                }
                onTipEnd={hideTip}
              >
                <CollapseIcon size={21} strokeWidth={1.8} />
              </IconButton>
            </>
          )}
        </div>
      </div>

      {/* The tool being dragged to a new place. */}
      {reorder && DraggedIcon && (
        <div
          className="pointer-events-none absolute z-50 flex h-10 w-10 items-center justify-center rounded-lg bg-white text-zinc-900 shadow-xl ring-1 ring-zinc-300"
          style={{
            left: reorder.x - 20,
            top: reorder.y - 20,
            transform: "scale(1.1) rotate(-3deg)",
          }}
        >
          <DraggedIcon size={20} strokeWidth={1.8} />
        </div>
      )}

      {tip &&
        !popover &&
        !addAnchor &&
        !moreAnchor &&
        !dragging &&
        !reorder && <TipBubble tip={tip} side={side} />}

      {popoverView.value && popoverSlot && (
        <AnchoredPanel
          key={popoverSlot.id}
          anchor={popoverView.value.anchor}
          side={side}
          area={area}
          closing={popoverView.closing}
          onClose={closePopover}
        >
          {popoverSlot.toolId === "pen" && popoverSlot.brush && (
            <PenOptions
              engine={engine}
              brush={popoverSlot.brush}
              onChange={(change) =>
                toolbarActions.updateSlotBrush(popoverSlot.id, change)
              }
            />
          )}
          {popoverSlot.toolId === "eraser" && <EraserOptions engine={engine} />}
          {popoverSlot.toolId === "shape" && (
            <ShapeOptions
              engine={engine}
              value={popoverSlot.shape ?? "rectangle"}
              onSelect={(shape) =>
                toolbarActions.setSlotShape(popoverSlot.id, shape)
              }
            />
          )}
        </AnchoredPanel>
      )}

      {moreView.value && (
        <AnchoredPanel
          anchor={moreView.value}
          side={side}
          area={area}
          closing={moreView.closing}
          onClose={closeMoreMenu}
        >
          <MoreMenu onEdit={enterEdit} />
        </AnchoredPanel>
      )}

      {addView.value && (
        <AnchoredPanel
          anchor={addView.value}
          side={side}
          area={area}
          closing={addView.closing}
          onClose={closeAddMenu}
        >
          <AddToolMenu
            missing={missingSingleTools(toolbar.slots)}
            onAddTool={handleAddTool}
            onAddShape={handleAddShape}
          />
        </AnchoredPanel>
      )}
    </>
  );
}
