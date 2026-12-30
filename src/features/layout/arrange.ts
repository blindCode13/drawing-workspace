/** Where the always-visible pieces go so the toolbar never sits on them. Pure geometry. */
export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
export type PanelSide = "left" | "right";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Arrangement {
  /** The measurement pill: top centre, unless the toolbar is there. */
  measure: "top" | "bottom";
  menu: Corner;
  zoom: Corner;
  panel: PanelSide;
}

interface Input {
  view: { width: number; height: number };
  /** The toolbar and the islands that travel with it. */
  bars: Rect[];
  menu: { width: number; height: number };
  zoom: { width: number; height: number };
  tabs: { width: number; height: number };
  mobile: boolean;
}

const MARGIN = 12;
/** Room the measurement pill takes. */
const PILL = { width: 260, height: 40 };

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export function arrange({ view, bars, menu, zoom, tabs, mobile }: Input): Arrangement {
  const hit = (rect: Rect, obstacles: Rect[]) => obstacles.some((o) => overlaps(rect, o));

  // Only the toolbar decides. The side panel opens over the board and moves nothing, itself included.
  const tabsAt = (side: PanelSide): Rect => ({
    x: side === "right" ? view.width - tabs.width : 0,
    y: (view.height - tabs.height) / 2,
    ...tabs,
  });
  const panel: PanelSide = hit(tabsAt("right"), bars) && !hit(tabsAt("left"), bars) ? "left" : "right";

  const obstacles = [...bars];
  // A phone is too narrow to share the top with the toolbar: both pieces come down.
  if (mobile && bars.some((b) => b.width >= b.height && b.y < view.height * 0.15)) {
    obstacles.push({ x: 0, y: 0, width: view.width, height: MARGIN + 44 });
  }
  const corner = (at: Corner, size: { width: number; height: number }): Rect => ({
    x: at.endsWith("left") ? MARGIN : view.width - size.width - MARGIN,
    y: at.startsWith("top") ? MARGIN : view.height - size.height - MARGIN,
    ...size,
  });
  const first = (order: Corner[], size: { width: number; height: number }, taken: Rect[]) =>
    order.find((at) => !hit(corner(at, size), taken)) ?? order[0];

  const menuAt = first(["top-left", "top-right", "bottom-left", "bottom-right"], menu, obstacles);
  const zoomAt = first(
    mobile ? ["top-right", "bottom-right", "top-left", "bottom-left"] : ["bottom-left", "bottom-right", "top-right", "top-left"],
    zoom,
    [...obstacles, corner(menuAt, menu)],
  );
  // On a phone the pill sits under the menu and zoom.
  const pill = { x: (view.width - PILL.width) / 2, y: mobile ? 56 : MARGIN, ...PILL };
  return { menu: menuAt, zoom: zoomAt, panel, measure: hit(pill, bars) ? "bottom" : "top" };
}
