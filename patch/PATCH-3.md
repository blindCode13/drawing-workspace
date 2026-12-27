# Patch 3: Drag-to-pan, rotate cursor fix, selection action bar

## Apply
1. Copy the contents of this folder over your project root (merge folders, overwrite files).
2. Nothing to delete. No new dependencies. Run `npm run dev`.

## Created
- src/features/tools/SelectionActionBar.tsx
- src/features/tools/ColorSwatches.tsx
- src/features/tools/actionBarPlacement.ts

## Modified
- src/engine/core/DrawingEngine.ts (pan, duplicate/copy/paste, style editing, richer state)
- src/engine/input/PointerInput.ts, input/types.ts (right/middle-button pan)
- src/engine/tools/cursors.ts (rotate cursor turned 180°), tools/types.ts, tools/SelectTool.ts
- src/engine/history/History.ts, history/commands.ts, document/operations.ts
- src/engine/rendering/SvgRenderer.ts (path lookup no longer relies on a DOM global)
- src/features/tools/ToolOptionsPanel.tsx, icons.tsx, useWorkspaceShortcuts.ts
- src/components/workspace/WorkspaceShell.tsx
