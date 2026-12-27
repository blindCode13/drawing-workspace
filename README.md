# Drawing Workplace

A visual workspace for drawing, studying, and planning, built on a custom SVG drawing engine
(Next.js + TypeScript + Tailwind CSS). The engine is written in-house and has no dependency on React.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Other scripts: `npm run build`, `npm run lint`, `npm run typecheck`.

## What works (Patch 1)

- SVG drawing surface with Pointer Events (mouse, touch, stylus pressure/tilt are captured)
- Screen-to-document coordinate conversion via a viewport (pan and zoom)
- Custom stroke builder (point filtering and smoothing) and monoline brush
- Live preview while drawing, committed as independent stroke objects
- Command-based undo/redo (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl+Y`)
- Brush color, width, opacity, smoothing
- Mouse wheel pans; `Ctrl/Cmd + wheel` (or trackpad pinch) zooms at the cursor; click the zoom % to reset

## Structure

```
src/engine/       drawing engine (no React)
  core/           DrawingEngine: coordinates input, document, history, rendering
  input/          Pointer Events -> normalized samples
  strokes/        StrokeBuilder, path generation
  brushes/        Brush interface, registry, MonolineBrush
  rendering/      SvgRenderer (keyed diff of document -> SVG)
  viewport/       pan/zoom and coordinate conversion
  document/       Page/Layer types, factory, operations, serialization
  objects/        object types
  history/        command-based undo/redo
  geometry/       math helpers and shared types
  utils/          ids, change notifier
src/components/   React workspace components
src/features/     React feature hooks and panels (tools)
```

UI code should import from `@/engine` (the public API in `src/engine/index.ts`).
