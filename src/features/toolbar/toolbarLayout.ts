// Pure layout logic for the rectangular toolbar: docking, orientation, sliding and popover placement.

export type Edge = "left" | "right" | "top" | "bottom";
export type Side = "left" | "right" | "top" | "bottom";
export type Orientation = "horizontal" | "vertical";

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Where the toolbar lives.
 * - free: floating anywhere; keeps its last orientation.
 * - docked: stuck to a screen edge, sliding along it. `offset` is the bar's center along the edge (0..1).
 */
export type Placement =
  | { mode: "free"; x: number; y: number; orientation: Orientation }
  | { mode: "docked"; edge: Edge; offset: number };

/** Gap between a docked bar and the screen edge. */
export const EDGE_MARGIN = 12;
/** The bar's own edge this close to a screen edge docks it (measured on the bar, not the pointer). */
export const DOCK_THRESHOLD = 28;
/** A docked bar only detaches once the bar would be this far from its edge (larger than DOCK to avoid flicker). */
export const UNDOCK_THRESHOLD = 90;
/**
 * While docked, the bar only moves to a different edge when the POINTER itself is pushed against that edge.
 * Merely sliding the bar into a corner is a "hit" and it holds its place; pushing the pointer on into the
 * neighbouring edge is the deliberate second hit that changes it.
 */
export const HOP_POINTER_ZONE = 14;
/** After the bar changes edge, the pointer must travel this far before it may change edge again (stops corner flip-flopping). */
export const HOP_LOCK_DISTANCE = 64;
/** Half-width of the zone around an edge's middle where the bar snaps to the center: a generous 14% of the edge. */
export const centerSnapDistance = (edgeLength: number): number => clamp(edgeLength * 0.14, 140, 260);
/** Past the snap zone the magnet lets go gradually over this distance, so the bar never jumps. */
export const centerReleaseDistance = (edgeLength: number): number => centerSnapDistance(edgeLength) * 0.8;

/** Space between a tool button and the popover that opens from it. */
export const PANEL_GAP = 18;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function orientationOf(placement: Placement): Orientation {
  if (placement.mode === "free") return placement.orientation;
  return placement.edge === "left" || placement.edge === "right" ? "vertical" : "horizontal";
}

function orientationForEdge(edge: Edge): Orientation {
  return edge === "left" || edge === "right" ? "vertical" : "horizontal";
}

/** Top-left position of the bar in the container, always kept fully on screen. */
export function resolvePosition(placement: Placement, bar: Size, area: Size): Point {
  const maxLeft = Math.max(0, area.width - bar.width);
  const maxTop = Math.max(0, area.height - bar.height);

  if (placement.mode === "free") {
    return { x: clamp(placement.x, 0, maxLeft), y: clamp(placement.y, 0, maxTop) };
  }

  const alongX = clamp(placement.offset * area.width - bar.width / 2, EDGE_MARGIN, Math.max(EDGE_MARGIN, area.width - bar.width - EDGE_MARGIN));
  const alongY = clamp(placement.offset * area.height - bar.height / 2, EDGE_MARGIN, Math.max(EDGE_MARGIN, area.height - bar.height - EDGE_MARGIN));

  switch (placement.edge) {
    case "left":
      return { x: EDGE_MARGIN, y: alongY };
    case "right":
      return { x: Math.max(0, area.width - bar.width - EDGE_MARGIN), y: alongY };
    case "top":
      return { x: alongX, y: EDGE_MARGIN };
    case "bottom":
      return { x: alongX, y: Math.max(0, area.height - bar.height - EDGE_MARGIN) };
  }
}

/** The bar's size once rotated to match an edge (width and height swap when the orientation flips). */
function sizeFor(edge: Edge, current: Orientation, bar: Size): Size {
  return orientationForEdge(edge) === current ? bar : { width: bar.height, height: bar.width };
}

const EDGES: readonly Edge[] = ["left", "right", "top", "bottom"];

/**
 * Along-edge center for a bar of `length` on an edge of `edgeLength`.
 * Near the middle it snaps to the exact center. Beyond the snap zone the magnet releases gradually:
 * the bar trails the pointer by the snap distance at first, then catches up smoothly (no jump).
 */
function snapToCenter(center: number, length: number, edgeLength: number): number {
  const middle = edgeLength / 2;
  const delta = center - middle;
  const distance = Math.abs(delta);
  const snap = centerSnapDistance(edgeLength);
  let eased = middle;
  if (distance > snap) {
    const t = clamp((distance - snap) / centerReleaseDistance(edgeLength), 0, 1);
    const lag = snap * (1 - t * t * (3 - 2 * t));
    eased = middle + Math.sign(delta) * (distance - lag);
  }
  const min = EDGE_MARGIN + length / 2;
  const max = edgeLength - EDGE_MARGIN - length / 2;
  return max >= min ? clamp(eased, min, max) : middle;
}

function dockedAt(edge: Edge, center: number, bar: Size, area: Size): Placement {
  const horizontalEdge = edge === "top" || edge === "bottom";
  const edgeLength = horizontalEdge ? area.width : area.height;
  const length = horizontalEdge ? bar.width : bar.height;
  return { mode: "docked", edge, offset: edgeLength > 0 ? snapToCenter(center, length, edgeLength) / edgeLength : 0.5 };
}

/** Where the pointer was when the bar last changed edge. */
export interface DragLock {
  x: number;
  y: number;
}

export interface DragResult {
  placement: Placement;
  lock: DragLock | null;
  /** The grab point to use from now on. It is re-anchored whenever the bar docks or changes edge. */
  grab: { rx: number; ry: number };
}

/**
 * After the bar docks, the pointer is usually not where the docked bar is (it may be hundreds of pixels away).
 * Re-anchor the grab so the pointer-driven position matches the docked bar: it then stays put until the user
 * really drags away from the edge, instead of instantly letting go.
 */
function reanchorGrab(
  placement: Extract<Placement, { mode: "docked" }>,
  size: Size,
  pointer: Point,
  grab: { rx: number; ry: number },
  orientationChanged: boolean,
  area: Size,
): { rx: number; ry: number } {
  const position = resolvePosition(placement, size, area);
  const horizontalEdge = placement.edge === "top" || placement.edge === "bottom";
  const cross = horizontalEdge ? (pointer.y - position.y) / size.height : (pointer.x - position.x) / size.width;
  // Along the edge the grabbed point is kept, unless the bar turned: then the middle follows the pointer.
  const along = orientationChanged ? 0.5 : horizontalEdge ? grab.rx : grab.ry;
  return horizontalEdge ? { rx: along, ry: cross } : { rx: cross, ry: along };
}

/**
 * Next placement while dragging.
 * `grab` is where inside the bar the user grabbed it (0..1 on each axis), so it doesn't jump under the pointer.
 * Docking from free space is decided by where the BAR would be (it follows the pointer), not by the pointer.
 * `lock` remembers the last edge change so corners cannot flip the bar back and forth.
 */
export function dragPlacement(
  previous: Placement,
  pointer: Point,
  grab: { rx: number; ry: number },
  bar: Size,
  area: Size,
  lock: DragLock | null = null,
): DragResult {
  const orientation = orientationOf(previous);

  // Where the bar would sit if it simply followed the pointer.
  const left = pointer.x - grab.rx * bar.width;
  const top = pointer.y - grab.ry * bar.height;
  const gaps: Record<Edge, number> = {
    left,
    right: area.width - (left + bar.width),
    top,
    bottom: area.height - (top + bar.height),
  };
  // A phone leaves a horizontal bar little room to move sideways, so there only the finger itself
  // reaching a side edge stands the bar up.
  if (area.width < 640 && orientation === "horizontal") {
    gaps.left = pointer.x;
    gaps.right = area.width - pointer.x;
  }
  const centerX = left + bar.width / 2;
  const centerY = top + bar.height / 2;
  const centerFor = (edge: Edge) => (edge === "top" || edge === "bottom" ? centerX : centerY);
  const here: DragLock = { x: pointer.x, y: pointer.y };

  const dockTo = (edge: Edge): DragResult => {
    const size = sizeFor(edge, orientation, bar);
    const placement = dockedAt(edge, centerFor(edge), size, area) as Extract<Placement, { mode: "docked" }>;
    const turned = orientationForEdge(edge) !== orientation;
    return { placement, lock: here, grab: reanchorGrab(placement, size, pointer, grab, turned, area) };
  };

  if (previous.mode === "docked") {
    const pointerGaps: Record<Edge, number> = {
      left: pointer.x,
      right: area.width - pointer.x,
      top: pointer.y,
      bottom: area.height - pointer.y,
    };
    const travelled = lock === null || Math.hypot(pointer.x - lock.x, pointer.y - lock.y) >= HOP_LOCK_DISTANCE;
    if (travelled) {
      let hop: Edge | null = null;
      for (const edge of EDGES) {
        if (edge === previous.edge || pointerGaps[edge] > HOP_POINTER_ZONE) continue;
        if (hop === null || pointerGaps[edge] < pointerGaps[hop]) hop = edge;
      }
      if (hop) return dockTo(hop);
    }
    if (gaps[previous.edge] <= UNDOCK_THRESHOLD) {
      return { placement: dockedAt(previous.edge, centerFor(previous.edge), bar, area), lock, grab };
    }
  } else {
    let edge: Edge | null = null;
    for (const candidate of EDGES) {
      if (gaps[candidate] <= DOCK_THRESHOLD && (edge === null || gaps[candidate] < gaps[edge])) edge = candidate;
    }
    if (edge) return dockTo(edge);
  }

  return {
    placement: {
      mode: "free",
      orientation,
      x: clamp(left, 0, Math.max(0, area.width - bar.width)),
      y: clamp(top, 0, Math.max(0, area.height - bar.height)),
    },
    lock: null,
    grab,
  };
}

/** Which side of the bar popovers and tooltips should open on: always towards the screen's middle. */
export function panelSide(placement: Placement, bar: Box, area: Size): Side {
  if (placement.mode === "docked") {
    return { left: "right", right: "left", top: "bottom", bottom: "top" }[placement.edge] as Side;
  }
  if (placement.orientation === "horizontal") {
    return bar.top + bar.height / 2 > area.height / 2 ? "top" : "bottom";
  }
  return bar.left + bar.width / 2 > area.width / 2 ? "left" : "right";
}

/** Top-left for a panel next to an anchor box, flipped if it doesn't fit and clamped inside the area. */
export function placePanel(anchor: Box, panel: Size, area: Size, side: Side, gap = PANEL_GAP, margin = 8): Point {
  const fits = (s: Side): boolean => {
    switch (s) {
      case "top":
        return anchor.top - gap - panel.height >= margin;
      case "bottom":
        return anchor.top + anchor.height + gap + panel.height <= area.height - margin;
      case "left":
        return anchor.left - gap - panel.width >= margin;
      case "right":
        return anchor.left + anchor.width + gap + panel.width <= area.width - margin;
    }
  };
  const opposite: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };
  const chosen = fits(side) || !fits(opposite[side]) ? side : opposite[side];

  let x: number;
  let y: number;
  switch (chosen) {
    case "top":
      x = anchor.left + anchor.width / 2 - panel.width / 2;
      y = anchor.top - gap - panel.height;
      break;
    case "bottom":
      x = anchor.left + anchor.width / 2 - panel.width / 2;
      y = anchor.top + anchor.height + gap;
      break;
    case "left":
      x = anchor.left - gap - panel.width;
      y = anchor.top + anchor.height / 2 - panel.height / 2;
      break;
    case "right":
      x = anchor.left + anchor.width + gap;
      y = anchor.top + anchor.height / 2 - panel.height / 2;
      break;
  }
  return {
    x: clamp(x, margin, Math.max(margin, area.width - panel.width - margin)),
    y: clamp(y, margin, Math.max(margin, area.height - panel.height - margin)),
  };
}
