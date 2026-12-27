import type { Rect, Vec2 } from "../geometry/types";
import type { ShapeKind, ShapeObject, ShapeParams } from "./types";

export interface SubPath {
  points: Vec2[];
  closed: boolean;
}

type Family = "polygon" | "mesh" | "line" | "curve";

interface ShapeSpec {
  label: string;
  family: Family;
  /** Vertices in a 1 × 1 box (polygon, mesh and line families). */
  verts?: (params: ShapeParams) => number[][];
  /** Faces as vertex indices; one face through all vertices when omitted. */
  faces?: number[][];
  /** Extra adjustable values. */
  controls?: (keyof ShapeParams)[];
  defaults?: ShapeParams;
}

const TAU = Math.PI * 2;

/** Regular polygon or star, stretched to fill the unit box. */
function radial(count: number, inner = 1): number[][] {
  const raw = Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / count;
    const r = i % 2 ? inner : 1;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const min = [0, 1].map((k) => Math.min(...raw.map((p) => p[k])));
  const max = [0, 1].map((k) => Math.max(...raw.map((p) => p[k])));
  return raw.map((p) => p.map((v, k) => (v - min[k]) / (max[k] - min[k])));
}

const poly = (label: string, verts: number[][], defaults?: ShapeParams): ShapeSpec => ({
  label, family: "polygon", verts: () => verts, defaults,
});
const regular = (label: string, sides: number): ShapeSpec => ({
  label, family: "polygon", verts: (p) => radial(p.sides ?? sides), controls: ["sides"], defaults: { sides },
});
const star = (label: string, sides: number, inner: number): ShapeSpec => ({
  label, family: "polygon", verts: (p) => radial((p.sides ?? sides) * 2, p.inner ?? inner),
  controls: ["sides", "inner"], defaults: { sides, inner },
});
const curve = (label: string, controls: (keyof ShapeParams)[] = [], defaults?: ShapeParams): ShapeSpec => ({
  label, family: "curve", controls, defaults,
});
const mesh = (label: string, verts: number[][], faces: number[][]): ShapeSpec => ({
  label, family: "mesh", verts: () => verts, faces,
});
const line = (label: string): ShapeSpec => ({ label, family: "line", verts: () => [[0, 0], [1, 0]] });

export const SHAPE_SPECS: Record<ShapeKind, ShapeSpec> = {
  rectangle: poly("Rectangle", [[0, 0], [1, 0], [1, 1], [0, 1]]),
  "rounded-rectangle": poly("Rounded rectangle", [[0, 0], [1, 0], [1, 1], [0, 1]]),
  circle: curve("Circle", ["sweep", "hole"], { sweep: 360, hole: 0 }),
  semicircle: curve("Semicircle", ["sweep", "hole"], { sweep: 180, hole: 0 }),
  ring: curve("Ring", ["hole", "sweep"], { sweep: 360, hole: 0.55 }),
  pie: curve("Pie", ["sweep", "hole"], { sweep: 270, hole: 0 }),
  triangle: poly("Triangle", [[0.5, 0], [1, 1], [0, 1]]),
  "right-triangle": poly("Right triangle", [[0, 0], [1, 1], [0, 1]]),
  rhombus: poly("Rhombus", [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]),
  parallelogram: poly("Parallelogram", [[0.25, 0], [1, 0], [0.75, 1], [0, 1]]),
  trapezoid: poly("Trapezoid", [[0.22, 0], [0.78, 0], [1, 1], [0, 1]]),
  kite: poly("Kite", [[0.5, 0], [1, 0.35], [0.5, 1], [0, 0.35]]),
  pentagon: regular("Pentagon", 5),
  hexagon: regular("Hexagon", 6),
  heptagon: regular("Heptagon", 7),
  octagon: regular("Octagon", 8),
  star: star("Star", 5, 0.45),
  "star-four": star("Sparkle", 4, 0.32),
  "star-six": star("Six-point star", 6, 0.58),
  burst: star("Burst", 14, 0.76),
  cross: poly("Cross", [[0.33, 0], [0.67, 0], [0.67, 0.33], [1, 0.33], [1, 0.67], [0.67, 0.67], [0.67, 1], [0.33, 1], [0.33, 0.67], [0, 0.67], [0, 0.33], [0.33, 0.33]]),
  "l-shape": poly("L shape", [[0, 0], [0.4, 0], [0.4, 0.6], [1, 0.6], [1, 1], [0, 1]]),
  chevron: poly("Chevron", [[0, 0], [0.65, 0], [1, 0.5], [0.65, 1], [0, 1], [0.35, 0.5]]),
  "block-arrow": poly("Block arrow", [[0, 0.28], [0.6, 0.28], [0.6, 0], [1, 0.5], [0.6, 1], [0.6, 0.72], [0, 0.72]]),
  "double-block-arrow": poly("Double block arrow", [[0, 0.5], [0.3, 0], [0.3, 0.28], [0.7, 0.28], [0.7, 0], [1, 0.5], [0.7, 1], [0.7, 0.72], [0.3, 0.72], [0.3, 1]]),
  lightning: poly("Lightning", [[0.55, 0], [0.1, 0.57], [0.45, 0.57], [0.35, 1], [0.9, 0.4], [0.55, 0.4], [0.75, 0]]),
  "speech-bubble": poly("Speech bubble", [[0, 0], [1, 0], [1, 0.75], [0.45, 0.75], [0.2, 1], [0.25, 0.75], [0, 0.75]], { radius: 14 }),
  document: curve("Document"),
  heart: curve("Heart"),
  cloud: curve("Cloud"),
  droplet: curve("Droplet"),
  shield: curve("Shield"),
  crescent: curve("Crescent", ["depth"], { depth: 0.55 }),
  cube: mesh("Cube",
    [[0, 0.25], [0.75, 0.25], [0.75, 1], [0, 1], [0.25, 0], [1, 0], [1, 0.75]],
    [[0, 1, 2, 3], [0, 4, 5, 1], [1, 5, 6, 2]]),
  pyramid: mesh("Pyramid", [[0.5, 0], [0, 0.8], [0.65, 1], [1, 0.7]], [[0, 1, 2], [0, 2, 3]]),
  "triangular-prism": mesh("Triangular prism",
    [[0.25, 0.2], [0, 1], [0.55, 1], [0.7, 0], [1, 0.75]],
    [[0, 1, 2], [0, 3, 4, 2]]),
  "hexagonal-prism": mesh("Hexagonal prism",
    [[0.25, 0], [0.75, 0], [1, 0.12], [0.75, 0.24], [0.25, 0.24], [0, 0.12], [0, 0.88], [0.25, 1], [0.75, 1], [1, 0.88]],
    [[0, 1, 2, 3, 4, 5], [5, 4, 7, 6], [4, 3, 8, 7], [3, 2, 9, 8]]),
  cylinder: curve("Cylinder", ["depth"], { depth: 0.14 }),
  cone: curve("Cone", ["depth"], { depth: 0.14 }),
  sphere: curve("Sphere", ["depth"], { depth: 0.18 }),
  line: line("Line"),
  arrow: line("Arrow"),
  "double-arrow": line("Double arrow"),
};

export const SHAPE_KINDS = Object.keys(SHAPE_SPECS) as ShapeKind[];
export const isLinear = (shape: ShapeKind): boolean => SHAPE_SPECS[shape].family === "line";
/** Families whose points can be dragged one by one. */
export const hasVertices = (shape: ShapeKind): boolean => SHAPE_SPECS[shape].family !== "curve";
export const canRound = (shape: ShapeKind): boolean => SHAPE_SPECS[shape].family === "polygon";

export const defaultRadius = (shape: ShapeKind, bounds: Rect): number =>
  shape === "rounded-rectangle"
    ? Math.round(Math.min(bounds.width, bounds.height) * 0.18)
    : (SHAPE_SPECS[shape].defaults?.radius ?? 0);

type ShapeInput = Pick<ShapeObject, "shape" | "bounds" | "params" | "vertices">;

/** Current vertex positions in the object's local space. */
export function shapeVertices({ shape, bounds, params, vertices }: ShapeInput): Vec2[] {
  if (vertices) return vertices;
  const unit = SHAPE_SPECS[shape].verts?.(params ?? {}) ?? [];
  return unit.map(([x, y]) => ({ x: bounds.x + x * bounds.width, y: bounds.y + y * bounds.height }));
}

function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 64): Vec2[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry };
  });
}

function bezier(p0: number[], p1: number[], p2: number[], p3: number[], w: number, h: number): Vec2[] {
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const at = (k: number) =>
      (1 - t) ** 3 * p0[k] + 3 * (1 - t) ** 2 * t * p1[k] + 3 * (1 - t) * t * t * p2[k] + t ** 3 * p3[k];
    return { x: at(0) * w, y: at(1) * h };
  });
}

/** The curve that replaces each sharp corner (nine points; the middle one splits the two edges). */
function cornerArcs(points: Vec2[], radius: (i: number) => number): Vec2[][] {
  return points.map((p, i) => {
    const r = Math.max(0, radius(i));
    const toward = (q: Vec2) => {
      const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const t = Math.min(r, length / 2) / length;
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    };
    const a = toward(points[(i - 1 + points.length) % points.length]);
    const b = toward(points[(i + 1) % points.length]);
    return Array.from({ length: 9 }, (_, s) => {
      const t = s / 8;
      return {
        x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * p.x + t * t * b.x,
        y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * p.y + t * t * b.y,
      };
    });
  });
}

export const cornerRadius = (object: ShapeInput, index: number): number =>
  object.params?.radii?.[index] ?? object.params?.radius ?? defaultRadius(object.shape, object.bounds);

export const edgeKey = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Vertex index pairs of every edge (shared 3D edges listed once). */
export function edgePairs(shape: ShapeKind, count: number): [number, number][] {
  const spec = SHAPE_SPECS[shape];
  const faces = spec.faces ?? [Array.from({ length: count }, (_, i) => i)];
  const seen = new Map<string, [number, number]>();
  for (const face of faces) {
    face.forEach((from, i) => {
      if (spec.family === "line" && i === face.length - 1) return;
      const to = face[(i + 1) % face.length];
      seen.set(edgeKey(from, to), [from, to]);
    });
  }
  return [...seen.values()];
}

/** Each edge as its own path, so edges can be styled separately. Empty for curved shapes. */
export function shapeEdges(object: ShapeInput, sx = 1, sy = 1): { key: string; points: Vec2[] }[] {
  if (!hasVertices(object.shape)) return [];
  const verts = shapeVertices(object).map((p) => ({ x: p.x * sx, y: p.y * sy }));
  const arcs = canRound(object.shape) ? cornerArcs(verts, (i) => cornerRadius(object, i)) : null;
  return edgePairs(object.shape, verts.length).map(([a, b]) => ({
    key: edgeKey(a, b),
    points: arcs ? [...arcs[a].slice(4), ...arcs[b].slice(0, 5)] : [verts[a], verts[b]],
  }));
}

/** Curves that don't naturally touch all four sides of their box are stretched until they do. */
function fitBox(paths: SubPath[], w: number, h: number): SubPath[] {
  const all = paths.flatMap((path) => path.points);
  const minX = Math.min(...all.map((p) => p.x));
  const minY = Math.min(...all.map((p) => p.y));
  const kx = w / (Math.max(...all.map((p) => p.x)) - minX || 1);
  const ky = h / (Math.max(...all.map((p) => p.y)) - minY || 1);
  return paths.map((path) => ({
    ...path,
    points: path.points.map((p) => ({ x: (p.x - minX) * kx, y: (p.y - minY) * ky })),
  }));
}

const FITTED: ReadonlySet<ShapeKind> = new Set(["semicircle", "heart", "cloud", "droplet", "shield", "crescent", "document"]);

const closed = (points: Vec2[]): SubPath => ({ points, closed: true });
const open = (points: Vec2[]): SubPath => ({ points, closed: false });

/** The curved shapes, drawn in a w × h box. */
function curvePaths(shape: ShapeKind, w: number, h: number, params: ShapeParams): SubPath[] {
  const P = Math.PI;
  const cx = w / 2;
  switch (shape) {
    case "circle":
    case "semicircle":
    case "ring":
    case "pie": {
      const sweep = ((params.sweep ?? 360) / 360) * TAU;
      const hole = params.hole ?? 0;
      const from = shape === "semicircle" ? P : -P / 2;
      const ring = (k: number) => arc(cx, h / 2, cx * k, (h / 2) * k, from, from + sweep, 96);
      const full = sweep >= TAU - 0.001;
      if (full) return hole > 0 ? [closed(ring(1)), closed(ring(hole).reverse())] : [closed(ring(1))];
      return [closed([...ring(1), ...(hole > 0 ? ring(hole).reverse() : [{ x: cx, y: h / 2 }])])];
    }
    case "cylinder": {
      const ry = h * (params.depth ?? 0.14);
      return [
        closed([...arc(cx, ry, cx, ry, P, TAU), ...arc(cx, h - ry, cx, ry, 0, P)]),
        open(arc(cx, ry, cx, ry, 0, P)),
      ];
    }
    case "cone": {
      const ry = h * (params.depth ?? 0.14);
      return [closed([{ x: cx, y: 0 }, ...arc(cx, h - ry, cx, ry, 0, P)]), open(arc(cx, h - ry, cx, ry, P, TAU))];
    }
    case "sphere": {
      const ry = h * (params.depth ?? 0.18);
      return [closed(arc(cx, h / 2, cx, h / 2, 0, TAU, 96)), open(arc(cx, h / 2, cx, ry, 0, P))];
    }
    case "crescent": {
      const inner = (params.depth ?? 0.55) * 2 - 1;
      return [closed([
        ...arc(cx, h / 2, cx, h / 2, -P / 2, -P * 1.5),
        ...arc(cx, h / 2, cx * inner, h / 2, P / 2, (P * 3) / 2),
      ])];
    }
    case "heart":
      return [closed(Array.from({ length: 96 }, (_, i) => {
        const t = (i / 96) * TAU;
        const x = 16 * Math.sin(t) ** 3;
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        return { x: (x / 32 + 0.5) * w, y: ((11.9 - y) / 28.9) * h };
      }))];
    case "cloud":
      return [closed([
        ...bezier([0.25, 0.9], [-0.05, 0.9], [-0.05, 0.45], [0.2, 0.42], w, h),
        ...bezier([0.2, 0.42], [0.18, 0.05], [0.6, -0.05], [0.67, 0.28], w, h),
        ...bezier([0.67, 0.28], [1, 0.2], [1.12, 0.9], [0.77, 0.9], w, h),
      ])];
    case "droplet":
      return [closed([
        ...bezier([0.5, 0], [0.65, 0.22], [1, 0.45], [1, 0.66], w, h),
        ...bezier([1, 0.66], [1, 1.11], [0, 1.11], [0, 0.66], w, h),
        ...bezier([0, 0.66], [0, 0.45], [0.35, 0.22], [0.5, 0], w, h),
      ])];
    case "shield":
      return [closed([
        ...bezier([0.5, 0], [0.65, 0.1], [0.85, 0.15], [1, 0.15], w, h),
        ...bezier([1, 0.15], [1, 0.6], [0.85, 0.85], [0.5, 1], w, h),
        ...bezier([0.5, 1], [0.15, 0.85], [0, 0.6], [0, 0.15], w, h),
        ...bezier([0, 0.15], [0.15, 0.15], [0.35, 0.1], [0.5, 0], w, h),
      ])];
    default: // document
      return [closed([
        { x: 0, y: 0 }, { x: w, y: 0 },
        ...bezier([1, 0.85], [0.7, 0.65], [0.35, 1.15], [0, 0.9], w, h),
      ])];
  }
}

/** Outline of a shape in local space, scaled by (sx, sy). Corner radius is not affected by the scale. */
export function shapePaths(object: ShapeInput, sx = 1, sy = 1): SubPath[] {
  const { shape, bounds } = object;
  const params = object.params ?? {};
  const spec = SHAPE_SPECS[shape];
  const scale = (p: Vec2) => ({ x: p.x * sx, y: p.y * sy });

  if (spec.family === "curve") {
    const w = bounds.width * sx;
    const h = bounds.height * sy;
    const drawn = curvePaths(shape, w, h, params);
    return (FITTED.has(shape) ? fitBox(drawn, w, h) : drawn).map((path) => ({
      ...path,
      points: path.points.map((p) => ({ x: p.x + bounds.x * sx, y: p.y + bounds.y * sy })),
    }));
  }

  const verts = shapeVertices(object).map(scale);
  if (spec.family === "line") {
    const head = (tip: Vec2, from: Vec2) => {
      const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
      const size = Math.min(18, Math.hypot(tip.x - from.x, tip.y - from.y) * 0.4);
      const wing = (side: number) => ({
        x: tip.x - Math.cos(angle + side) * size,
        y: tip.y - Math.sin(angle + side) * size,
      });
      return open([wing(0.55), tip, wing(-0.55)]);
    };
    const paths = [open(verts)];
    if (shape !== "line") paths.push(head(verts[verts.length - 1], verts[verts.length - 2]));
    if (shape === "double-arrow") paths.push(head(verts[0], verts[1]));
    return paths;
  }
  if (spec.faces) return spec.faces.map((face) => closed(face.map((i) => verts[i])));
  return [closed(cornerArcs(verts, (i) => cornerRadius(object, i)).flat())];
}

export const pathData = (paths: readonly SubPath[]): string =>
  paths
    .map((p) => `M${p.points.map((q) => `${Math.round(q.x * 100) / 100} ${Math.round(q.y * 100) / 100}`).join("L")}${p.closed ? "Z" : ""}`)
    .join("");
