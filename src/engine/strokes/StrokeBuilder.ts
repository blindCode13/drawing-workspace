import { clamp, distance } from "../geometry/math";
import type { StrokePoint } from "./types";

export interface StrokeBuilderOptions {
  /** Minimum distance (document units) between accepted points. */
  minDistance: number;
  /** 0 = follow the pointer exactly, towards 1 = heavy smoothing (lag). */
  streamline: number;
}

/** Accumulates raw input into a cleaned, smoothed point list for one stroke. */
export class StrokeBuilder {
  private points: StrokePoint[] = [];
  private lastRaw: StrokePoint | null = null;

  constructor(private readonly options: StrokeBuilderOptions) {}

  begin(raw: StrokePoint): void {
    this.points = [raw];
    this.lastRaw = raw;
  }

  /** Replaces the points, e.g. after a straight segment was added by hand. */
  reset(points: readonly StrokePoint[]): void {
    this.points = [...points];
    this.lastRaw = points[points.length - 1] ?? null;
  }

  /** Returns true if the point list changed. */
  add(raw: StrokePoint): boolean {
    this.lastRaw = raw;
    const previous = this.points[this.points.length - 1];
    if (!previous) {
      this.points.push(raw);
      return true;
    }

    // Exponential smoothing towards the raw pointer position.
    const follow = 1 - clamp(this.options.streamline, 0, 0.95);
    const smoothed: StrokePoint = {
      x: previous.x + (raw.x - previous.x) * follow,
      y: previous.y + (raw.y - previous.y) * follow,
      pressure: raw.pressure,
      time: raw.time,
    };
    if (distance(previous, smoothed) < this.options.minDistance) return false;
    this.points.push(smoothed);
    return true;
  }

  /** Current points, for live previews. Do not mutate. */
  getPoints(): readonly StrokePoint[] {
    return this.points;
  }

  /** Finishes the stroke so it reaches the final pointer position, and returns a copy of the points. */
  end(): StrokePoint[] {
    const last = this.points[this.points.length - 1];
    if (last && this.lastRaw && distance(last, this.lastRaw) > 1e-6) {
      this.points.push(this.lastRaw);
    }
    return [...this.points];
  }
}
