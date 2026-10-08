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
