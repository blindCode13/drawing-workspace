"use client";

import { useState, useSyncExternalStore, type PointerEvent } from "react";
import type { DrawingEngine, ImageObject } from "@/engine";
import { Dialog } from "@/features/ui/kit";

type Crop = ImageObject["crop"];

let target: string | null = null;
const listeners = new Set<() => void>();
const set = (id: string | null) => {
  target = id;
  for (const listener of listeners) listener();
};
export const openCrop = (id: string) => set(id);
const useTarget = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => target,
    () => null,
  );

const RATIOS: [string, number | null][] = [["Free", null], ["1:1", 1], ["4:3", 4 / 3], ["16:9", 16 / 9], ["3:4", 3 / 4]];
const FULL: Crop = { x: 0, y: 0, width: 1, height: 1 };
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const button = "rounded-xl bg-zinc-100 px-3 py-2 text-[13px] hover:bg-zinc-200";

function Editor({ image, onApply }: { image: ImageObject; onApply: (crop: Crop) => void }) {
  const [crop, setCrop] = useState<Crop>(image.crop);
  const [ratio, setRatio] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number; start: Crop; hx: number; hy: number; box: DOMRect } | null>(null);
  const aspect = image.natural.width / image.natural.height;

  const begin = (hx: number, hy: number) => (event: PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    event.preventDefault();
    const frame = event.currentTarget.closest("[data-crop-frame]")!;
    frame.setPointerCapture(event.pointerId);
    setDrag({ x: event.clientX, y: event.clientY, start: crop, hx, hy, box: frame.getBoundingClientRect() });
  };

  const move = (event: PointerEvent) => {
    if (!drag) return;
    const dx = (event.clientX - drag.x) / drag.box.width;
    const dy = (event.clientY - drag.y) / drag.box.height;
    const { start, hx, hy } = drag;
    if (!hx && !hy) {
      return setCrop({ ...start, x: clamp(start.x + dx, 0, 1 - start.width), y: clamp(start.y + dy, 0, 1 - start.height) });
    }
    // The opposite corner stays put.
    const ax = hx < 0 ? start.x + start.width : start.x;
    const ay = hy < 0 ? start.y + start.height : start.y;
    let width = clamp(start.width + dx * hx, 0.05, hx < 0 ? ax : 1 - ax);
    let height = clamp(start.height + dy * hy, 0.05, hy < 0 ? ay : 1 - ay);
    if (ratio) {
      // width / height in fractions of the picture for this pixel ratio.
      const k = ratio / aspect;
      width = Math.min(width, height * k);
      height = width / k;
    }
    setCrop({ x: hx < 0 ? ax - width : ax, y: hy < 0 ? ay - height : ay, width, height });
  };

  const choose = (next: number | null) => {
    setRatio(next);
    if (!next) return;
    const k = next / aspect;
    const width = Math.min(1, k);
    const height = width / k;
    setCrop({ x: (1 - width) / 2, y: (1 - height) / 2, width, height });
  };

  const percent = (v: number) => `${v * 100}%`;

  return (
    <>
      <div className="flex justify-center rounded-xl bg-zinc-100 p-3">
        <div data-crop-frame onPointerMove={move} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}
          className="relative max-h-[360px] touch-none select-none overflow-hidden"
          style={{ aspectRatio: aspect, width: `min(100%, ${360 * aspect}px)` }}>
          {/* A data URL: next/image has nothing to optimize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" src={image.src} draggable={false} className="h-full w-full" />
          <div onPointerDown={begin(0, 0)} className="absolute cursor-move border-2 border-white"
            style={{ left: percent(crop.x), top: percent(crop.y), width: percent(crop.width), height: percent(crop.height), boxShadow: "0 0 0 2000px rgb(0 0 0 / 0.5)" }}>
            {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([hx, hy]) => (
              <span key={`${hx}${hy}`} onPointerDown={begin(hx, hy)}
                className={`absolute h-4 w-4 rounded-sm border-2 border-zinc-600 bg-[#fff] ${hx < 0 ? "left-0" : "right-0"} ${hy < 0 ? "top-0" : "bottom-0"} ${hx === hy ? "cursor-nwse-resize" : "cursor-nesw-resize"}`} />
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {RATIOS.map(([label, value]) => (
          <button key={label} type="button" aria-pressed={ratio === value} onClick={() => choose(value)}
            className={`${button} ${ratio === value ? "bg-zinc-200!" : ""}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className={button} onClick={() => { setCrop(FULL); setRatio(null); }}>Reset</button>
        <button type="button" className="rounded-xl bg-zinc-200 px-4 py-2 text-[13px] font-medium hover:bg-zinc-300" onClick={() => onApply(crop)}>
          Apply crop
        </button>
      </div>
    </>
  );
}

export function CropDialog({ engine }: { engine: DrawingEngine }) {
  const id = useTarget();
  // Kept while the dialog fades out.
  const [shown, setShown] = useState<ImageObject | null>(null);
  const image = id ? engine.getImage(id) : null;
  if (image && image !== shown) setShown(image);
  return (
    <Dialog open={!!id} title="Crop image" onClose={() => set(null)}>
      {shown && (
        <Editor key={shown.id} image={shown} onApply={(crop) => { engine.cropImage(shown.id, crop); set(null); }} />
      )}
    </Dialog>
  );
}
