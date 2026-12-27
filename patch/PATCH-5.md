# Patch 5: Toolbar refinements

## Apply
1. Copy the contents of this folder over your project root (merge folders, overwrite files).
2. Nothing to delete. No new dependencies. Run `npm run dev`.
3. Your saved toolbar layout is kept, so the new Lasso tool is not in it: add it with the "+" button.
   (Or clear the site's localStorage key `drawing-workplace.toolbar.v1` to get the new default layout.)

## Created
- src/features/toolbar/usePresence.ts

## Modified
- src/app/globals.css (no text selection, animations)
- src/engine/core/DrawingEngine.ts, index.ts, tools/SelectTool.ts, tools/types.ts (Selection + Lasso tools, no select modes)
- src/features/toolbar/Toolbar.tsx, toolbarLayout.ts, toolbarStore.ts, toolCatalog.tsx,
  ToolControls.tsx, ToolPopover.tsx, AnchoredPanel.tsx
- src/features/tools/ColorSwatches.tsx, SelectionActionBar.tsx, useWorkspaceShortcuts.ts
