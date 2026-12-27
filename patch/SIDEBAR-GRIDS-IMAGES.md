# Sidebar, grids, images and layers tree

Apply on top of the pages-layers-export patch: copy `src/` over your project. No new dependencies.

## What's in it
- Side panel: tabs grown out of its edge, drag the edge to resize (up to 25% of the screen), three dots always visible, right-click menu (add, paste, thumbnails).
- Layers open to their objects: rename, lock, hide, delete, drag to restack or move between layers. Arrange on the board updates the list.
- Copy and paste for pages and layers.
- Grid tab: dotted, horizontal, vertical, box, graph, radial, triangle and isometric; cell size, color, dynamic spacing; numbered axes on graph and radial, with deep zoom and power-of-ten labels. Snap follows the grid type.
- Images: paste or drop onto the board; crop with ratio presets.
- Flip horizontal and vertical for any selection.
- Color mixer opens as its own panel; floating panels keep a gap from the one they open from.
- Menus open and hold on click; hover previews with a mouse, one submenu at a time.
- Toolbar right-drag: outline shows on press, and the bar follows without lag.
- Gray for active states, switches, sliders and buttons. More transitions.

## Notes
- Boards moved from localStorage to IndexedDB, since pictures would fill it. Existing boards are read automatically.
- Pictures are scaled to at most 2000 px on the long side.
- Grid coordinates are in board units with y pointing up, ready for graphing. Very deep zoom is meant for the axis graph; drawings may render poorly there.
- Outline thickness and thumbnails of single objects are approximate at small sizes.
- Copy and paste of pages and layers lasts until reload.

## Modified or created
- src/app/globals.css
- src/components/workspace/HistoryIsland.tsx
- src/components/workspace/WorkspaceShell.tsx
- src/components/workspace/ZoomIsland.tsx
- src/engine/core/DrawingEngine.ts
- src/engine/document/board.ts
- src/engine/grid/grid.ts
- src/engine/grid/types.ts
- src/engine/index.ts
- src/engine/objects/geometry.ts
- src/engine/objects/types.ts
- src/engine/rendering/SvgRenderer.ts
- src/engine/rendering/exportSvg.ts
- src/engine/tools/SelectTool.ts
- src/engine/tools/types.ts
- src/engine/viewport/Viewport.ts
- src/features/boards/boards.ts
- src/features/boards/storage.ts
- src/features/color/ColorControls.tsx
- src/features/color/CustomColor.tsx
- src/features/export/ExportDialog.tsx
- src/features/image/CropDialog.tsx
- src/features/image/useImageImport.ts
- src/features/measure/MeasurePanel.tsx
- src/features/menus/ContextMenu.tsx
- src/features/menus/Dialogs.tsx
- src/features/menus/MainMenu.tsx
- src/features/panels/GridPanel.tsx
- src/features/panels/SidePanel.tsx
- src/features/panels/Thumbnail.tsx
- src/features/settings/settings.ts
- src/features/text/FontPicker.tsx
- src/features/text/TextEditor.tsx
- src/features/toolbar/AnchoredPanel.tsx
- src/features/toolbar/Toolbar.tsx
- src/features/tools/SelectionActionBar.tsx
- src/features/tools/useDrawingEngine.ts
- src/features/tools/useWorkspaceShortcuts.ts
- src/features/ui/kit.tsx
- src/features/ui/motion.tsx
