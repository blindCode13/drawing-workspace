"use client";

import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignStartHorizontal,
  AlignStartVertical, ArrowDownToLine, ArrowUpToLine, Bold, ChevronDown, Copy, CopyPlus, Crop, LineChart, SquarePen, Download, FlipHorizontal2, FlipVertical2, Group, Italic, Lock,
  LockOpen, Minus, MoreVertical, PencilRuler, Plus, Scissors, SlidersHorizontal, TextAlignCenter,
  TextAlignEnd, TextAlignStart, Trash2, Ungroup, UnfoldVertical, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { INK, paint, type Alignment, type DrawingEngine, type ShapeParams } from "@/engine";
import { openCrop } from "@/features/image/CropDialog";
import { openExport } from "@/features/export/exportStore";
import { ColorDot, ColorPicker } from "@/features/color/ColorControls";
import { FontPicker, loadCatalog } from "@/features/text/FontPicker";
import type { FontFamily } from "@/app/api/fonts/route";
import { BorderStyleControl } from "@/features/ui/BorderStyleControl";
import { BarItem, Divider, MenuRow } from "@/features/ui/kit";
import { LineIcon } from "@/features/ui/Segmented";
import { SliderField } from "@/features/ui/SliderField";
import { placeActionBar } from "./actionBarPlacement";
import { useEngineState } from "./useDrawingEngine";

interface Size {
  width: number;
  height: number;
}

const ALIGNMENTS: readonly [Alignment, string, LucideIcon][] = [
  ["left", "Align left", AlignStartVertical],
  ["center", "Align center", AlignCenterVertical],
  ["right", "Align right", AlignEndVertical],
  ["top", "Align top", AlignStartHorizontal],
  ["middle", "Align middle", AlignCenterHorizontal],
  ["bottom", "Align bottom", AlignEndHorizontal],
];

const TEXT_ALIGN = [
  ["left", "Text left", TextAlignStart],
  ["center", "Text center", TextAlignCenter],
  ["right", "Text right", TextAlignEnd],
] as const;

type ShapeControl = Exclude<keyof ShapeParams, "radius" | "radii">;
const CONTROLS: Record<ShapeControl, { label: string; min: number; max: number; scale: number; unit: string }> = {
  sides: { label: "Points / sides", min: 3, max: 24, scale: 1, unit: "" },
  inner: { label: "Inner size", min: 5, max: 95, scale: 100, unit: "%" },
  sweep: { label: "Arc", min: 10, max: 360, scale: 1, unit: "°" },
  hole: { label: "Hole", min: 0, max: 90, scale: 100, unit: "%" },
  depth: { label: "Depth", min: 5, max: 45, scale: 100, unit: "%" },
};

/** Font family, size, weight, alignment and spacing, inline in the bar. */
function TextControls({ engine, side }: { engine: DrawingEngine; side: "top" | "bottom" | "left" | "right" }) {
  const { font } = useEngineState(engine);
  const [fonts, setFonts] = useState<FontFamily[]>([]);
  useEffect(() => {
    loadCatalog().then(setFonts, () => {});
  }, []);
  const info = fonts.find((f) => f.family === font.family);
  const weights = info?.weights ?? [400, 700];
  const nearest = (list: number[], wanted: number) =>
    list.reduce((best, w) => (Math.abs(w - wanted) < Math.abs(best - wanted) ? w : best), list[0]);
  const size = Math.round(font.size);
  const setSize = (next: number) => next >= 4 && next <= 600 && engine.setTextStyle({ size: next });
  const align = font.align ?? "left";
  const AlignIcon = TEXT_ALIGN.find(([id]) => id === align)![2];
  const step = "flex h-4 w-5 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100";

  return (
    <>
      <BarItem
        label="Font"
        side={side}
        wide
        panel={
          <div className="w-64 p-3">
            <FontPicker
              value={font.family}
              onSelect={(next) =>
                engine.setTextStyle({ family: next.family, weight: nearest(next.weights, font.weight), italic: font.italic && next.italic })
              }
            />
          </div>
        }
      >
        <span className="max-w-32 truncate group-data-[vertical]/bar:hidden" style={{ fontFamily: `"${font.family}", sans-serif` }}>
          {font.family}
        </span>
        <span className="hidden group-data-[vertical]/bar:inline">Aa</span>
        <ChevronDown size={13} className="group-data-[vertical]/bar:hidden" />
      </BarItem>

      <div className="flex items-center gap-0.5 group-data-[vertical]/bar:flex-col">
        <input
          type="number"
          aria-label="Font size"
          key={size}
          defaultValue={size}
          onBlur={(e) => setSize(Number(e.target.value))}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="ws-number h-9 w-11 rounded-xl bg-zinc-100 text-center text-[13px] tabular-nums outline-none focus:ring-2 focus:ring-zinc-400"
        />
        <span className="flex flex-col">
          <button type="button" aria-label="Larger text" className={step} onClick={() => setSize(size + 1)}><Plus size={11} /></button>
          <button type="button" aria-label="Smaller text" className={step} onClick={() => setSize(size - 1)}><Minus size={11} /></button>
        </span>
      </div>

      <BarItem label="Bold" side={side} pressed={font.weight >= 600}
        onClick={() => engine.setTextStyle({ weight: nearest(weights, font.weight >= 600 ? 400 : 700) })}>
        <Bold size={17} />
      </BarItem>
      <BarItem
        label="Font weight"
        side={side}
        panel={
          <div role="menu" className="max-h-64 w-36 overflow-y-auto p-1.5">
            {weights.map((w) => (
              <MenuRow key={w} label={`Weight ${w}`} hint={w === font.weight ? "✓" : ""} onClick={() => engine.setTextStyle({ weight: w })} />
            ))}
          </div>
        }
      >
        <span className="text-xs tabular-nums">{font.weight}</span>
      </BarItem>
      <BarItem label="Italic" side={side} pressed={font.italic} disabled={info?.italic === false}
        onClick={() => engine.setTextStyle({ italic: !font.italic })}>
        <Italic size={17} />
      </BarItem>
      <BarItem
        label="Text alignment"
        side={side}
        panel={
          <div className="flex gap-1 p-1.5">
            {TEXT_ALIGN.map(([id, label, Icon]) => (
              <BarItem key={id} label={label} side="top" pressed={align === id} onClick={() => engine.setTextStyle({ align: id })}>
                <Icon size={17} />
              </BarItem>
            ))}
          </div>
        }
      >
        <AlignIcon size={17} />
      </BarItem>
      <BarItem
        label="Spacing"
        side={side}
        panel={
          <div className="flex w-60 flex-col gap-4 p-4">
            <SliderField label="Line height" value={font.lineHeight} min={0.6} max={4} step={0.1}
              onChange={(lineHeight) => engine.setTextStyle({ lineHeight })} />
            <SliderField label="Letter spacing" unit="px" value={font.letterSpacing} min={-10} max={100} step={0.5}
              onChange={(letterSpacing) => engine.setTextStyle({ letterSpacing })} />
            <p className="text-xs text-zinc-400">{Math.round(font.size * 0.75 * 10) / 10} pt text</p>
          </div>
        }
      >
        <UnfoldVertical size={17} />
      </BarItem>
    </>
  );
}

/**
 * The one place for options: floats by the selection (or the text being typed), above it by
 * default, below near the top, and upright beside it at the side edges.
 */
export function SelectionActionBar({
  engine,
  containerRef,
  rightInset = 0,
}: {
  engine: DrawingEngine;
  containerRef: RefObject<HTMLElement | null>;
  /** Width covered by the side panel. */
  rightInset?: number;
}) {
  const state = useEngineState(engine);
  const barRef = useRef<HTMLDivElement>(null);
  const [barSize, setBarSize] = useState<Size>({ width: 0, height: 0 });
  const [area, setArea] = useState<Size>({ width: 0, height: 0 });
  /** How long the bar is along its main axis; the same in either orientation. */
  const [length, setLength] = useState(0);

  useEffect(() => {
    const bar = barRef.current;
    const container = containerRef.current;
    if (!bar || !container) return;
    const observer = new ResizeObserver(() => {
      setBarSize({ width: bar.offsetWidth, height: bar.offsetHeight });
      setArea({ width: container.clientWidth, height: container.clientHeight });
      setLength(bar.children.length * 40);
    });
    observer.observe(bar);
    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef]);

  const draft = state.textDraft;
  const info = state.selectionInfo;
  const style = state.selectionStyle;
  const shape = draft ? null : state.shapeEdit;
  const selected = !draft && state.selectionCount > 0;
  const bounds = draft
    ? { x: draft.matrix[4], y: draft.matrix[5], width: 240, height: draft.font.size * draft.font.lineHeight * draft.matrix[3] }
    : state.selectionBounds;
  const visible =
    barSize.width > 0 && !!bounds && (!!draft || selected) && !state.gestureActive && !state.contextMenu;

  // While hidden the bar stays where it was, so it fades out in place.
  const next = visible ? placeActionBar(bounds!, barSize, { width: area.width - rightInset, height: area.height }, length < area.height - 180) : null;
  const [last, setLast] = useState({ left: 0, top: 0, vertical: false, popoverAbove: false, popoverLeft: false });
  if (next && (next.left !== last.left || next.top !== last.top || next.vertical !== last.vertical ||
      next.popoverAbove !== last.popoverAbove || next.popoverLeft !== last.popoverLeft)) {
    setLast(next);
  }
  const { left, top, vertical, popoverLeft } = next ?? last;
  const above = !!bounds && top < bounds.y;
  const side = vertical ? (popoverLeft ? "left" : "right") : above ? "top" : "bottom";

  const locked = info.locked;
  const color = draft ? draft.color : (style?.color ?? INK);
  const isText = !!draft || info.hasText;
  const textOnly = isText && !info.hasShape && !info.hasStroke;

  return (
    <div
      ref={barRef}
      data-text-ui
      data-panel
      role="toolbar"
      aria-label="Selection options"
      data-vertical={vertical || undefined}
      className="group/bar absolute z-20 flex w-max max-sm:max-w-[calc(100vw-4.5rem)] max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:[&_button]:shrink-0 items-center gap-0.5 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-xl data-[vertical]:flex-col"
      style={{
        left,
        top,
        opacity: visible ? 1 : 0,
        visibility: visible ? "visible" : "hidden",
        pointerEvents: visible ? "auto" : "none",
        transition: `opacity 160ms ease, visibility 0s linear ${visible ? "0s" : "160ms"}`,
      }}
    >
      {/* Re-keyed per selection, so an open panel never carries over. */}
      <div key={draft ? "draft" : state.selectionKey} className="contents">
      {selected && !textOnly && (
        <>
          <BarItem label="Copy" side={side} onClick={() => engine.copySelection()}><Copy size={17} /></BarItem>
          <BarItem label="Cut" side={side} disabled={locked} onClick={() => engine.cutSelection()}><Scissors size={17} /></BarItem>
          <BarItem label="Duplicate" side={side} onClick={() => engine.duplicateSelection()}><CopyPlus size={17} /></BarItem>
          <Divider />
        </>
      )}

      {isText && (
        <>
          <TextControls engine={engine} side={side} />
          <Divider />
        </>
      )}

      {shape && (
        <>
          <BarItem label={shape.active ? "Done editing" : `Edit ${shape.label}`} side={side} pressed={shape.active}
            onClick={() => engine.toggleShapeEdit()}>
            <PencilRuler size={17} />
          </BarItem>
          {(shape.cornerRadius !== null || (shape.active && shape.controls.some((c) => c !== "radius"))) && (
            <BarItem
              label="Shape settings"
              side={side}
              panel={
                <div className="flex w-60 flex-col gap-4 p-4">
                  {shape.cornerRadius !== null && (
                    <SliderField label="Picked corners" unit="px" value={shape.cornerRadius} min={0} max={200}
                      onChange={(radius) => engine.updateShapeParams({ radius })} />
                  )}
                  {shape.active && shape.controls.map((key) => {
                    if (key === "radius" || key === "radii") return null;
                    const c = CONTROLS[key];
                    return (
                      <SliderField key={key} label={c.label} unit={c.unit} min={c.min} max={c.max}
                        value={Math.round((shape.params[key] ?? 0) * c.scale)}
                        onChange={(v) => engine.updateShapeParams({ [key]: v / c.scale })} />
                    );
                  })}
                </div>
              }
            >
              <SlidersHorizontal size={17} />
            </BarItem>
          )}
        </>
      )}

      {selected && (info.hasShape || info.hasStroke) && (
        <BarItem
          label="Line and border"
          side={side}
          disabled={locked}
          panel={
            <div className="flex w-64 flex-col gap-4 p-4">
              <SliderField label="Thickness" unit="px" value={style?.width ?? 4} min={1} max={100}
                onChange={(width) => engine.updateSelectionStyle({ width })} />
              {shape && (
                <>
                  {shape.active && (
                    <span className="text-xs text-zinc-500">
                      {shape.edgePicked ? "Styling the picked edge" : "Click an edge to style it alone"}
                    </span>
                  )}
                  <BorderStyleControl value={shape.border} width={shape.border.width} onChange={(c) => engine.setBorder(c)} />
                </>
              )}
            </div>
          }
        >
          <LineIcon dash={shape?.border.dash ?? "solid"} />
        </BarItem>
      )}

      {!(state.imageId) && (
      <BarItem
        label={isText ? "Text color" : info.hasShape ? "Border color" : "Color"}
        side={side}
        disabled={locked && !draft}
        panel={
          <div className="p-2">
            <ColorPicker engine={engine} value={color} allowTransparent={info.hasShape && !isText && !info.hasStroke}
              onChange={(c) => (draft ? engine.setTextStyle({ color: c }) : engine.updateSelectionStyle({ color: c }))} />
          </div>
        }
      >
        {isText ? (
          <span className="flex flex-col items-center leading-none">
            <span className="text-[15px] font-semibold">A</span>
            <span className="mt-0.5 h-1 w-4 rounded-full" style={{ background: paint(color) }} />
          </span>
        ) : (
          <ColorDot color={color} ring={info.hasShape} />
        )}
      </BarItem>
      )}
      {selected && info.hasShape && !shape?.linear && (
        <BarItem
          label="Fill color"
          side={side}
          disabled={locked}
          panel={
            <div className="p-2">
              <ColorPicker engine={engine} value={style?.fill ?? "transparent"} allowTransparent
                onChange={(fill) => engine.updateSelectionStyle({ fill })} />
            </div>
          }
        >
          <ColorDot color={style?.fill ?? "transparent"} />
        </BarItem>
      )}

      {selected && (
        <>
          <Divider />
          {info.canAlign && (
            <BarItem
              label="Align objects"
              side={side}
              panel={
                <div className="flex gap-0.5 p-1.5">
                  {ALIGNMENTS.map(([id, label, Icon]) => (
                    <BarItem key={id} label={label} onClick={() => engine.align(id)}><Icon size={17} /></BarItem>
                  ))}
                </div>
              }
            >
              <AlignStartVertical size={17} />
            </BarItem>
          )}
          {(info.canGroup || info.grouped) && (
            <BarItem label={info.grouped ? "Ungroup" : "Group"} side={side} onClick={() => engine.toggleGroup()}>
              {info.grouped ? <Ungroup size={17} /> : <Group size={17} />}
            </BarItem>
          )}
          <BarItem label={locked ? "Unlock" : "Lock"} side={side} pressed={locked} onClick={() => engine.toggleLock()}>
            {locked ? <LockOpen size={17} /> : <Lock size={17} />}
          </BarItem>
          {state.mathId && (
            <>
              <BarItem label="Edit equation" side={side} disabled={locked} onClick={() => engine.editEquation(state.mathId!)}>
                <SquarePen size={17} />
              </BarItem>
              <BarItem label="Plot this equation" side={side} onClick={() => {
                const math = engine.getMath(state.mathId!);
                if (math) engine.addExpression(math.latex, true);
              }}>
                <LineChart size={17} />
              </BarItem>
            </>
          )}
          <BarItem label="Flip horizontal" side={side} disabled={locked} onClick={() => engine.mirror("horizontal")}>
            <FlipHorizontal2 size={17} />
          </BarItem>
          <BarItem label="Flip vertical" side={side} disabled={locked} onClick={() => engine.mirror("vertical")}>
            <FlipVertical2 size={17} />
          </BarItem>
          {state.imageId && (
            <BarItem label="Crop" side={side} disabled={locked} onClick={() => openCrop(state.imageId!)}>
              <Crop size={17} />
            </BarItem>
          )}
          <Divider />
          <BarItem label="Export" side={side} onClick={() => openExport({ scope: "objects", ids: state.selectionKey.split("|") })}>
            <Download size={17} />
          </BarItem>
          <BarItem label="Delete" side={side} danger disabled={locked} onClick={() => engine.deleteSelection()}><Trash2 size={17} /></BarItem>
          <BarItem
            label="More"
            side={side}
            panel={
              <div role="menu" className="w-48 p-1.5">
                {textOnly && (
                  <>
                    <MenuRow icon={<Copy size={15} />} label="Copy" onClick={() => engine.copySelection()} />
                    <MenuRow icon={<Scissors size={15} />} label="Cut" disabled={locked} onClick={() => engine.cutSelection()} />
                    <MenuRow icon={<CopyPlus size={15} />} label="Duplicate" onClick={() => engine.duplicateSelection()} />
                  </>
                )}
                <MenuRow icon={<ArrowUpToLine size={15} />} label="Bring to front" onClick={() => engine.arrange("front")} />
                <MenuRow icon={<ArrowDownToLine size={15} />} label="Send to back" onClick={() => engine.arrange("back")} />
              </div>
            }
          >
            <MoreVertical size={17} />
          </BarItem>
        </>
      )}
      </div>
    </div>
  );
}
