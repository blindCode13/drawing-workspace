# Visual refresh, shape handles and measurements

Apply on top of the shapes-pens-eraser patch: copy `src/` over your project. No files to delete, no new dependencies.

## What's in it
- Pen and eraser options have icons; panels are roomier; one new slider design everywhere.
- Colors: a palette row (drag or wheel to scroll, edge shadows), custom color and eyedropper, then "Most used" with the active color pinned first.
- Shape borders: solid, dashed, dotted, with dash length and gap. In Edit shape, click an edge to style only that edge.
- Corner dots: drag to round all corners. Click a dot first to change just that corner, or type its radius.
- Lines and arrows have endpoint handles instead of a box.
- Measurement pill at the top: W, H, px/pt, keep ratio, 25/50/200/400%, rotation with 0/90/180/270.
- The drawing, view and grid settings are saved in localStorage. Right-click empty canvas > Clear canvas.
- The selection bar stands upright when the object reaches the left or right edge.
- Snapping: selection edges, curved shapes and grid lines now line up.

## Notes
- Shape borders are centred on the edge, so half of a thick border sits outside the box and the grid line.
- Corner dots show for straight-sided shapes; above 8 corners, only in Edit shape. 3D and curved shapes have none.
- With several objects selected, rotation turns them together and starts from 0.
- Undo history is not saved across reloads.

## Modified or created
- src/app/globals.css
- src/components/workspace/WorkspaceShell.tsx
- src/engine/core/DrawingEngine.ts
- src/engine/index.ts
- src/engine/objects/geometry.ts
- src/engine/objects/shapes.ts
- src/engine/objects/types.ts
- src/engine/rendering/SvgRenderer.ts
- src/engine/rendering/types.ts
- src/engine/strokes/types.ts
- src/engine/tools/SelectTool.ts
- src/engine/tools/ShapeEditor.ts
- src/engine/tools/ShapeTool.ts
- src/engine/tools/types.ts
- src/features/color/ColorControls.tsx
- src/features/color/SwatchRow.tsx
- src/features/color/recentColors.ts
- src/features/measure/MeasurePanel.tsx
- src/features/menus/ContextMenu.tsx
- src/features/shapes/ShapeEditPanel.tsx
- src/features/text/TextStylePanel.tsx
- src/features/toolbar/panels.tsx
- src/features/tools/SelectionActionBar.tsx
- src/features/tools/actionBarPlacement.ts
- src/features/tools/useDrawingEngine.ts
- src/features/ui/BorderStyleControl.tsx
- src/features/ui/Segmented.tsx
- src/features/ui/SliderField.tsx
