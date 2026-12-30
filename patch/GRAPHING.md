# Graphing and equations

Built on your fixed files (they are now the base). Copy `src/`, `package.json` and `package-lock.json` over your project, then run `npm install` (new: `mathlive`, `mathjax-full`).

## What's in it
- Axis graph numbers are in graph units: 1 = 100 px, so 0, 1, 2, 3 show at 100% zoom, in larger type.
- f(x) tab in the side panel: typeset equation editor with its own math keyboard.
- Plot: y = …, x = …, expressions in x, f(x) definitions and f'(x), constants with sliders, points, conditions like {x > 0}, sums, products, integrals and d/dx.
- Hover a curve for its X and Y (zeros and y-intercepts snap). Click to lock points, click again to unlock. Copy them from the equation's menu.
- Limits cut a curve to a window. Bind out turns that finite piece into ordinary strokes (undoable).
- Place or drag an equation onto the board; edit it or plot it from the option bar.

## Coming in later stages
Implicit equations, inequality shading, parametric and polar curves, dragging curves to change their equation, intersections, tables and regression. Matrices and limits can be typed and placed, not calculated.

## Notes
- Curves are computed on the main thread with a time limit per curve; very heavy ones draw coarser. A background worker comes later.
- Points are locked for one version of an equation: editing it (or moving its slider) clears them. Copy them first if you need them.
- Equation typing isn't in the undo history; adding, deleting and bind out are.

## Modified or created
- package-lock.json
- package.json
- src/app/globals.css
- src/components/workspace/WorkspaceShell.tsx
- src/engine/core/DrawingEngine.ts
- src/engine/document/board.ts
- src/engine/document/types.ts
- src/engine/graph/analyze.ts
- src/engine/graph/parse.ts
- src/engine/graph/probe.ts
- src/engine/graph/render.ts
- src/engine/graph/sample.ts
- src/engine/graph/types.ts
- src/engine/grid/grid.ts
- src/engine/history/commands.ts
- src/engine/index.ts
- src/engine/objects/geometry.ts
- src/engine/objects/types.ts
- src/engine/rendering/SvgRenderer.ts
- src/engine/rendering/exportSvg.ts
- src/engine/tools/SelectTool.ts
- src/features/graph/BindDialog.tsx
- src/features/graph/GraphOverlay.tsx
- src/features/graph/GraphPanel.tsx
- src/features/image/useImageImport.ts
- src/features/math/EquationDialog.tsx
- src/features/math/MathEditor.tsx
- src/features/math/MathKeyboard.tsx
- src/features/math/tex.tsx
- src/features/panels/SidePanel.tsx
- src/features/tools/SelectionActionBar.tsx
- src/features/tools/useWorkspaceShortcuts.ts
