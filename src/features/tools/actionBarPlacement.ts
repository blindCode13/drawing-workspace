/** Gap between the selection box (including its handles) and the action bar. */
export const BAR_GAP = 22;
/** Space reserved at the top for the title bar and tool options panel. */
export const TOP_SAFE = 80;
export const EDGE = 8;

export interface Size {
  width: number;
  height: number;
}

export interface BoxLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** A selection this close to a side edge gets an upright bar beside it. */
const SIDE_ZONE = 48;

/**
 * Places the bar above the selection (below it near the top). When the selection reaches the left or
 * right edge, the bar stands upright on its inner side instead.
 */
export function placeActionBar(selection: BoxLike, bar: Size, area: Size, canStand = true) {
  const nearLeft = selection.x < SIDE_ZONE;
  const nearRight = selection.x + selection.width > area.width - SIDE_ZONE;

  if (canStand && nearLeft !== nearRight) {
    const beside = nearLeft ? selection.x + selection.width + BAR_GAP : selection.x - bar.width - BAR_GAP;
    const left = clamp(beside, EDGE, Math.max(EDGE, area.width - bar.width - EDGE));
    const middle = selection.y + selection.height / 2 - bar.height / 2;
    const top = clamp(middle, EDGE, Math.max(EDGE, area.height - bar.height - EDGE));
    return { left, top, below: false, popoverAbove: false, vertical: true, popoverLeft: nearRight };
  }

  let top = selection.y - bar.height - BAR_GAP;
  if (top < TOP_SAFE + 48) top = selection.y + selection.height + BAR_GAP;
  top = clamp(top, EDGE, Math.max(EDGE, area.height - bar.height - EDGE));
  const centered = selection.x + selection.width / 2 - bar.width / 2;
  const left = clamp(centered, EDGE, Math.max(EDGE, area.width - bar.width - EDGE));

  return { left, top, below: top > selection.y, popoverAbove: top > area.height / 2, vertical: false, popoverLeft: false };
}
