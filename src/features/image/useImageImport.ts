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
  target instanceof HTMLElement && (target.tagName === "TEXTAREA" || target.tagName === "INPUT" || target.isContentEditable);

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
    const onPaste = (event: ClipboardEvent) => {
      if (isTyping(event.target) || document.querySelector("[data-dialog]")) return;
      event.preventDefault();
      const files = pictures(event.clipboardData);
      if (files.length) void add(files);
      else engine.paste();
    };
    const onDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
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
    container.addEventListener("dragover", onDragOver);
    container.addEventListener("drop", onDrop);
    return () => {
      unsubscribe();
      window.removeEventListener("paste", onPaste);
      container.removeEventListener("dragover", onDragOver);
      container.removeEventListener("drop", onDrop);
    };
  }, [engine, containerRef]);
}
