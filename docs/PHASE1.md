# Phase 1: logic and loading stability

Base: `visual/photographic-stage-v1` at `ea4164baaf7ee9809acc7af7f6427c17dfda8641`. No changes to published `main`.

## Fixed in this branch
- Intro now interpolates the Z pose; no final 98mm teleport.
- Page turn angular motion is clamped and monotonic; tests cover 1001 samples and endpoints.
- Unshown intro page rigs skip unnecessary CPU skinning work.
- The six intro page images load concurrently after the book mounts, not after secondary props. Intro starts only with all 8 authored images loaded. If any fail or stall beyond 12s, skip the cinematic rather than show repeated fallback photos.
- First usable book frame is not gated by the five decorative props.
- Interactive page-turn progress travels through shared refs instead of React state updates on every animation frame; page-stack thickness and skinned geometry sample that same progress.
- Static photo materials remain stable across page turns to avoid untracked material churn.
- Visual QA failures now return a nonzero exit status instead of silently passing the build.
- Build QA now also drives the real skinned page to 25% in each direction and checks the skeleton angle (not a full visual flip review).
- Logic checks run in every Cloudflare build.

## Still outstanding
- Per-frame React state updates during interactive flip, texture/memory lifecycle and photo content beyond the eight authored images.
- A unified bound-page geometry and physically credible page stack: phase 2.
- First-visit real-GPU performance, intro visual sequence and bidirectional flip capture: acceptance gates before merging.

## Acceptance
- `npm run test:logic` and production build succeed for exact head.
- Cold visit: main book appears before all props, intro never begins while required images are missing.
- Intro completes without location jump; repeated skip/replay stays stable.
- Forward/backward page turns at p=.25/.5/.75 show correct face images and no clipping.
- No merge to `main` until the above is visually verified.
