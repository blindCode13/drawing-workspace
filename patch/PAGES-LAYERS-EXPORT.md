# Pages, layers, export preview and board import

Apply on top of the dark-theme-boards-pens patch: copy `src/` over your project, then delete the files listed under "Deleted". No new dependencies.

## What's in it
- Menus, popovers, submenus, dialogs, panels and islands animate both in and out.
- Colors keep their order while a picker is open (they reorder next time), with the pen panel's spacing everywhere.
- Pen type opens on click, beside the pen settings.
- Text box frame follows while you drag a side.
- Undo/redo always sit on their own island next to the toolbar (hide it under View). Count and zoom moved to bottom left.
- Corner radius dots sit further in from the corners.
- Option bar panels open on click and away from the object. Copy, cut and duplicate come first (under More for text).
- Right-edge island: Layers and Pages, each in a floating side panel with thumbnails, drag to restack and a fixed Add button.
- Export with preview: board (PDF of the pages you pick, or JSON), page and selection (PNG, JPG, SVG, PDF).
- Import board (menu next to Drawing Workspace) opens a JSON file as a new board.

## Board JSON
`{ type, version: 2, name, savedAt, settings, activePageId, pages: [{ id, name, size, background, viewport, layers: [{ id, name, visible, locked, opacity, objects }] }] }`
Older saved drawings load automatically as a one-page board.

## Notes
- Undo history is per page. Layer add, delete and reorder can be undone; page changes and layer rename, hide and lock can't.
- New drawing goes on the selected layer; a hidden or locked layer accepts none.
- Drag to restack uses the mouse, not touch.
- PDF pages are images, not vector. Web fonts need a connection to be embedded.
- Boards are kept in browser storage, which is limited (often about 5 MB). Export JSON as a backup.

## Modified or created
- src/app/globals.css
- src/components/workspace/HistoryIsland.tsx
- src/components/workspace/WorkspaceShell.tsx
- src/components/workspace/ZoomIsland.tsx
- src/engine/core/DrawingEngine.ts
- src/engine/document/board.ts
- src/engine/history/History.ts
- src/engine/history/commands.ts
- src/engine/index.ts
- src/engine/rendering/exportSvg.ts
- src/engine/tools/SelectTool.ts
- src/engine/tools/ShapeEditor.ts
- src/features/boards/boards.ts
- src/features/boards/exporting.ts
- src/features/color/ColorControls.tsx
- src/features/color/recentColors.ts
- src/features/export/ExportDialog.tsx
- src/features/export/exportStore.ts
- src/features/measure/MeasurePanel.tsx
- src/features/menus/ContextMenu.tsx
- src/features/menus/Dialogs.tsx
- src/features/menus/MainMenu.tsx
- src/features/panels/SidePanel.tsx
- src/features/panels/Thumbnail.tsx
- src/features/settings/settings.ts
- src/features/toolbar/Toolbar.tsx
- src/features/toolbar/panels.tsx
- src/features/tools/SelectionActionBar.tsx
- src/features/ui/kit.tsx
- src/features/ui/motion.tsx

## Deleted
- src/components/workspace/TopBar.tsx
