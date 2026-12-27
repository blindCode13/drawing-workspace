"use client";

import type { DrawingEngine } from "@/engine";
import { useEngineState } from "@/features/tools/useDrawingEngine";

const SIZE = 22;

/** Rulers along the top and left, with the selection's extent marked and measured. */
export function Guides({ engine }: { engine: DrawingEngine }) {
  const { zoom, pan, selectionBounds: box, measure } = useEngineState(engine);
  let step = 50;
  while (step * zoom < 56) step *= 2;
  while (step * zoom > 140) step /= 2;

  const ticks = (offset: number, length: number) => {
    const first = Math.floor(-offset / zoom / step);
    return Array.from({ length: Math.ceil(length / (step * zoom)) + 2 }, (_, i) => {
      const value = (first + i) * step;
      return { value: Math.round(value * 100) / 100, at: offset + value * zoom };
    });
  };
  const text = "fill-zinc-400 text-[10px] tabular-nums";
  const line = "stroke-zinc-300";

  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden">
      <rect width="100%" height={SIZE} className="fill-white" />
      <rect width={SIZE} height="100%" className="fill-white" />
      {box && (
        <>
          <rect x={box.x} width={box.width} height={SIZE} className="fill-accent" opacity="0.18" />
          <rect y={box.y} height={box.height} width={SIZE} className="fill-accent" opacity="0.18" />
          <path d={`M${box.x} ${SIZE}V${box.y}M${box.x + box.width} ${SIZE}V${box.y}M${SIZE} ${box.y}H${box.x}M${SIZE} ${box.y + box.height}H${box.x}`}
            className="stroke-accent" strokeDasharray="4 4" fill="none" />
        </>
      )}
      {ticks(pan.x, 4000).map((t) => (
        <g key={`x${t.value}`} transform={`translate(${t.at} 0)`}>
          <path d={`M0 ${SIZE - 7}V${SIZE}`} className={line} />
          <text x="3" y="11" className={text}>{t.value}</text>
        </g>
      ))}
      {ticks(pan.y, 2400).map((t) => (
        <g key={`y${t.value}`} transform={`translate(0 ${t.at})`}>
          <path d={`M${SIZE - 7} 0H${SIZE}`} className={line} />
          <text transform="translate(11 -3) rotate(-90)" className={text}>{t.value}</text>
        </g>
      ))}
      <rect width={SIZE} height={SIZE} className="fill-white" />
      {box && measure && (
        <g className="fill-accent text-[11px] font-medium tabular-nums" textAnchor="middle">
          <text x={box.x + box.width / 2} y={box.y + box.height + 14}>{Math.round(measure.width)}</text>
          <text transform={`translate(${box.x + box.width + 14} ${box.y + box.height / 2}) rotate(-90)`}>{Math.round(measure.height)}</text>
        </g>
      )}
    </svg>
  );
}
