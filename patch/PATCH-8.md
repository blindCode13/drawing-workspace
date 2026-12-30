# Patch 8: Implicit plotting, intersections, integer snap, right-click points

## Apply
Unzip on the project root and run `npm run dev`. No new dependencies.

## What changed
- **Integer snap:** a hovered point jumps to a whole X, or else a whole Y, when within 9 px.
- **Right-click** (long press on touch, where the browser supports it) locks or unlocks a point. Left click no longer does. Away from curves, the context menu opens as before.
- **Hover reach:** 10 px -> 32 px (`REACH` in `probe.ts`).
- **Intersections:** amber diamonds, labelled "intersection" on hover. Curves that only touch without crossing may be missed.
- **Implicit equations:** e.g. `x^2+y^2=25`, `xy=4`, `y^2=x^3-x` (marching squares).
- **Clear all** key on the math keyboard.

## Not in this patch
- Select, move and rotate plotted graphs with the equation updating.
- Vectors and vector operations.

## Files
- src/engine/graph/analyze.ts, sample.ts, probe.ts
- src/engine/graph/intersections.ts (new)
- src/engine/core/DrawingEngine.ts
- src/features/graph/GraphOverlay.tsx
- src/features/math/MathEditor.tsx, MathKeyboard.tsx
