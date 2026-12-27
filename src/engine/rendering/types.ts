import type { Rect, Vec2 } from "../geometry/types";

/** Screen-space description of editing UI drawn on top of the document (handles, marquee, ...). */
export interface OverlayModel {
  selection?: {
    /** Selection box corners: nw, ne, se, sw. */
    outline: Vec2[];
    /** The 8 resize handles. */
    handles: Vec2[];
    /** Thin outlines of each member object when several are selected. */
    memberOutlines: Vec2[][];
  };
  marquee?: Rect;
  /** Point-editing handles for a shape. */
  editor?: {
    vertices: (Vec2 & { active: boolean })[];
    edges: { points: Vec2[]; active: boolean }[];
    /** Corner-radius dots. */
    dots: (Vec2 & { active: boolean })[];
  };
  lasso?: Vec2[];
}
