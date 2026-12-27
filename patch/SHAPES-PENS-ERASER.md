# Shapes, pens, eraser and colors

Apply on top of the text-shapes-context-menu patch: copy `src/` over your project, then delete the files listed under "Deleted". No new dependencies.

## What's in it
- A new shape is selected straight away.
- 44 shapes, including cube, pyramid, prisms, cone, sphere, cylinder, rings, pie, stars, arrows and callouts. Rhombus is in the list.
- Edit shape (ruler-and-pencil icon, one shape selected): corner radius, sides, inner size, arc, hole or depth where they apply; drag points and edges; double-click to add or remove a point.
- Pens: solid, dashed, dotted, fill.
- Eraser: whole object, or partial with its own width.
- One color row everywhere: scroll for more, custom color and eyedropper fixed beside it.
- One slider everywhere, with a typed value.
- Shift + draw makes a straight line (snaps near 45°).
- Snap to grid now applies to edges when moving and resizing, and to edited points and Shift lines.

## Limits
- Partial erase cuts pen lines into separate strokes. Shapes, text and fill strokes are masked, so they stay one object even if split in two.
- Edge snapping on resize applies to unrotated selections (or turned in 90° steps).
- Curved shapes (circle, heart, cloud, cone and so on) have no draggable points. 3D shapes can move points but not add them.
- Where the browser has no screen eyedropper, it picks from the object you click on the canvas.

## Modified or created
- src/components/workspace/WorkspaceShell.tsx
- src/engine/brushes/MonolineBrush.ts
- src/engine/brushes/types.ts
- src/engine/core/DrawingEngine.ts
- src/engine/index.ts
- src/engine/objects/geometry.ts
- src/engine/objects/shapes.ts
- src/engine/objects/types.ts
- src/engine/rendering/SvgRenderer.ts
- src/engine/rendering/types.ts
- src/engine/selection/hitTest.ts
- src/engine/strokes/StrokeBuilder.ts
- src/engine/strokes/split.ts
- src/engine/strokes/types.ts
- src/engine/tools/EraserTool.ts
- src/engine/tools/PenTool.ts
- src/engine/tools/SelectTool.ts
- src/engine/tools/ShapeEditor.ts
- src/engine/tools/ShapeTool.ts
- src/engine/tools/cursors.ts
- src/engine/tools/types.ts
- src/features/color/ColorControls.tsx
- src/features/color/CustomColor.tsx
- src/features/shapes/ShapeEditPanel.tsx
- src/features/text/TextEditor.tsx
- src/features/text/TextStylePanel.tsx
- src/features/toolbar/Toolbar.tsx
- src/features/toolbar/panels.tsx
- src/features/toolbar/shapeCatalog.tsx
- src/features/toolbar/toolCatalog.tsx
- src/features/tools/SelectionActionBar.tsx
- src/features/ui/SliderField.tsx

## Deleted
- src/features/tools/ColorSwatches.tsx
