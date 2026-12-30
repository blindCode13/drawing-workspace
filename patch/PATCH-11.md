# Patch 11: Point reshaping, keyboard redesign, color picker, toolbar equation tool

## Apply
Unzip on the project root (after Patch 10). No new dependencies.

## What changed
- Removed the thickness slider and Dashed button.
- With Move on, dragging a locked point reshapes the curve while the other points stay. n points allow up to degree n-1 changes, added to your equation.
- Keyboard: bigger keys and icons, blue active tab, live preview, resize from the top-left handle.
- The color dot opens the project's color picker inside the equation card.
- Sigma tool added to the toolbar you actually use (features/toolbar/Toolbar.tsx).

## Limits
- Reshaping works on y = f(x) and x = f(y). Circles, inequalities and curves moved with the move handle shift as a whole (press Reset first).
- Many points close together can make the curve wiggle.
