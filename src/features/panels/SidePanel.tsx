"use client";

import { useIsMobile } from "@/features/layout/useIsMobile";
import { useWindowWidth } from "@/features/layout/useWindowWidth";
import {
  ArrowDownToLine, ArrowUpToLine, ChevronRight, ClipboardPaste, Copy, CopyPlus, Download, Eye, EyeOff,
  FileText, Grid3x3, Image as ImageIcon, Layers, Lock, LockOpen, MoreHorizontal, Pencil, Plus, Settings2,
  Shapes, Sigma, Trash2, Type, PenTool, X,
} from "lucide-react";
import {
  useEffect, useState, type DragEvent, type MouseEvent, type PointerEvent, type ReactNode,
} from "react";
import type { DrawingEngine, LayerInfo, ObjectInfo, PageInfo } from "@/engine";
import { openExport } from "@/features/export/exportStore";
import { PageSetupDialog } from "@/features/menus/Dialogs";
import { updateSettings, useSettings } from "@/features/settings/settings";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { card, MenuList, MenuRow, useClickPanel } from "@/features/ui/kit";
import { Collapsible, Floating, type Anchor } from "@/features/ui/motion";
import { GraphPanel } from "@/features/graph/GraphPanel";
import { GridPanel } from "./GridPanel";
import { Thumbnail } from "./Thumbnail";

type Tab = "layers" | "pages" | "grid" | "graph";

const FxIcon = ({ size = 18 }: { size?: number }) => (
  <span aria-hidden className="font-serif italic leading-none" style={{ fontSize: size - 2 }}>f(x)</span>
);

const TABS = [
  { id: "layers", label: "Layers", Icon: Layers },
  { id: "pages", label: "Pages", Icon: FileText },
  { id: "grid", label: "Grid", Icon: Grid3x3 },
  { id: "graph", label: "Graph", Icon: FxIcon },
] as const;

const SHARE = { min: 0.1, max: 0.5 };
/** Phones have no room for a share of the screen: the panel is a fixed sheet beside its tabs. */
const PHONE_WIDTH = 256;

/** A right-click menu to show: where the pointer was, and what it offers. */
interface Context {
  anchor: Anchor;
  items: (close: () => void) => ReactNode;
}

type OpenContext = (event: MouseEvent, items: Context["items"]) => void;

const iconButton = "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900";

/** The three-dot button of a row; always visible. */
function RowMenu({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const { open, setOpen, anchor } = useClickPanel();
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={(node) => { anchor.current = node; setElement(node); }} onDoubleClick={(e) => e.stopPropagation()}>
      <button type="button" aria-label={label} aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className={`${iconButton} ${open ? "bg-zinc-200 text-zinc-900" : ""}`}>
        <MoreHorizontal size={15} />
      </button>
      <Floating anchor={element} open={open} side="left" className={card}>
        <div role="menu" className="w-44 p-1.5" onClick={(e) => e.stopPropagation()}>
          <MenuList>{children(() => setOpen(false))}</MenuList>
        </div>
      </Floating>
    </div>
  );
}

interface Dragged {
  kind: "page" | "layer" | "object";
  id: string;
}

/** Drag to restack. Rows are listed top first; a line shows where the dragged row will go. */
function useDrag() {
  const [dragged, setDragged] = useState<Dragged | null>(null);
  const [over, setOver] = useState<{ id: string; below: boolean } | null>(null);
  const end = () => {
    setDragged(null);
    setOver(null);
  };
  return function row(
    self: Dragged,
    accepts: Dragged["kind"][],
    drop: (dragged: Dragged, below: boolean) => void,
  ) {
    const target = !!dragged && accepts.includes(dragged.kind) && dragged.id !== self.id;
    return {
      lifted: dragged?.id === self.id,
      line: over?.id === self.id ? (over.below ? "bottom" : "top") : null,
      props: {
        draggable: true,
        onDragStart: (e: DragEvent) => {
          e.stopPropagation();
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", self.id);
          setDragged(self);
        },
        onDragOver: (e: DragEvent) => {
          if (!target) return;
          e.preventDefault();
          e.stopPropagation();
          const box = e.currentTarget.getBoundingClientRect();
          setOver({ id: self.id, below: e.clientY > box.top + box.height / 2 });
        },
        onDrop: (e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          if (target) drop(dragged!, over?.below ?? false);
          end();
        },
        onDragEnd: end,
      },
    } as const;
  };
}

const DropLine = ({ at }: { at: "top" | "bottom" }) => (
  <span className={`pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-full bg-zinc-500 ${at === "top" ? "-top-0.5" : "-bottom-0.5"}`} />
);

const rowClass = (active: boolean, lifted: boolean) =>
  `relative cursor-pointer rounded-xl transition-[background-color,opacity] ${active ? "bg-zinc-200" : "hover:bg-zinc-100"} ${lifted ? "opacity-40" : ""}`;

/** A name that turns into a field while renaming. */
function Name({ value, editing, dim, onDone }: { value: string; editing: boolean; dim?: boolean; onDone: (name: string) => void }) {
  if (!editing) return <span className={`min-w-0 flex-1 truncate text-[13px] ${dim ? "text-zinc-400" : ""}`}>{value}</span>;
  return (
    <input type="text" autoFocus defaultValue={value} aria-label="Name" onClick={(e) => e.stopPropagation()}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => onDone(e.target.value.trim() || value)}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.currentTarget.value = value;
        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
      }}
      className="min-w-0 flex-1 rounded-md bg-white px-1.5 text-[13px] outline-none ring-2 ring-zinc-400" />
  );
}

/** Asks for a second click, for things that can't be undone. */
function DeleteRow({ disabled, confirm, onDelete }: { disabled?: boolean; confirm?: boolean; onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <MenuRow icon={<Trash2 size={15} />} label={sure ? "Click to confirm" : "Delete"} danger disabled={disabled}
      onClick={() => (sure || !confirm ? onDelete() : setSure(true))} />
  );
}

function PageList({ engine, context }: { engine: DrawingEngine; context: OpenContext }) {
  const { pages, activePageId, clip } = useEngineState(engine);
  const { thumbnails } = useSettings();
  const [setup, setSetup] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const drag = useDrag();

  const actions = (page: PageInfo, close: () => void) => {
    const then = (work: () => void) => () => {
      close();
      work();
    };
    return (
      <>
        <MenuRow icon={<Settings2 size={15} />} label="Page setup" onClick={then(() => setSetup(page.id))} />
        <MenuRow icon={<Pencil size={15} />} label="Rename" onClick={then(() => setRenaming(page.id))} />
        <MenuRow icon={<Copy size={15} />} label="Copy" onClick={then(() => engine.copyPage(page.id))} />
        <MenuRow icon={<ClipboardPaste size={15} />} label="Paste after" disabled={!clip.page} onClick={then(() => engine.pastePage(page.id))} />
        <MenuRow icon={<CopyPlus size={15} />} label="Duplicate" onClick={then(() => engine.duplicatePage(page.id))} />
        <MenuRow icon={<Download size={15} />} label="Export page" onClick={then(() => openExport({ scope: "page", pageId: page.id }))} />
        <DeleteRow confirm disabled={pages.length < 2} onDelete={then(() => engine.deletePage(page.id))} />
      </>
    );
  };

  return (
    <>
      {pages.map((page, index) => {
        const row = drag({ kind: "page", id: page.id }, ["page"], (dragged, below) => {
          const from = pages.findIndex((p) => p.id === dragged.id);
          const to = index + (below ? 1 : 0);
          engine.movePage(dragged.id, to > from ? to - 1 : to);
        });
        const active = page.id === activePageId;
        return (
          <div key={page.id} {...row.props} data-row="page" onClick={() => engine.switchPage(page.id)}
            onContextMenu={(e) => context(e, (close) => actions(page, close))}
            aria-current={active ? "page" : undefined}
            className={`anim-row p-1.5 ${rowClass(active, row.lifted)}`}>
            {row.line && <DropLine at={row.line} />}
            {thumbnails && <Thumbnail engine={engine} pageId={page.id} className="mb-1 aspect-[16/10] w-full" />}
            <div className="flex items-center gap-2 pl-1" onDoubleClick={() => setRenaming(page.id)}>
              <span className="text-xs tabular-nums text-zinc-400">{index + 1}</span>
              <Name value={page.name} editing={renaming === page.id}
                onDone={(name) => { engine.updatePage(page.id, { name }); setRenaming(null); }} />
              <RowMenu label={`Options for ${page.name}`}>{(close) => actions(page, close)}</RowMenu>
            </div>
          </div>
        );
      })}
      <PageSetupDialog engine={engine} pageId={setup} onClose={() => setSetup(null)} />
    </>
  );
}

const TYPE_ICONS = { stroke: PenTool, shape: Shapes, text: Type, image: ImageIcon, math: Sigma };

/** Layers, each opening to its objects, stacked as on the page: top first. */
function LayerList({ engine, context, collapsed, setCollapsed }: {
  engine: DrawingEngine;
  context: OpenContext;
  collapsed: string[];
  setCollapsed: (next: string[]) => void;
}) {
  const { layers, activeLayerId, activePageId, clip } = useEngineState(engine);
  const { thumbnails } = useSettings();
  const [renaming, setRenaming] = useState<string | null>(null);
  const drag = useDrag();
  const shown = [...layers].reverse();

  const layerActions = (layer: LayerInfo, close: () => void) => {
    const then = (work: () => void) => () => {
      close();
      work();
    };
    return (
      <>
        <MenuRow icon={<Pencil size={15} />} label="Rename" onClick={then(() => setRenaming(layer.id))} />
        <MenuRow icon={<Copy size={15} />} label="Copy" onClick={then(() => engine.copyLayer(layer.id))} />
        <MenuRow icon={<ClipboardPaste size={15} />} label="Paste layer" disabled={!clip.layer} onClick={then(() => engine.pasteLayer())} />
        <MenuRow icon={<CopyPlus size={15} />} label="Duplicate" onClick={then(() => engine.duplicateLayer(layer.id))} />
        <MenuRow icon={layer.locked ? <LockOpen size={15} /> : <Lock size={15} />} label={layer.locked ? "Unlock" : "Lock"}
          onClick={then(() => engine.updateLayer(layer.id, { locked: !layer.locked }))} />
        <MenuRow icon={layer.visible ? <EyeOff size={15} /> : <Eye size={15} />} label={layer.visible ? "Hide" : "Show"}
          onClick={then(() => engine.updateLayer(layer.id, { visible: !layer.visible }))} />
        <DeleteRow disabled={layers.length < 2} onDelete={then(() => engine.deleteLayer(layer.id))} />
      </>
    );
  };

  const objectActions = (object: ObjectInfo, close: () => void) => {
    const then = (work: () => void) => () => {
      close();
      work();
    };
    // Act on the whole selection when the object is part of it.
    const pick = (work: () => void) => then(() => {
      if (!object.selected) engine.selectObject(object.id);
      work();
    });
    return (
      <>
        <MenuRow icon={<Pencil size={15} />} label="Rename" onClick={then(() => setRenaming(object.id))} />
        <MenuRow icon={<Copy size={15} />} label="Copy" disabled={!object.visible} onClick={pick(() => engine.copySelection())} />
        <MenuRow icon={<ClipboardPaste size={15} />} label="Paste" onClick={then(() => engine.paste())} />
        <MenuRow icon={<CopyPlus size={15} />} label="Duplicate" disabled={!object.visible} onClick={pick(() => engine.duplicateSelection())} />
        <MenuRow icon={<ArrowUpToLine size={15} />} label="Bring to front" disabled={!object.visible} onClick={pick(() => engine.arrange("front"))} />
        <MenuRow icon={<ArrowDownToLine size={15} />} label="Send to back" disabled={!object.visible} onClick={pick(() => engine.arrange("back"))} />
        <DeleteRow disabled={object.locked} onDelete={then(() => engine.deleteObject(object.id))} />
      </>
    );
  };

  return (
    <>
      {shown.map((layer, index) => {
        const open = !collapsed.includes(layer.id);
        const row = drag({ kind: "layer", id: layer.id }, ["layer", "object"], (dragged, below) => {
          // An object dropped on a layer goes to the top of it.
          if (dragged.kind === "object") return engine.moveObject(dragged.id, layer.id, layer.objects.length);
          const from = shown.findIndex((l) => l.id === dragged.id);
          let to = index + (below ? 1 : 0);
          if (to > from) to -= 1;
          engine.moveLayer(dragged.id, layers.length - 1 - to);
        });
        const objects = [...layer.objects].reverse();
        return (
          <div key={layer.id} className="anim-row">
            <div {...row.props} data-row="layer" onClick={() => engine.setActiveLayer(layer.id)}
              onContextMenu={(e) => context(e, (close) => layerActions(layer, close))}
              aria-current={layer.id === activeLayerId || undefined}
              className={`flex items-center gap-1.5 p-1 ${rowClass(layer.id === activeLayerId, row.lifted)}`}>
              {row.line && <DropLine at={row.line} />}
              <button type="button" aria-label={open ? "Collapse layer" : "Expand layer"} aria-expanded={open} className={`${iconButton} w-5!`}
                onClick={(e) => { e.stopPropagation(); setCollapsed(open ? [...collapsed, layer.id] : collapsed.filter((id) => id !== layer.id)); }}>
                <ChevronRight size={14} className={`transition-transform ${open ? "rotate-90" : ""}`} />
              </button>
              {thumbnails && <Thumbnail engine={engine} pageId={activePageId} layerId={layer.id} className="h-8 w-10 shrink-0 @max-[11rem]:hidden" />}
              <span className="flex min-w-0 flex-1 items-center" onDoubleClick={() => setRenaming(layer.id)}>
                <Name value={layer.name} editing={renaming === layer.id} dim={!layer.visible}
                  onDone={(name) => { engine.updateLayer(layer.id, { name }); setRenaming(null); }} />
              </span>
              <button type="button" aria-label={layer.locked ? "Unlock layer" : "Lock layer"} className={`${iconButton} @max-[11rem]:hidden`}
                onClick={(e) => { e.stopPropagation(); engine.updateLayer(layer.id, { locked: !layer.locked }); }}>
                {layer.locked ? <Lock size={13} /> : <LockOpen size={13} className="opacity-30" />}
              </button>
              <button type="button" aria-label={layer.visible ? "Hide layer" : "Show layer"} className={`${iconButton} @max-[11rem]:hidden`}
                onClick={(e) => { e.stopPropagation(); engine.updateLayer(layer.id, { visible: !layer.visible }); }}>
                {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
              <RowMenu label={`Options for ${layer.name}`}>{(close) => layerActions(layer, close)}</RowMenu>
            </div>

            <Collapsible open={open}>
              <div className="ml-3.5 flex flex-col gap-0.5 border-l border-zinc-200 py-0.5 pl-1.5">
                {objects.length === 0 && <p className="px-2 py-1 text-xs text-zinc-400">Empty</p>}
                {objects.map((object, position) => {
                  const item = drag({ kind: "object", id: object.id }, ["object"], (dragged, below) =>
                    // The list is top first; the layer counts from the bottom.
                    engine.moveObject(dragged.id, layer.id, objects.length - position - (below ? 1 : 0)),
                  );
                  const Icon = TYPE_ICONS[object.type];
                  return (
                    <div key={object.id} {...item.props} data-row="object"
                      onClick={(e) => engine.selectObject(object.id, e.shiftKey || e.ctrlKey || e.metaKey)}
                      onContextMenu={(e) => context(e, (close) => objectActions(object, close))}
                      aria-current={object.selected || undefined}
                      className={`anim-row flex items-center gap-1.5 py-0.5 pl-1.5 pr-1 ${rowClass(object.selected, item.lifted)}`}>
                      {item.line && <DropLine at={item.line} />}
                      {thumbnails ? (
                        <Thumbnail engine={engine} pageId={activePageId} objectId={object.id} className="h-6 w-7 shrink-0" />
                      ) : (
                        <Icon size={14} className="shrink-0 text-zinc-400" />
                      )}
                      <span className="flex min-w-0 flex-1 items-center" onDoubleClick={() => setRenaming(object.id)}>
                        <Name value={object.name} editing={renaming === object.id} dim={!object.visible}
                          onDone={(name) => { engine.updateObject(object.id, { name }); setRenaming(null); }} />
                      </span>
                      <button type="button" aria-label={object.locked ? "Unlock object" : "Lock object"} className={iconButton}
                        onClick={(e) => { e.stopPropagation(); engine.updateObject(object.id, { locked: !object.locked }); }}>
                        {object.locked ? <Lock size={12} /> : <LockOpen size={12} className="opacity-30" />}
                      </button>
                      <button type="button" aria-label={object.visible ? "Hide object" : "Show object"} className={iconButton}
                        onClick={(e) => { e.stopPropagation(); engine.updateObject(object.id, { visible: !object.visible }); }}>
                        {object.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <RowMenu label={`Options for ${object.name}`}>{(close) => objectActions(object, close)}</RowMenu>
                    </div>
                  );
                })}
              </div>
            </Collapsible>
          </div>
        );
      })}
    </>
  );
}

/**
 * A panel docked to the right edge with its tabs grown out of its side. Closed, it slides away
 * and leaves the tabs on the screen edge.
 */
export function SidePanel({ engine, side }: {
  engine: DrawingEngine;
  /** Which edge it lives on; it moves over when the toolbar takes its place. */
  side: "left" | "right";
}) {
  const left = side === "left";
  const state = useEngineState(engine);
  const settings = useSettings();
  const [tab, setTab] = useState<Tab | null>(null);
  const [shown, setShown] = useState<Tab>("layers");
  if (tab && tab !== shown) setShown(tab);
  const [dragShare, setDragShare] = useState<number | null>(null);
  const mobile = useIsMobile();
  const windowWidth = useWindowWidth();
  const [menu, setMenu] = useState<Context | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const share = Math.min(SHARE.max, Math.max(SHARE.min, dragShare ?? settings.panelShare));
  const width = mobile ? Math.min(PHONE_WIDTH, windowWidth - 64) : Math.round(share * windowWidth);
  const open = tab !== null;

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (!(event.target as Element).closest("[data-floating]")) setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [menuOpen]);

  const context: OpenContext = (event, items) => {
    event.preventDefault();
    event.stopPropagation();
    const { clientX, clientY } = event;
    setMenu({ anchor: { getBoundingClientRect: () => new DOMRect(clientX, clientY, 0, 0) }, items });
    setMenuOpen(true);
  };

  const thumbnailsRow = (close: () => void) => (
    <MenuRow icon={<ImageIcon size={15} />} label="Thumbnails" checked={settings.thumbnails}
      onClick={() => { updateSettings({ thumbnails: !settings.thumbnails }); close(); }} />
  );
  // What right-clicking the empty part of the panel offers.
  const background = (close: () => void) => {
    const then = (work: () => void) => () => {
      close();
      work();
    };
    if (shown === "pages") {
      return (
        <>
          <MenuRow icon={<Plus size={15} />} label="Add page" onClick={then(() => engine.addPage())} />
          <MenuRow icon={<ClipboardPaste size={15} />} label="Paste page" disabled={!state.clip.page} onClick={then(() => engine.pastePage())} />
          {thumbnailsRow(close)}
        </>
      );
    }
    if (shown === "layers") {
      return (
        <>
          <MenuRow icon={<Plus size={15} />} label="Add layer" onClick={then(() => engine.addLayer())} />
          <MenuRow icon={<ClipboardPaste size={15} />} label="Paste layer" disabled={!state.clip.layer} onClick={then(() => engine.pasteLayer())} />
          <MenuRow icon={<ClipboardPaste size={15} />} label="Paste objects" disabled={!state.hasClipboard} onClick={then(() => engine.paste())} />
          <MenuRow icon={<ChevronRight size={15} />} label="Collapse all" onClick={then(() => setCollapsed(state.layers.map((l) => l.id)))} />
          <MenuRow icon={<ChevronRight size={15} className="rotate-90" />} label="Expand all" onClick={then(() => setCollapsed([]))} />
          {thumbnailsRow(close)}
        </>
      );
    }
    if (shown === "graph") {
      return <MenuRow icon={<Plus size={15} />} label="Add equation" onClick={then(() => void engine.addExpression())} />;
    }
    return (
      <MenuRow icon={<Grid3x3 size={15} />} label="Show grid" checked={state.showGrid} onClick={then(() => engine.toggleGrid())} />
    );
  };

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragShare(share);
  };
  const resize = (event: PointerEvent<HTMLDivElement>) => {
    if (dragShare === null) return;
    const wanted = (left ? event.clientX : innerWidth - event.clientX) / innerWidth;
    setDragShare(Math.min(SHARE.max, Math.max(SHARE.min, wanted)));
  };
  const endResize = () => {
    if (dragShare === null) return;
    updateSettings({ panelShare: dragShare });
    setDragShare(null);
  };

  return (
    <div key={side} className={`anim-tab pointer-events-none absolute bottom-3 top-3 z-30 ${left ? "left-0" : "right-0"}`}
      style={{
        width,
        transform: open ? "none" : `translateX(${left ? "-" : ""}100%)`,
        transition: "transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)",
      }}>
      {/* Tabs, fused to the panel's left edge. */}
      <div data-dock="tabs" data-side={side} className={`panel-tabs pointer-events-auto absolute top-1/2 z-10 flex -translate-y-1/2 flex-col gap-1 border border-zinc-200 bg-white p-1.5 ${
        left ? "left-full rounded-r-2xl border-l-0" : "right-full rounded-l-2xl border-r-0"
      }`}>
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-label={label} title={label} aria-pressed={tab === id}
            onClick={() => setTab((current) => (current === id ? null : id))}
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${tab === id ? "bg-zinc-200 text-zinc-900" : "text-zinc-500 hover:bg-zinc-100"}`}>
            <Icon size={18} />
          </button>
        ))}
      </div>

      <aside data-panel aria-label={TABS.find((t) => t.id === shown)!.label} inert={!open}
        onContextMenu={(e) => context(e, background)}
        className={`pointer-events-auto relative flex h-full flex-col border border-zinc-200 bg-white shadow-xl ${
          left ? "rounded-r-2xl border-l-0" : "rounded-l-2xl border-r-0"
        }`}>
        {!mobile && (
          <div role="separator" aria-label="Resize panel" aria-orientation="vertical"
            onPointerDown={startResize} onPointerMove={resize} onPointerUp={endResize} onPointerCancel={endResize}
            className={`group absolute bottom-6 top-6 w-2 cursor-col-resize touch-none ${left ? "-right-1" : "-left-1"}`}>
            <span className="mx-auto block h-full w-0.5 rounded-full group-hover:bg-zinc-400 group-active:bg-zinc-500" />
          </div>
        )}
        <header className="flex items-center justify-between border-b border-zinc-200 py-2.5 pl-4 pr-3">
          <h2 className="text-sm font-semibold">
            {TABS.find((t) => t.id === shown)!.label}
            {(shown === "pages" || shown === "layers") && (
              <span className="ml-2 text-xs font-normal text-zinc-400">{shown === "pages" ? state.pages.length : state.layers.length}</span>
            )}
          </h2>
          <button type="button" aria-label="Close panel" onClick={() => setTab(null)} className={iconButton}>
            <X size={15} />
          </button>
        </header>
        <div key={shown} className="anim-tab @container flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden p-2">
          {shown === "pages" && <PageList engine={engine} context={context} />}
          {shown === "layers" && <LayerList engine={engine} context={context} collapsed={collapsed} setCollapsed={setCollapsed} />}
          {shown === "grid" && <GridPanel engine={engine} />}
          {shown === "graph" && <GraphPanel engine={engine} active={open} />}
        </div>
        {(shown === "pages" || shown === "layers") && (
          <footer className="border-t border-zinc-200 p-2">
            <button type="button" onClick={() => (shown === "pages" ? engine.addPage() : engine.addLayer())}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-100 text-[13px] font-medium hover:bg-zinc-200">
              <Plus size={16} /> Add {shown === "pages" ? "page" : "layer"}
            </button>
          </footer>
        )}
      </aside>

      <Floating anchor={menu?.anchor ?? null} open={menuOpen} side="bottom" className={card}>
        <div role="menu" className="pointer-events-auto w-48 p-1.5">
          <MenuList>{menu?.items(() => setMenuOpen(false))}</MenuList>
        </div>
      </Floating>
    </div>
  );
}
