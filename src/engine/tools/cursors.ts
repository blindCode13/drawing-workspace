const svgCursor = (svg: string, hotspotX: number, hotspotY: number, fallback: string): string =>
  `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") ${hotspotX} ${hotspotY}, ${fallback}`;

export const CURSOR_DEFAULT = "default";
export const CURSOR_CROSSHAIR = "crosshair";
export const CURSOR_MOVE = "move";

/** A circle the size of the eraser (cursor images are capped at 128px). */
export function eraserCursor(diameter: number): string {
  const size = Math.min(128, Math.max(6, Math.round(diameter))) ;
  const c = size / 2;
  return svgCursor(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${c}" cy="${c}" r="${c - 1}" fill="white" fill-opacity="0.45" stroke="#111827"/></svg>`,
    Math.floor(c),
    Math.floor(c),
    "crosshair",
  );
}

const resizeCursors = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"] as const;

/** Resize cursor for a handle direction (in screen space), so it matches the rotated box. */
export function resizeCursorForAngle(radians: number): string {
  const degrees = (((radians * 180) / Math.PI) % 180 + 180) % 180;
  return resizeCursors[Math.round(degrees / 45) % 4];
}

const rotateCache = new Map<number, string>();

/** Curved double-arrow cursor, oriented outward from the corner at `radians` (screen angle from box center). */
export function rotateCursorForAngle(radians: number): string {
  const bucket = Math.round(((radians * 180) / Math.PI) / 15) * 15;
  const cached = rotateCache.get(bucket);
  if (cached) return cached;

  const arrows =
    `<path d="M5 14.5A8 8 0 0 1 14.5 5"/>` +
    `<path d="M2.5 12.5L5 15l2.8-2.4"/>` +
    `<path d="M12.2 2.6L14.7 5.1 12.1 7.7"/>`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">` +
    `<g transform="rotate(${bucket + 135} 12 12) translate(3 3)" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<g stroke="white" stroke-width="4.2">${arrows}</g>` +
    `<g stroke="#111827" stroke-width="1.8">${arrows}</g></g></svg>`;
  const cursor = svgCursor(svg, 12, 12, "grab");
  rotateCache.set(bucket, cursor);
  return cursor;
}
