# Intro frame-budget experiment (P0 runtime smoothness)

User-visible issue: severe stutter during the 4s grimoire cover and three-sheet cinematic, especially on a cold first visit.

## Default: balanced
- React Three Fiber runs in `frameloop="demand"`; a single rAF invalidation scheduler targets **30 rendered FPS during the cinematic**, 60 FPS after on large viewports, and 30 on narrow screens. GSAP updates by wall-clock time, not frame count. This is a *target*, not a hard cap: scene/control invalidations can request extra frames, and slow GPU frames can still miss target.
- Device pixel ratio: **1.25 for the entire desktop session** (1.0 on narrow screens), avoiding a framebuffer/pixel-ratio resize exactly at intro completion. The old max 1.5 corresponds to 2.25x CSS pixels per frame vs 1.0x in the intro.
- Temporarily omit costly 1024² directional shadow-map renders during the cinematic. The existing desk contact-shadow surface remains; restore the full dynamic sun shadow map after the intro.
- Defer **decorative GLB fetch/decode and material compilation** until ~250ms after the intro completes, instead of doing this over the main book's cover and page cascade. A delayed arrival of side props may be visible; check carefully.
- Keep the same geometry, page easing, photos, cameras, original materials and intro duration.
- No renderer-priority `useFrame(...,1)` or accumulated frame queue.

## Compare
- `?perf=classic`: original always-render loop, high DPR, full sun shadows, eager secondary props (the control).
- `?fps=24`, `?fps=30`, `?fps=45`, `?fps=60`: bounded override of **render cadence only** on balanced mode.
- `?qa=1`: stable completed-intro state for six forward/backward screenshot regression.
- Inspect `window.__LUMISLE_RENDER_POLICY__` in DevTools and built-in FPS metrics.

## Acceptance
- Exact commit Pages deployment and pure-logic tests pass; R3F canvas and hero mount.
- QA visual run: 13+ tests, six turn snapshots with synchronized root and curl, three backward intro slots, no browser errors, all 5 props eventually mounted.
- Side-by-side intro **real hardware** capture at default & `?perf=classic`: p50/p95 frame duration, drawn frames, GPU utilization, first book usable time, and absence of severe hitches. Use same cold/warm cache, viewport and hardware.
- Check that shadows reappear, props don't pop objectionably, intro skip/replay works and the image never freezes.
- Do **not** infer real user GPU FPS from SwiftShader / Cloudflare's headless Browser Rendering logs.

Remain draft; no merge into production until device QA and user visual approval.

### 2026-10-09 flicker regression correction
The experimental DPR jump 1.0 -> 1.25 at the intro completion frame was removed. Shadow-map enable state is now stable for the whole animation; balanced mode uses a fixed 512px shadow map. The sunlight intensity is updated from GSAP ref in useFrame. Full details in PR #14.
