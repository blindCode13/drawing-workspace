export type GridType = "dots" | "horizontal" | "vertical" | "box" | "graph" | "radial" | "triangle" | "isometric";

export interface GridSettings {
  type: GridType;
  /** Spacing in document units; cells always keep their proportions. */
  size: number;
  /** "" follows the theme. */
  color: string;
  /** Respace the grid as the zoom changes, so it stays readable. */
  dynamic: boolean;
  /** Graph grid: a bold line every this many cells. */
  majorEvery: number;
  /** Graph and radial grids: numbered axes. */
  axis: boolean;
}

export const DEFAULT_GRID: GridSettings = {
  type: "box",
  size: 20,
  color: "",
  dynamic: false,
  majorEvery: 5,
  axis: false,
};
