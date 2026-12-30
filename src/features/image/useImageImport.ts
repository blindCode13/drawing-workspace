"use client";

import { useEffect, type RefObject } from "react";
import type { DrawingEngine } from "@/engine";

/** Longest side kept; larger pictures are scaled down to keep boards light. */
const LIMIT = 2000;
/** Written to the system clipboard when objects are copied, so an older picture there isn't pasted instead. */
const MARKER = "drawing-workspace:objects";

async function load(file: Blob): Promise<{ src: string; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, LIMIT / Math.max(image.naturalWidth, image.naturalHeight, 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((image.naturalWidth || 300) * scale));
    canvas.height = Math.max(1, Math.round((image.naturalHeight || 300) * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    // WebP keeps transparency and stays small.
    return { src: canvas.toDataURL("image/webp", 0.9), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const pictures = (data: DataTransfer | null): File[] =>
  [...(data?.files ?? [])].filter((file) => file.type.startsWith("image/"));

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.tagName === "TEXTAREA" || target.tagName === "INPUT" || target.tagName === "MATH-FIELD" || target.isContentEditable);

/** Adds pictures pasted from the clipboard or dropped on the board. */
export function useImageImport(engine: DrawingEngine, containerRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const add = async (files: File[], at?: { x: number; y: number }) => {
      for (const [i, file] of files.entries()) {
        try {
          const image = await load(file);
          engine.addImage(image, at && { x: at.x + i * 24, y: at.y + i * 24 });
        } catch {
          console.warn(`Couldn't read the image ${file.name}`);
        }
      }
    };
    // Linux browsers paste on a middle click. Here the middle button pans, so that is never wanted;
    // text fields are left alone and keep the system's behaviour.
    let middleAt = -Infinity;
    const onMiddle = (event: PointerEvent) => {
      if (event.button !== 1) return;
      middleAt = performance.now();
      if (!isTyping(event.target)) event.preventDefault();
    };
    const onPaste = (event: ClipboardEvent) => {
      if (isTyping(event.target) || document.querySelector("[data-dialog]")) return;
      event.preventDefault();
      if (performance.now() - middleAt < 300) return;
      const files = pictures(event.clipboardData);
      if (files.length) void add(files);
      else engine.paste();
    };
    // A drag that began inside the app (a row, a preview) is rearranging, never an import, even
    // though the browser describes a dragged picture as a file.
    let internal = false;
    const onDragStart = () => (internal = true);
    const onDragEnd = () => (internal = false);
    const fromOutside = (event: DragEvent) => !internal && !!event.dataTransfer?.types.includes("Files");
    const onDragOver = (event: DragEvent) => {
      if (fromOutside(event)) event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      if (!fromOutside(event)) return;
      event.preventDefault();
      const rect = container.getBoundingClientRect();
      void add(pictures(event.dataTransfer), { x: event.clientX - rect.left, y: event.clientY - rect.top });
    };
    let version = engine.getState().clipboardVersion;
    const unsubscribe = engine.subscribe(() => {
      const next = engine.getState().clipboardVersion;
      if (next === version) return;
      version = next;
      navigator.clipboard?.writeText(MARKER).catch(() => {});
    });
    window.addEventListener("paste", onPaste);
    window.addEventListener("pointerdown", onMiddle, true);
    window.addEventListener("pointerup", onMiddle, true);
    window.addEventListener("dragstart", onDragStart, true);
    window.addEventListener("dragend", onDragEnd, true);
    // If the dragged row is rebuilt, its dragend never arrives; the next press proves the drag is over.
    window.addEventListener("pointerdown", onDragEnd, true);
    container.addEventListener("dragover", onDragOver);
    container.addEventListener("drop", onDrop);
    return () => {
      unsubscribe();
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("pointerdown", onMiddle, true);
      window.removeEventListener("pointerup", onMiddle, true);
      window.removeEventListener("dragstart", onDragStart, true);
      window.removeEventListener("dragend", onDragEnd, true);
      window.removeEventListener("pointerdown", onDragEnd, true);
      container.removeEventListener("dragover", onDragOver);
      container.removeEventListener("drop", onDrop);
    };
  }, [engine, containerRef]);
}
