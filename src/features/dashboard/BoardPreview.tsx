"use client";

import { useEffect, useState } from "react";
import type { Board } from "@/features/boards/boards";
import { useSettings } from "@/features/settings/settings";
import { loadBoard } from "./loadBoard";

/** A miniature of the page the board was left on. */
export function BoardPreview({ board }: { board: Board }) {
  const { theme } = useSettings();
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let live = true;
    loadBoard(board.id)
      .then((engine) => {
        if (live) setSvg(engine.thumbnail(engine.exportDocument().activePageId));
      })
      .catch(() => {}); // an unreadable board simply has no preview
    return () => {
      live = false;
    };
  }, [board.id, board.updatedAt]);

  const source = theme === "dark" ? svg.replaceAll("#111827", "#f4f4f7") : svg;
  return (
    <span className="flex aspect-[16/10] items-center justify-center overflow-hidden rounded-xl bg-[var(--canvas)]">
      {/* A data URL built in the browser: next/image has nothing to optimize. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {source && <img alt="" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`} className="h-full w-full object-contain" />}
    </span>
  );
}
