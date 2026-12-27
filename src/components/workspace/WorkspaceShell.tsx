"use client";

import { useEffect, useRef, useState } from "react";
import { CropDialog } from "@/features/image/CropDialog";
import { useImageImport } from "@/features/image/useImageImport";
import { Appear } from "@/features/ui/motion";
import { ExportDialog } from "@/features/export/ExportDialog";
import { MainMenu } from "@/features/menus/MainMenu";
import { SidePanel } from "@/features/panels/SidePanel";
import { MeasurePanel } from "@/features/measure/MeasurePanel";
import { ContextMenu } from "@/features/menus/ContextMenu";
import { useSettings } from "@/features/settings/settings";
import { TextEditor } from "@/features/text/TextEditor";
import { SelectionActionBar } from "@/features/tools/SelectionActionBar";
import { useDrawingEngine } from "@/features/tools/useDrawingEngine";
import { useWorkspaceShortcuts } from "@/features/tools/useWorkspaceShortcuts";
import { Toolbar } from "@/features/toolbar/Toolbar";
import { DrawingSurface } from "./DrawingSurface";
import { Guides } from "./Guides";
import { HistoryIsland } from "./HistoryIsland";
import { ZoomIsland } from "./ZoomIsland";

export function WorkspaceShell() {
  const engine = useDrawingEngine();
  useWorkspaceShortcuts(engine);
  const containerRef = useRef<HTMLDivElement>(null);
  useImageImport(engine, containerRef);
  const settings = useSettings();
  const [covered, setCovered] = useState(0);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);
  useEffect(() => {
    engine.setModifiers(settings.modifiers);
  }, [engine, settings.modifiers]);

  return (
    <div ref={containerRef} className="relative h-dvh w-full overflow-hidden">
      <DrawingSurface engine={engine} />
      <Appear show={settings.rulers}>
        <Guides engine={engine} />
      </Appear>
      <TextEditor engine={engine} />
      <SelectionActionBar engine={engine} containerRef={containerRef} rightInset={covered} />

      {/* Floating UI. The wrapper ignores pointer events so the canvas stays drawable around the panels. */}
      <div className={`pointer-events-none absolute inset-x-0 z-30 flex items-start gap-3 p-3 ${settings.rulers ? "left-5 top-5 pr-8" : "top-0"}`}>
        <MainMenu engine={engine} />
      </div>

      <Toolbar engine={engine} containerRef={containerRef} />
      <HistoryIsland engine={engine} show={settings.showHistory} covered={covered} />
      <ZoomIsland engine={engine} raised={settings.rulers} />
      <SidePanel engine={engine} onOpenChange={setCovered} />
      <ExportDialog engine={engine} />
      <CropDialog engine={engine} />
      <ContextMenu engine={engine} />
      <MeasurePanel engine={engine} />
    </div>
  );
}
