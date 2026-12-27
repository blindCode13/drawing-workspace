# Patch 2: Tool system, selection, and object transform controls

## Apply

1. Copy the contents of this folder over your project root (merge folders, overwrite files).
2. Delete these two files (replaced by the new UI):
   - `src/features/tools/ToolSettingsBar.tsx`
   - `src/features/tools/useHistoryShortcuts.ts`
3. No new dependencies. Run `npm run dev`.

## Created
- src/components/workspace/TopBar.tsx
- src/engine/geometry/matrix.ts, polygon.ts
- src/engine/objects/geometry.ts
- src/engine/rendering/types.ts
- src/engine/selection/SelectionState.ts, frame.ts, hitTest.ts
- src/engine/tools/types.ts, cursors.ts, PenTool.ts, EraserTool.ts, SelectTool.ts
- src/features/tools/ToolRail.tsx, ToolOptionsPanel.tsx, icons.tsx, useWorkspaceShortcuts.ts

## Modified
- src/components/workspace/DrawingSurface.tsx, WorkspaceShell.tsx
- src/engine/core/DrawingEngine.ts (now hosts tools), index.ts
- src/engine/document/operations.ts, history/History.ts, history/commands.ts
- src/engine/input/PointerInput.ts, input/types.ts (hover + modifier keys)
- src/engine/objects/types.ts (objects carry a `transform` matrix)
- src/engine/rendering/SvgRenderer.ts (object transforms + screen-space overlay)

## Deleted
- src/features/tools/ToolSettingsBar.tsx
- src/features/tools/useHistoryShortcuts.ts
