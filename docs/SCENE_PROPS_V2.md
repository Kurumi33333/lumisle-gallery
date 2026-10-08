# ScenePropsV2 — photographic scene overhaul (experiment)

**Reference:** user-provided Lumisle open photobook tabletop still, October 2026.
This is a design/implementation checkpoint, not a claim of visual fidelity.

## Changes
- Independent original PBR glTF sources (camera, encyclopedia volumes, antique candle,
  stationery, botanical foliage) replace runtime dependence on the merged
  `scene_props_calibrated.glb` for this branch.
- Box3 canonical placement: center horizontal footprint, orient authored mesh,
  uniformly scale, then ground the minimum Y at the tabletop (Y = 0).
- Five studio rigs retain interactive transform controls and their original IDs.
- Horizontal asymmetric book pile at left rear; cut-off rangefinder at upper-right;
  partially cropped stationery foreground left; olive vase at left edge.
- Materials/texture resources retain the authored PBR maps. No arbitrary
  global color overwrite of books/leaves. Parchment is procedural, with
  explicit repeatable strokes rather than uncontrolled randomness.
- Props each have an independent Suspense boundary and do not block the main book.
- Meshopt main book is used by default **only in this experimental branch**.
  `?codec=raw` selects original book for A/B reference.
- Original main branch and official custom domain untouched.

## QA still required
- 1920x1080 real-browser camera composition and PBR comparison to reference
- Geometry bottom-to-table alignment and shadow contact on all five rigs
- Open book at steady state, 25/50/75% turning page, zoomed embossing detail
- Cold-cache performance of same browser/net for `?codec=raw` / default Meshopt
- Cross-device responsiveness and runtime WebGL errors
- Confirm Poly Haven asset provenance and any licensing before release

No claim of pixel-level fidelity or cold-cache speed is made until the visual
and runtime QA have actually been performed.

## 2026-10-08 frustum correction and selective GLTF loading
- Original V2 root positions put most prop centers outside camera screen NDC (five checked).
- Revised positions are projected against the actual 19.805° camera and constrained to screen NDC -1..1.
- Build generates selected-scene glTF entries rather than loading entire gallery sets (notably the ~31.7 MB candleholder suite). All original source meshes/textures/buffers and 2K maps remain untouched.
- PBR props stagger after main book mounts to reduce simultaneous GPU shader/texture upload.
- Still requires **real rendered screenshot review** before a production merge; projected centers are not visual fidelity.

- 2026-10-08: Chrom(e/ium) 800×450 WebGL screenshot inspected. The main book is open and photobook pages show properly, all five prop rigs have >0 meshes, and single candlestick/camera use authored 1K PBR files. Olive foliage crossed the title/subtitle; lean its model farther out toward the left page edge (rotation Z 0.73) and reduce the branch height to 235 mm. Do not claim aesthetic approval until next rendered screenshot.

## Integration checkpoint (2026-10-08)
- Production build **does not install Playwright or Chromium**; screenshot QA remains optional via `npm run qa:screenshot` only in a suitable dev environment.
- Production emits only Meshopt grimoire and five compact selected Meshopt prop GLBs, with byte/topology/texture-hash validation. The raw grimoire source files remain available for controlled A/B; no Draco build or Draco decoder copy.
- Default high-speed native leather is 1K, while `?leather=2k` remains available for photographic comparison.
- Intended to become the stable base for a separate visual-art-direction branch. Before replacing props, verify provenance, real WebGL screenshot and interaction usability.
