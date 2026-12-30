"use client";

import { useEffect, useRef, useState } from "react";
import { GraphOverlay } from "@/features/graph/GraphOverlay";
import { BoardEquation } from "@/features/math/BoardEquation";
import { EquationKeyboard } from "@/features/math/EquationKeyboard";
import { CropDialog } from "@/features/image/CropDialog";
import { useImageImport } from "@/features/image/useImageImport";
import { Appear } from "@/features/ui/motion";
import { ExportDialog } from "@/features/export/ExportDialog";
import { MainMenu } from "@/features/menus/MainMenu";
import { SidePanel } from "@/features/panels/SidePanel";
import { MeasurePanel } from "@/features/measure/MeasurePanel";
import { ContextMenu } from "@/features/menus/ContextMenu";
import { useArrangement, cornerClass } from "@/features/layout/useArrangement";
import { useIsMobile } from "@/features/layout/useIsMobile";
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

export function WorkspaceShell({ boardId }: { boardId: string }) {
  const engine = useDrawingEngine(boardId);
  useWorkspaceShortcuts(engine);
  const containerRef = useRef<HTMLDivElement>(null);
  useImageImport(engine, containerRef);
  const settings = useSettings();
  const mobile = useIsMobile();
  const layout = useArrangement(mobile);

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
      <GraphOverlay engine={engine} containerRef={containerRef} />
      <TextEditor engine={engine} />
      <BoardEquation engine={engine} />
      <SelectionActionBar engine={engine} containerRef={containerRef} rightInset={mobile ? 48 : 0} />

      {/* The board menu and zoom move out of the toolbar's way; they fade in at their new corner. */}
      <div key={layout.menu} data-dock="menu" className={`anim-in z-30 w-max has-[[role=menu]]:z-40 ${cornerClass(layout.menu, settings.rulers)}`}>
        <MainMenu engine={engine} boardId={boardId} corner={layout.menu} compact={mobile} />
      </div>
      <Toolbar engine={engine} containerRef={containerRef} />
      <ZoomIsland key={layout.zoom} engine={engine} compact={mobile} className={cornerClass(layout.zoom, settings.rulers)} />
      <HistoryIsland engine={engine} show={settings.showHistory} />
      <SidePanel engine={engine} side={layout.panel} />
      <ExportDialog engine={engine} />
      <CropDialog engine={engine} />
      <EquationKeyboard />
      <ContextMenu engine={engine} />
      <MeasurePanel engine={engine} place={layout.measure} />
    </div>
  );
}
