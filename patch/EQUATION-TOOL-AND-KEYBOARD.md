# Equation tool, equation keyboard and graph panel cleanup

## Install
1. Copy `src/` and `patch/` from this zip over your project.
2. Delete the files listed under "Removed" (copying over does not delete them):

```bash
rm src/features/color/SwatchRow.tsx src/features/math/EquationDialog.tsx src/features/math/EquationTool.tsx src/features/math/Floating.tsx src/features/math/MathKeyboard.tsx src/features/tools/ToolOptionsPanel.tsx src/features/tools/ToolRail.tsx src/features/tools/ToolSettingsBar.tsx src/features/tools/icons.tsx
```

No new packages. Run `npm run dev`.

## Changes
- Equation is a real toolbar tool (shortcut M): movable, removable and re-addable in Edit toolbar. Saved toolbars get it once, after Text.
- It works like Text: choosing it opens the keyboard, you type in place on the board, pressing outside commits. Double-click an equation to edit it.
- One equation keyboard for the board and the graph panel: tabbed key sets, fixed action column, move by the header, resize from the sides, top and top corners, double-click the header to reset.
- Graph rows: color, equation and menu on one line; actions underneath. The color picker opens outside the sidebar.
- The tool list limit went from 340px to 386px so the eight default tools fit without scrolling.
- Fixed type errors that stopped `npm run build` (`SelectMode` had been removed).

## Verify
- Pick the equation tool, tap the board, type, tap elsewhere, then double-click the result.
- Graph tab: add an equation, open its color button, plot it.

## Modified or created
- src/app/globals.css
- src/components/workspace/WorkspaceShell.tsx
- src/engine/core/DrawingEngine.ts
- src/engine/index.ts
- src/engine/tools/TextTool.ts
- src/engine/tools/types.ts
- src/features/graph/GraphPanel.tsx
- src/features/math/BoardEquation.tsx
- src/features/math/EquationKeyboard.tsx
- src/features/math/MathEditor.tsx
- src/features/math/keyboardLayout.ts
- src/features/math/keyboardStore.ts
- src/features/panels/SidePanel.tsx
- src/features/settings/settings.ts
- src/features/toolbar/Toolbar.tsx
- src/features/toolbar/toolCatalog.tsx
- src/features/toolbar/toolbarStore.ts
- src/features/tools/SelectionActionBar.tsx

## Removed
- src/features/color/SwatchRow.tsx
- src/features/math/EquationDialog.tsx
- src/features/math/EquationTool.tsx
- src/features/math/Floating.tsx
- src/features/math/MathKeyboard.tsx
- src/features/tools/ToolOptionsPanel.tsx
- src/features/tools/ToolRail.tsx
- src/features/tools/ToolSettingsBar.tsx
- src/features/tools/icons.tsx
