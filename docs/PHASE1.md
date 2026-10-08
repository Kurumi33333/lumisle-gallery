# Phase 1: logic and loading stability

Base: `visual/photographic-stage-v1` at `ea4164baaf7ee9809acc7af7f6427c17dfda8641`. No changes to published `main`.

## Fixed in this branch
- Intro now interpolates the Z pose; no final 98mm teleport.
- Page turn angular motion is clamped and monotonic; tests cover 1001 samples and endpoints.
- Unshown intro page rigs skip unnecessary CPU skinning work.
- The six intro page images load concurrently after the book mounts, not after secondary props. Intro starts only with all 8 authored images loaded. If images fail, skip the cinematic rather than show repeated fallback photos.
- First usable book frame is not gated by the five decorative props.
- Static photo materials remain stable across page turns to avoid untracked material churn.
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
