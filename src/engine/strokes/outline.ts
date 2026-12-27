import type { StrokePoint } from "./types";

export type NibKind = "dynamic" | "fountain";

/** Fountain nib angle. */
const NIB = -Math.PI / 4;

/**
 * A filled outline whose width varies along the stroke: with drawing speed and pen pressure
 * (dynamic), or with direction against an angled nib (fountain).
 */
export function outlinePath(points: readonly StrokePoint[], width: number, kind: NibKind): string {
  if (points.length < 2) {
    const p = points[0];
    const r = width / 2;
    return p ? `M${p.x - r} ${p.y}a${r} ${r} 0 1 0 ${width} 0a${r} ${r} 0 1 0 ${-width} 0Z` : "";
  }
  const left: string[] = [];
  const right: string[] = [];
  let smooth = 1;
  let travelled = 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  const taper = Math.min(width * 3, total / 3) || 1;

  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    travelled += i ? Math.hypot(p.x - a.x, p.y - a.y) : 0;

    let factor: number;
    if (kind === "fountain") {
      factor = 0.25 + 0.95 * Math.abs(Math.sin(Math.atan2(dy, dx) - NIB));
    } else {
      const speed = i ? Math.hypot(p.x - a.x, p.y - a.y) / Math.max(1, p.time - a.time) : 0;
      factor = Math.max(0.35, 1.25 - speed * 0.4) * (p.pressure && p.pressure !== 0.5 ? p.pressure * 2 : 1);
    }
    smooth += (factor - smooth) * 0.25;
    const ends = kind === "dynamic" ? 0.35 + 0.65 * Math.min(1, travelled / taper, (total - travelled) / taper) : 1;
    const half = (width * smooth * ends) / 2;
    const nx = (-dy / length) * half;
    const ny = (dx / length) * half;
    left.push(`${p.x + nx} ${p.y + ny}`);
    right.push(`${p.x - nx} ${p.y - ny}`);
  });
  return `M${left.join("L")}L${right.reverse().join("L")}Z`;
}
