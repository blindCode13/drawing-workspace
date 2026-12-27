# Patch 7: New toolbar (single bar, edit mode, shapes)

## Apply
1. Copy the contents of this folder over your project root (merge folders, overwrite files).
2. Delete these three files (replaced by `panels.tsx`):
   - `src/features/toolbar/ToolPopover.tsx`
   - `src/features/toolbar/ToolControls.tsx`
   - `src/features/toolbar/AddToolMenu.tsx`
3. No new dependencies. Run `npm run dev`.
4. The toolbar layout format changed, so your old saved tool list is not reused (the bar position is kept).

## Created
- src/features/toolbar/Collapse.tsx        (animated squish / expand sections)
- src/features/toolbar/ToolButton.tsx      (tool button: color line, chevron, edit-mode cross)
- src/features/toolbar/panels.tsx          (pen options, shape picker, "..." menu, add-tool panel)
- src/features/toolbar/shapeCatalog.tsx    (the 12 shapes)

## Modified
- src/features/toolbar/Toolbar.tsx          (single bar, edit mode, live reordering)
- src/features/toolbar/toolbarStore.ts      (tool rules, v2 storage)
- src/features/toolbar/toolCatalog.tsx, toolbarLayout.ts (bigger center snap), AnchoredPanel.tsx
- src/app/globals.css                       (wiggle, fade-out)

## Deleted
- src/features/toolbar/ToolPopover.tsx
- src/features/toolbar/ToolControls.tsx
- src/features/toolbar/AddToolMenu.tsx
