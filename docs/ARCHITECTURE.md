# Runtime Architecture

This file defines the ownership boundaries for the current Lumisle Gallery prototype.

## Source of truth

| Area | Owner |
| --- | --- |
| App shell, Canvas, keyboard navigation | `src/App.jsx` |
| Camera, lighting, props, scene composition | `src/components/SceneStage.jsx` |
| Grimoire structure and page blocks | `src/components/Book/GrayboxBook.jsx` |
| Dynamic deforming page | `src/components/Book/SkinnedDynamicPage.jsx` |
| Flip state, drag, fling, queues | `src/hooks/useBookInteraction.js` |
| Album metadata and texture handoff | `src/data/albumData.js` |
| Studio state and object transforms | `src/hooks/useSceneStudio.js` |
| Intro choreography | `src/hooks/useIntroAnimation.js` |

## Rules

1. Do not add another parallel book renderer unless it is an explicit experiment.
2. Experiments belong outside the runtime import graph and should not be committed under `docs/temp_*`.
3. Candidate 3D models are local evaluation assets; accepted runtime assets should have a stable semantic name under `public/models/`.
4. Album content must be authored in `albumData.js`; rendering code should resolve textures through the album data layer rather than hard-coded page files.
5. Performance claims must distinguish measured desktop results, device-specific measurements and estimates.
6. Preserve the static -> dynamic -> static page handoff contract when changing page geometry or animation.

## Current content limitation

The interaction engine supports 48 page indices, but pages 9-48 currently reuse the eight authored master textures. Replacing that fallback with genuinely authored content is a product-content task, not a renderer task.
