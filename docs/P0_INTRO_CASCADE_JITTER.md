# P0 — Intro photo twitch under WebGL stalls

**Reported:** photos visibly twitch during the *opening animation*, despite an independently passing before/after intro-end continuity test. The old QA sampled only f=.25/1.25/2.25 and was blind to f≈1/2 page handoffs.

## Candidate root cause: presentation skips large parts of the cascade
GSAP advances flipCascadeRef against wall-clock time, while R3F runs demand mode with a nominal 30fps cap. A WebGL frame delayed by model decode, texture upload, or shader compilation may jump directly from f=.4 to f=1.7 or beyond, changing page textures and swapping physical sheets in one painted frame.

In this experiment, the GSAP target remains unchanged, but GrayboxBook has a separate **displayedCascadeRef** that advances at no more than 0.075 units per actual Three frame. Under a stall the cinematic sheet moves slower instead of teleporting across spreads. Finalization waits for the visible third sheet at f=3 before allowing the existing terminal rendered-frame latch to complete.

This is a targeted **hypothesis**; it does not prove all the user's visual anomalies have the same cause.

## A/B
- Bounded default: `?codec=meshopt`
- Prior animation behavior **in the same deployment**: `?codec=meshopt&introMotion=classic`
- Optional prior rendering policy: `?perf=classic` (different question: FPS, DPR, shadow)
- Do not mix multiple flags when judging only one cause.

## Checks
- Unit tests: 30fps unchanged; simulated GPU stall cannot skip multiple pages and all f≈1 / f≈2 transitions occur in order; skip/replay reset; terminal cannot complete early.
- Software-WebGL screenshots: compare f=.97 to 1.03, and f=1.97 to 2.03 as well as all three quarter-turns. Check both texture correctness and physical leaf geometry.
- Real hardware: test cold and warm start; look at animation frame time and whether photo twitch is reduced.
- GitHub Actions software rasterizer is not a stand-in for a GPU capture.
