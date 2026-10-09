# P0-2 — cold-load duplicate image assets

## Baseline and scope
- Cloudflare Browser Rendering fresh-run metric (2026-10-09) on Phase-2 Meshopt preview, 1500×815/headless SwiftShader: at 26.4s, 24 resources transferred 33,696,160B (origin and resource timing; **not** user GPU FPS or mainland China network); first grimoire rig mounted at 5009ms and its post-paint telemetry reached 10835ms, props had not completed within 26s.
- Asset SHA-256 checked in-browser against all three existing GLBs: the same 3 WebP maps appear in each cover/back/spine (710,288 + 1,131,002 + 436,896 bytes per piece), wasting 4,556,372B of downloads.
- The 3 Meshopt GLBs together are 15,597,704B, of which 6,834,558B are three copies of the identical original images.

## Controlled intervention
- Add a byte-preserving split exporter `scripts/prepare-shared-grimoire.mjs`, converting only the three generated Meshopt GLBs into `.shared.gltf` metadata + `.shared.bin` compressed geometry + `shared/{SHA}.webp` common textures.
- Does **not** resample or re-encode textures, simplify geometry, or change any material, camera, layout or flipping math.
- Original default remains `?codec=meshopt`; `?codec=shared` explicitly selects the experiment.
- Script verifies image hashes across all three files, 4-byte compressed offsets, virtual Meshopt buffer semantics, and unchanged compressed payload, accessors and material/mesh counts.
- QA on this PR uses `LUMISLE_QA_CODEC=shared` to exercise the A/B path in the six-frame WebGL renderer.

## Gates
- [ ] Cloudflare preview `?codec=shared` mounts and renders all three book pieces with original maps; no JS errors or missing requests.
- [ ] Byte savings are measured, and cold on-disk/no-cache network totals compared (not extrapolated purely from file sizes).
- [ ] Six-frame QA using the actual `shared` geometry passes.
- [ ] Real client (first visit, reloaded cache, GPU FPS) verified; headless SwiftShader is **not** a proxy for a Windows 4070 or mainland network.
- [ ] Do not switch the default codec or merge into production without visual approval.

The baseline P0-1 fast deployment branch is merged into Phase 2 via PR #9; the production `main` remains untouched.
