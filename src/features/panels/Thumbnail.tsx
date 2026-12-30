"use client";

import { useEffect, useState } from "react";
import type { DrawingEngine } from "@/engine";
import { useSettings } from "@/features/settings/settings";
import { useEngineState } from "@/features/tools/useDrawingEngine";

/** A live miniature of a page or a layer, redrawn shortly after changes. */
export function Thumbnail({ engine, pageId, layerId, objectId, className = "" }: {
  engine: DrawingEngine; pageId: string; layerId?: string; objectId?: string; className?: string;
}) {
  const { revision } = useEngineState(engine);
  const { theme } = useSettings();
  const [source, setSource] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      let svg = engine.thumbnail(pageId, layerId, objectId);
      if (theme === "dark") svg = svg.replaceAll("#111827", "#f4f4f7");
      setSource(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    }, 200);
    return () => clearTimeout(timer);
  }, [engine, pageId, layerId, objectId, revision, theme]);

  return (
    <span className={`flex items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-[var(--canvas)] ${className}`}>
      {/* A data URL built in the browser: next/image has nothing to optimize. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {source && <img alt="" src={source} draggable={false} className="pointer-events-none h-full w-full object-contain" />}
    </span>
  );
}
