"use client";

import { useEffect, useRef } from "react";
import type { DrawingEngine } from "@/engine";

/**
 * Provides the SVG element and hands it to the engine. React never renders
 * children inside it, so the engine owns the SVG DOM and drawing causes no React renders.
 */
export function DrawingSurface({ engine }: { engine: DrawingEngine }) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    engine.mount(svg);
    return () => engine.unmount();
  }, [engine]);

  return (
    <svg
      ref={svgRef}
      data-canvas
      role="img"
      aria-label="Drawing surface"
      className="block h-full w-full touch-none select-none"
    />
  );
}
