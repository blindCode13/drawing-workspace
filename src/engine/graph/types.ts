/** One line of the equation list. */
export interface GraphExpression {
  id: string;
  /** As typed, in LaTeX. */
  latex: string;
  color: string;
  /** Drawn on the graph. */
  plotted: boolean;
  /** Turn and shift applied to the curve. */
  move?: GraphMove;
  /** The equation before it was dragged into its present form. */
  origin?: string;
  /** Reshaping by dragged points: a polynomial added to the base equation. */
  bend?: { base: string; c: number[] };
  /** Showing move and rotate handles. */
  editing?: boolean;
  /** Optional window the curve is cut to, in graph units. */
  limits: GraphLimits;
  /** Points the user has locked, in graph units. */
  pins: { x: number; y: number }[];
}

export interface GraphMove { x: number; y: number; deg: number }

export interface GraphLimits {
  xMin?: number;
  xMax?: number;
  yMin?: number;
  yMax?: number;
}

/** Board units per graph unit: at 100% zoom, 1 on the axis is 100 px. */
export const GRAPH_UNIT = 100;

export const GRAPH_COLORS = ["#dc2626", "#2563eb", "#16a34a", "#7c3aed", "#ea580c", "#0d9488"];
