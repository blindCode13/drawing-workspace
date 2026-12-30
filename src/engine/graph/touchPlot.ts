import type { Vec2 } from "../geometry/types";
import type { GraphProbe } from "./probe";

/** A finger that moved less than this (screen px) tapped. */
const TAP = 8;
/** A tap this close (screen px) to the shown point confirms it. */
const CONFIRM = 24;

interface Plotter {
  probe(screen: Vec2): GraphProbe | null;
  /** Where a graph point is on screen. */
  locate(point: GraphProbe): Vec2;
  confirm(point: GraphProbe): void;
}

/**
 * Placing points with a finger. Dragging along a curve reads it, a tap shows a point, and a second
 * tap on that point locks it, so nothing is placed by accident.
 */
export class TouchPlot {
  /** The point being shown, not yet placed. */
  cursor: GraphProbe | null = null;
  private press: { start: Vec2; moved: boolean; before: GraphProbe | null } | null = null;

  constructor(private readonly plotter: Plotter) {}

  get busy(): boolean {
    return this.press !== null;
  }

  /** Returns false when the finger isn't on a curve, leaving the press to the active tool. */
  down(at: Vec2): boolean {
    const hit = this.plotter.probe(at);
    if (!hit) {
      this.cursor = null;
      return false;
    }
    this.press = { start: at, moved: false, before: this.cursor };
    this.cursor = hit;
    return true;
  }

  move(at: Vec2): void {
    if (!this.press) return;
    if (Math.hypot(at.x - this.press.start.x, at.y - this.press.start.y) > TAP) this.press.moved = true;
    // Straying off the curve keeps the last point rather than losing it.
    if (this.press.moved) this.cursor = this.plotter.probe(at) ?? this.cursor;
  }

  up(at: Vec2): void {
    const press = this.press;
    this.press = null;
    if (!press || press.moved || !press.before) return;
    const shown = this.plotter.locate(press.before);
    if (Math.hypot(at.x - shown.x, at.y - shown.y) > CONFIRM) return;
    this.plotter.confirm(press.before);
    this.cursor = null;
  }

  cancel(): void {
    if (this.press) this.cursor = this.press.before;
    this.press = null;
  }

  clear(): void {
    this.press = null;
    this.cursor = null;
  }
}
