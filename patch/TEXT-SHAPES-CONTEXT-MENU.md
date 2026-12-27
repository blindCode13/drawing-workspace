# Text, shapes and context menu

## Apply
1. Copy `src/` from this zip over your project (merge folders, overwrite files).
2. Delete the files listed under "Deleted". No new dependencies.

## What's in it
- Text tool: click to type; Enter = new line; Ctrl+Enter, Esc or clicking away submits. Double-click text to edit.
- All Google fonts with search, weight, italic, size (px/pt), line height, letter spacing, color.
  Fonts load from fonts.googleapis.com when used (next/font would download every family at build), so they need a connection.
- Shapes: drag to draw, click for a default size, Shift keeps proportions or 45°. Border, fill, transparent, thickness.
- Right-click menu; middle drag pans; wheel zooms (Shift+wheel pans sideways).
- Icon-only selection bar with align, lock and group. Zoom -, typed %, +. Pointer cursor on controls.
- Shortcuts: Ctrl+X cut, Ctrl+G group/ungroup, [ and ] send backward / bring forward.

## Notes
- Align needs two or more objects (a group counts as one).
- Grid and snap settings reset on reload.

## Modified or created
- src/app/api/fonts/route.ts
- src/app/globals.css
- src/components/workspace/DrawingSurface.tsx
- src/components/workspace/TopBar.tsx
- src/components/workspace/WorkspaceShell.tsx
- src/engine/core/DrawingEngine.ts
- src/engine/document/operations.ts
- src/engine/fonts/loader.ts
- src/engine/history/commands.ts
- src/engine/index.ts
- src/engine/input/PointerInput.ts
- src/engine/input/types.ts
- src/engine/objects/geometry.ts
- src/engine/objects/shapes.ts
- src/engine/objects/text.ts
- src/engine/objects/types.ts
- src/engine/rendering/SvgRenderer.ts
- src/engine/selection/SelectionState.ts
- src/engine/selection/groups.ts
- src/engine/selection/hitTest.ts
- src/engine/strokes/types.ts
- src/engine/tools/PenTool.ts
- src/engine/tools/SelectTool.ts
- src/engine/tools/ShapeTool.ts
- src/engine/tools/TextTool.ts
- src/engine/tools/types.ts
- src/features/color/ColorControls.tsx
- src/features/menus/ContextMenu.tsx
- src/features/text/FontPicker.tsx
- src/features/text/TextEditor.tsx
- src/features/text/TextStylePanel.tsx
- src/features/toolbar/Toolbar.tsx
- src/features/toolbar/panels.tsx
- src/features/toolbar/toolCatalog.tsx
- src/features/tools/SelectionActionBar.tsx
- src/features/tools/useWorkspaceShortcuts.ts

## Deleted
- src/engine/tools/PlaceholderTool.ts
- src/features/tools/ToolOptionsPanel.tsx
- src/features/tools/ToolRail.tsx
- src/features/tools/ToolSettingsBar.tsx
