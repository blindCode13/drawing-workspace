# Patch 9: Equation editor, vectors, move and rotate

## Apply
Unzip on the project root (after Patch 8). No new dependencies.

## What changed
- **Editor:** larger field, blue cursor, click to place it, dashed boxes for empty terms, keyboard open while editing, bigger keys.
- **Typed words:** alpha, beta, theta, pi, int, sum, sqrt, vec, inf, sin, cos and others become symbols.
- **Vectors:** `[3,4]`, `j+6k`, `\vec{v}=[0,1,6]` draw as arrows (z is drawn obliquely). `vec` keyboard tab has add, subtract, scale, dot, cross and length. Define a vector before the lines that use it.
- **Move / rotate:** button on a plotted equation. Drag the move handle or the rotate handle. Curves show the new equation under the original. Vectors rewrite their own line, with `@(x,y)` for the tail.
- Empty-list hint removed.

## Files
- src/engine/graph: vector.ts (new), move.ts (new), analyze, types, render, sample, probe, intersections
- src/engine/core/DrawingEngine.ts, src/engine/document/board.ts
- src/features/graph: GraphOverlay.tsx, GraphPanel.tsx
- src/features/math: MathEditor.tsx, MathKeyboard.tsx
- src/app/globals.css
