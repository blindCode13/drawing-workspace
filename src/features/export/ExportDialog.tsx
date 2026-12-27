"use client";

import { useEffect, useState } from "react";
import type { DrawingEngine, RenderOptions, SvgResult } from "@/engine";
import { download, embedFonts, savePictures, type PictureFormat } from "@/features/boards/exporting";
import { readBoards } from "@/features/boards/boards";
import { Thumbnail } from "@/features/panels/Thumbnail";
import { useSettings } from "@/features/settings/settings";
import { useEngineState } from "@/features/tools/useDrawingEngine";
import { Dialog, heading, Switch } from "@/features/ui/kit";
import { SliderField } from "@/features/ui/SliderField";
import { closeExport, useExportRequest, type ExportRequest } from "./exportStore";

type Format = PictureFormat | "json";

const CHECKER = "repeating-conic-gradient(#d4d4d8 0 25%, #ffffff 0 50%) 50% / 16px 16px";

const chip = (active: boolean) =>
  `flex-1 rounded-lg py-1.5 text-xs uppercase ${active ? "bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200" : "text-zinc-500"}`;

function ExportBody({ engine, request }: { engine: DrawingEngine; request: ExportRequest }) {
  const state = useEngineState(engine);
  const settings = useSettings();
  const board = request.scope === "board";
  const formats: Format[] = board ? ["pdf", "json"] : ["png", "jpg", "svg", "pdf"];
  const [format, setFormat] = useState<Format>(formats[0]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [hideGrid, setHideGrid] = useState(false);
  const [hideGuides, setHideGuides] = useState(false);
  const [transparent, setTransparent] = useState(request.scope === "objects");
  const [scale, setScale] = useState(2);
  const [padding, setPadding] = useState(16);
  const [preview, setPreview] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pageIds = board
    ? state.pages.map((p) => p.id).filter((id) => !excluded.includes(id))
    : [request.scope === "page" ? request.pageId : state.activePageId];
  const seeThrough = transparent && (format === "png" || format === "svg");

  /** The pictures exactly as they will be written. */
  const render = (): SvgResult[] =>
    pageIds.map((pageId) => {
      const options: RenderOptions = {
        pageId,
        objectIds: request.scope === "objects" ? request.ids : undefined,
        background: seeThrough ? null : "page",
        padding: request.scope === "objects" ? padding : undefined,
        grid: state.showGrid && !hideGrid,
        guides: settings.rulers && !hideGuides,
      };
      const picture = engine.renderSvg(options);
      // Keep the default ink readable: it follows the theme only over the theme's own board color.
      if (settings.theme === "dark" && !seeThrough) {
        picture.svg = picture.svg.replaceAll('fill="#ffffff"', 'fill="#1c1c1f"').replaceAll("#111827", "#f4f4f7");
      }
      return picture;
    });

  const signature = [format, pageIds.join(), hideGrid, hideGuides, transparent, padding, state.revision].join("|");
  useEffect(() => {
    if (format === "json") return;
    let live = true;
    void Promise.all(render().map((p) => embedFonts(p.svg))).then((svgs) => {
      if (live) setPreview(svgs.map((svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`));
    });
    return () => {
      live = false;
    };
    // `signature` covers everything the pictures depend on.
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  const { list, current } = readBoards();
  const boardName = list.find((b) => b.id === current)?.name ?? "Board";
  const document_ = () => {
    const file = engine.exportDocument(boardName);
    return { ...file, pages: file.pages.filter((p) => !excluded.includes(p.id)) };
  };

  const run = async () => {
    setBusy(true);
    setError("");
    const pageName = state.pages.find((p) => p.id === pageIds[0])?.name;
    const name = board ? boardName : request.scope === "page" ? `${boardName} - ${pageName}` : `${boardName} - selection`;
    try {
      if (format === "json") {
        download(new Blob([JSON.stringify(document_(), null, 2)], { type: "application/json" }), `${name}.json`);
      } else await savePictures(render(), format, scale, name);
      closeExport();
    } catch (e) {
      setError((e as Error).message || "Export failed");
    } finally {
      setBusy(false);
    }
  };

  const data = format === "json" ? document_() : null;
  const count = (p: { layers: { objects: unknown[] }[] }) => p.layers.reduce((n, l) => n + l.objects.length, 0);

  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      <div className="flex h-[420px] min-w-0 flex-1 flex-col items-center gap-3 overflow-auto rounded-xl bg-zinc-100 p-4">
        {data ? (
          <div className="w-full text-[13px]">
            <p className="mb-3 text-zinc-500">The whole board: every object, page setup and layer. Import it to get the board back.</p>
            {data.pages.map((p) => (
              <div key={p.id} className="mb-2 rounded-lg bg-white p-3">
                <p className="font-medium">{p.name}</p>
                <p className="text-xs text-zinc-500">{p.size?.label ?? "Infinite"} · {p.layers.length} layers · {count(p)} objects</p>
              </div>
            ))}
          </div>
        ) : preview.length === 0 || pageIds.length === 0 ? (
          <p className="m-auto text-sm text-zinc-400">{pageIds.length ? "Preparing preview…" : "No pages selected"}</p>
        ) : (
          preview.map((source, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} alt={`Preview ${i + 1}`} src={source}
              className={`max-w-full shrink-0 object-contain shadow-md ${preview.length > 1 ? "max-h-[260px]" : "m-auto max-h-full min-h-0"}`}
              style={{ background: CHECKER }} />
          ))
        )}
      </div>

      <div className="flex w-full flex-col gap-4 sm:w-60">
        <div className="flex gap-1 rounded-xl bg-zinc-100 p-1">
          {formats.map((f) => (
            <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)} className={chip(format === f)}>{f}</button>
          ))}
        </div>

        {board && (
          <div>
            <p className={`${heading} mb-2`}>Pages</p>
            <div className="flex max-h-44 flex-col gap-1 overflow-y-auto">
              {state.pages.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg p-1 text-[13px] hover:bg-zinc-100">
                  <input type="checkbox" className="h-4 w-4 accent-zinc-500" checked={!excluded.includes(p.id)}
                    onChange={() => setExcluded((x) => (x.includes(p.id) ? x.filter((v) => v !== p.id) : [...x, p.id]))} />
                  <Thumbnail engine={engine} pageId={p.id} className="h-8 w-11 shrink-0" />
                  <span className="truncate">{p.name}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {format !== "json" && (
          <>
            {state.showGrid && <Switch label="Hide grid" checked={hideGrid} onChange={setHideGrid} />}
            {settings.rulers && <Switch label="Hide guides" checked={hideGuides} onChange={setHideGuides} />}
            {(format === "png" || format === "svg") && <Switch label="Transparent background" checked={transparent} onChange={setTransparent} />}
            {(format === "png" || format === "jpg") && (
              <div className="flex gap-1 rounded-xl bg-zinc-100 p-1">
                {[1, 2, 3].map((s) => (
                  <button key={s} type="button" aria-pressed={scale === s} onClick={() => setScale(s)} className={chip(scale === s)}>{s}x</button>
                ))}
              </div>
            )}
            {request.scope === "objects" && (
              <SliderField label="Padding" unit="px" value={padding} min={0} max={120} onChange={setPadding} />
            )}
          </>
        )}

        {error && <p role="alert" className="text-xs text-red-500">{error}</p>}
        <button type="button" onClick={() => void run()} disabled={busy || pageIds.length === 0}
          className="mt-auto h-10 rounded-xl bg-zinc-200 text-[13px] font-medium text-zinc-900 hover:bg-zinc-300 disabled:opacity-40">
          {busy ? "Exporting…" : `Export ${format.toUpperCase()}`}
        </button>
      </div>
    </div>
  );
}

export function ExportDialog({ engine }: { engine: DrawingEngine }) {
  const request = useExportRequest();
  // Kept while the dialog fades out.
  const [shown, setShown] = useState(request);
  if (request && request !== shown) setShown(request);
  const title = shown?.scope === "board" ? "Export board" : shown?.scope === "page" ? "Export page" : "Export selection";

  return (
    <Dialog open={!!request} title={title} onClose={closeExport} wide>
      {shown && <ExportBody engine={engine} request={shown} />}
    </Dialog>
  );
}
