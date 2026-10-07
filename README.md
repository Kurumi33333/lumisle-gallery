# Lumisle Gallery

Interactive 3D photo-album prototype built with React, React Three Fiber, Three.js and GSAP.

## Current runtime

The active application path is:

```
src/main.jsx
  -> src/App.jsx
     -> src/components/SceneStage.jsx
        -> src/components/Book/GrayboxBook.jsx
           -> src/components/Book/SkinnedDynamicPage.jsx
```

Page state and gestures live in `src/hooks/useBookInteraction.js`. Album content and texture handoff rules live in `src/data/albumData.js`.

The old `Scene.jsx / ModelBookCover / BookPages / TurningPage` prototype chain has been retired and is not part of the current app.

## Features

- Real R3F / Three.js scene
- Physical bidirectional page turning
- Skinned dynamic page with bone deformation
- Drag-to-peel, fling completion, click navigation and queued turns
- Static -> dynamic -> static texture handoff
- PBR desk / props / lighting
- Responsive calibrated camera
- Intro animation and scene studio controls

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal. On Windows, `START_DEMO.bat` is also available.

## Build

```bash
npm run build
npm run preview
```

## Album data status

`TOTAL_PAGES` is currently 48, but only pages 1-8 have unique authored album entries and textures. Pages 9-48 intentionally cycle the eight master pages while the interaction engine is being validated.

See `docs/ARCHITECTURE.md` for the code ownership boundaries and cleanup rules.

## Historical notes

`TECH_INTEGRATION_REPORT.md` is a Phase 1.5 technical snapshot. It documents an earlier integration gate and should not be treated as a live benchmark for the current build.
