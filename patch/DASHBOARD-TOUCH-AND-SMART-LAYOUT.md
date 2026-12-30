# Dashboard, touch support and self-arranging layout

## Install
1. Apply the previous patch first (equation tool and keyboard), if you haven't.
2. Copy `src/` and `patch/` over your project, then delete the removed file(s) below.
3. `npm run dev`. No new packages.

## Changes
- Dragging pages no longer copies the page picture onto the board.
- Dashboard at `/`, boards at `/board/<id>`. Existing boards carry over. Create, import, rename, star, duplicate, export and delete live on the dashboard.
- Phones: smaller UI, three tools visible, two-finger pan and zoom, hold to move the toolbar, edit mode reordering, touch point placing on graphs (Selection tool).
- The board menu, zoom control and side tabs move out of the toolbar's way.

## Removed
- src/components/workspace/TopBar.tsx

## Modified or created
- src/app/board/[id]/page.tsx
- src/app/globals.css
- src/app/page.tsx
- src/components/workspace/BoardScreen.tsx
- src/components/workspace/HistoryIsland.tsx
- src/components/workspace/WorkspaceShell.tsx
- src/components/workspace/ZoomIsland.tsx
- src/engine/core/DrawingEngine.ts
- src/engine/graph/touchPlot.ts
- src/engine/input/PointerInput.ts
- src/engine/input/types.ts
- src/features/boards/boards.ts
- src/features/dashboard/BoardMenu.tsx
- src/features/dashboard/BoardPreview.tsx
- src/features/dashboard/Dashboard.tsx
- src/features/dashboard/loadBoard.ts
- src/features/graph/GraphOverlay.tsx
- src/features/image/useImageImport.ts
- src/features/layout/arrange.ts
- src/features/layout/useArrangement.ts
- src/features/layout/useIsMobile.ts
- src/features/measure/MeasurePanel.tsx
- src/features/menus/MainMenu.tsx
- src/features/panels/SidePanel.tsx
- src/features/panels/Thumbnail.tsx
- src/features/toolbar/Toolbar.tsx
- src/features/toolbar/toolbarLayout.ts
- src/features/tools/SelectionActionBar.tsx
- src/features/tools/useDrawingEngine.ts
- src/features/ui/kit.tsx
