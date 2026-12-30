"use client";

import { useEffect, useState } from "react";
import { arrange, type Arrangement, type Corner, type Rect } from "./arrange";

const INITIAL: Arrangement = { measure: "top", menu: "top-left", zoom: "bottom-left", panel: "right" };

const size = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  return { width: element?.offsetWidth ?? 0, height: element?.offsetHeight ?? 0 };
};

/** Follows the toolbar, which can be dragged anywhere, and rearranges what it would cover. */
export function useArrangement(mobile: boolean): Arrangement {
  const [layout, setLayout] = useState(INITIAL);
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      const bars: Rect[] = [...document.querySelectorAll("[data-toolbar-bar], [data-history]")]
        .map((element) => element.getBoundingClientRect())
        .filter((r) => r.width > 0);
      const next = arrange({
        view: { width: innerWidth, height: innerHeight },
        bars,
        menu: size('[data-dock="menu"]'),
        zoom: size('[data-dock="zoom"]'),
        tabs: size('[data-dock="tabs"]'),
        mobile,
      });
      setLayout((old) =>
        (Object.keys(next) as (keyof Arrangement)[]).every((key) => old[key] === next[key]) ? old : next,
      );
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [mobile]);
  return layout;
}

/** Classes that put an absolutely positioned piece in a corner. `rulers` keeps clear of the guides. */
export function cornerClass(corner: Corner, rulers: boolean): string {
  const vertical = corner.startsWith("top") ? (rulers ? "top-8" : "top-3") : "bottom-3";
  const horizontal = corner.endsWith("left") ? (rulers ? "left-8" : "left-3") : "right-3";
  return `absolute ${vertical} ${horizontal}`;
}
