import { clamp } from "../geometry/math";
import type { Vec2 } from "../geometry/types";
import { DEFAULT_VIEWPORT, MAX_ZOOM, MIN_ZOOM, type ViewportState } from "./types";

/**
 * Maps between screen space (pixels relative to the drawing surface) and
 * document space:  screen = document * zoom + pan.
 * The state object is replaced on every change, so identity changes signal updates.
 */
export class Viewport {
  private state: ViewportState;
  private min = MIN_ZOOM;
  private max = MAX_ZOOM;

  constructor(initial: ViewportState = DEFAULT_VIEWPORT) {
    this.state = { ...initial, zoom: clamp(initial.zoom, MIN_ZOOM, MAX_ZOOM) };
  }

  getState(): ViewportState {
    return this.state;
  }

  setState(next: ViewportState): void {
    this.state = { ...next, zoom: clamp(next.zoom, this.min, this.max) };
  }

  get zoom(): number {
    return this.state.zoom;
  }

  screenToDocument(point: Vec2): Vec2 {
    const { panX, panY, zoom } = this.state;
    return { x: (point.x - panX) / zoom, y: (point.y - panY) / zoom };
  }

  documentToScreen(point: Vec2): Vec2 {
    const { panX, panY, zoom } = this.state;
    return { x: point.x * zoom + panX, y: point.y * zoom + panY };
  }

  panBy(dx: number, dy: number): void {
    this.state = { ...this.state, panX: this.state.panX + dx, panY: this.state.panY + dy };
  }

  /** Zooms by a factor while keeping the document point under `anchor` fixed on screen. */
  zoomAt(anchor: Vec2, factor: number): void {
    const before = this.screenToDocument(anchor);
    const zoom = clamp(this.state.zoom * factor, this.min, this.max);
    this.state = {
      zoom,
      panX: anchor.x - before.x * zoom,
      panY: anchor.y - before.y * zoom,
    };
  }

  /** Graph grids with axes allow far deeper zoom than drawing does. */
  setUnlimited(unlimited: boolean, anchor: Vec2): void {
    this.min = unlimited ? 1e-12 : MIN_ZOOM;
    this.max = unlimited ? 1e12 : MAX_ZOOM;
    this.zoomAt(anchor, 1);
  }

  reset(): void {
    this.state = DEFAULT_VIEWPORT;
  }
}
