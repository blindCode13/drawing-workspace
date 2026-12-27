# Patch 4: Rectangular toolbar

## Apply
1. Copy the contents of this folder over your project root (merge folders, overwrite files).
2. Delete these two files (replaced by the toolbar):
   - `src/features/tools/ToolRail.tsx`
   - `src/features/tools/ToolOptionsPanel.tsx`
3. Run `npm install` (adds `lucide-react`), then `npm run dev`.

## Created
- src/features/toolbar/Toolbar.tsx          (the bar: hold-to-drag, docking, islands, tooltips)
- src/features/toolbar/toolbarLayout.ts     (pure docking / orientation / sliding / panel placement logic)
- src/features/toolbar/toolbarStore.ts      (slots, minimized, placement; saved in localStorage)
- src/features/toolbar/toolCatalog.tsx      (tool list with lucide icons)
- src/features/toolbar/ToolPopover.tsx, ToolControls.tsx, AddToolMenu.tsx, AnchoredPanel.tsx, useElementSize.ts
- src/engine/tools/HandTool.ts, PlaceholderTool.ts

## Modified
- package.json, package-lock.json (lucide-react)
- src/engine/core/DrawingEngine.ts, src/engine/tools/types.ts (new tool ids, hand tool, panBy)
- src/components/workspace/WorkspaceShell.tsx, TopBar.tsx
- src/features/tools/useWorkspaceShortcuts.ts (H, T, S added)

## Deleted
- src/features/tools/ToolRail.tsx
- src/features/tools/ToolOptionsPanel.tsx
