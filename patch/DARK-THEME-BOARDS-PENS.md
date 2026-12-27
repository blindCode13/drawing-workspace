# Dark theme, single option bar, boards and pens

Apply on top of the visual-refresh patch: copy `src/` over your project, then delete the files listed under "Deleted". No new dependencies.

## What's in it
- Light and dark themes with one card style. Default black ink turns light on a dark board.
- One option bar for everything selected or being typed: font search, size, bold, italic, alignment, spacing, border, colors, align, group, lock, more. Menus expand on hover.
- Colors: common row (your most used move forward), random, and a custom panel. Transparent is a checkerboard.
- Pens: stroke type flyout with Default, Dynamic, Fountain, Soft pencil, Hard pencil, Marker, Dashed, Dotted, Fill. Nib icon for the pen.
- Text boxes: side handles reflow, corners and top/bottom scale in proportion, left/center/right.
- Shift keeps ratio; Shift+Alt also resizes from the center. Held keys can be changed.
- Edit shape: corner dots only in edit mode; Ctrl-click several points or corners and change them together.
- Measurement updates while dragging, angles are anticlockwise, and it closes when the selection changes.
- Board menu: boards, background, board size (presets or custom mm, cm, inch, pt, px), export PNG/SVG/PDF/JSON, duplicate.
- View: grid, snap, dimension guides, undo/redo shown or on its own island, full screen.
- Preferences: shortcuts, profile, theme.
- The board glides after a flick with the hand tool or middle drag.

## Notes
- The pen styles are first versions. Stroke references would help tune them.
- Snapping covers moving, resizing, new shapes and text, edited points and copies. Freehand pen lines are not snapped.
- PDF export is an image inside a PDF, not vector. PNG and PDF use the board size if set, else the drawing's extent.
- Boards, settings and profile are stored in this browser only.

## Modified or created
- src/app/globals.css
- src/components/workspace/DrawingSurface.tsx
- src/components/workspace/Guides.tsx
- src/components/workspace/HistoryIsland.tsx
- src/components/workspace/TopBar.tsx
- src/components/workspace/WorkspaceShell.tsx
- src/engine/brushes/MonolineBrush.ts
- src/engine/brushes/types.ts
- src/engine/core/DrawingEngine.ts
- src/engine/index.ts
- src/engine/objects/text.ts
- src/engine/objects/types.ts
- src/engine/rendering/SvgRenderer.ts
- src/engine/rendering/exportSvg.ts
- src/engine/rendering/paint.ts
- src/engine/rendering/types.ts
- src/engine/strokes/outline.ts
- src/engine/strokes/types.ts
- src/engine/tools/SelectTool.ts
- src/engine/tools/ShapeEditor.ts
- src/engine/tools/types.ts
- src/features/boards/boards.ts
- src/features/boards/exporting.ts
- src/features/color/ColorControls.tsx
- src/features/measure/MeasurePanel.tsx
- src/features/menus/ContextMenu.tsx
- src/features/menus/Dialogs.tsx
- src/features/menus/MainMenu.tsx
- src/features/settings/settings.ts
- src/features/text/TextEditor.tsx
- src/features/toolbar/ToolButton.tsx
- src/features/toolbar/Toolbar.tsx
- src/features/toolbar/panels.tsx
- src/features/toolbar/toolCatalog.tsx
- src/features/tools/SelectionActionBar.tsx
- src/features/tools/actionBarPlacement.ts
- src/features/tools/useDrawingEngine.ts
- src/features/tools/useWorkspaceShortcuts.ts
- src/features/ui/kit.tsx

## Deleted
- src/features/color/SwatchRow.tsx
- src/features/shapes/ShapeEditPanel.tsx
- src/features/text/TextStylePanel.tsx
