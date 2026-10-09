# Phase 2 — physically coherent book-paper system

Base `fix/phase1-logic-stability` (`2721e5e`), isolated draft PR #8.
Do not cherry-pick into production before geometry regression is reviewed.

## Mechanical model
- Unit: metres. `boundPageMath.js` alone owns the paper width, page depth,
  leaf thickness, cover thickness, page rest profile, page tangents and wing gutter anchors.
- Both photo crowns use `makeBoundPhotoCrown(side)`. The paper edges close into
  the deckle stack with a 1mm skirt.
- Both stacks share a `makeLayeredPageBlock()` geometry: 28 tiny, repeatable
  micro-corrugations on side cuts. Page mass is encoded as Y-scale, preserving
  exactly 24mm total leaf block thickness across every interactive turn.
- All five skinned turning sheets read the live anchors from the **same** wing
  transforms as the resting crown; the old 10mm guessed gutter is fallback only.
- At rest, the 32-bone leaf tangents integrate the very same restingPageLift()
  curve; while turning, the resting component gradually reverses handedness
  as the upward surface changes from the front to the back of the leaf.
- Intro now uses **three backward** moving leaves: 7/8 → 5/6 → 3/4 → 1/2. Previous code drove four forward turns while trying to return to the first spread. Current moving faces match the corresponding outgoing/incoming photo content and the left-to-right mass transfer.

## Invariants to verify
- 0% forward face coincides with the static right sheet; 100% forward reverse
  face coincides with the new left sheet. Backward direction is symmetric.
- At both endpoints, page cut and sheet follow wing tilt, not a flat world plane.
- No seam crack or photo jump when flipping between right and left.
- No introduced 2K download or extra model. Geometry memory increases moderately:
  layered side cuts are built only once and shared between the two blocks.

## QA
- `npm run test:logic`: gutter transforms, bounded stationary profile, conserved
  thickness, full finite mesh attributes, outward side normals, tangent integration.
- Cloudflare Playwright smoke: app mounts, all props mount, no JS errors, real
  forward and backward 25% angles remain correct.
- Cloudflare Pages build publishes `phase2-midpoint-forward.jpg` and
  `phase2-midpoint-backward.jpg` from real WebGL midpoint renders.
- The cover reaches its opening angle before the intro paper cascade.
- Dynamic face tint and roughness now match the static photo surface.
- REQUIRED visual review: 0/25/50/75/100% both directions; closed/open intro,
  corner tease, quick repeat flips and texture handoff.
- Real desktop GPU frame pacing and first-visit loading not represented by
  headless software rasterizer tests.

Visual review and real-hardware check remain separate gates: this is not a
claim of production readiness.

## Visual correction — rounded leaf in flight
- Replaced scattered per-bone bends with a single smooth mid-air tangent
  envelope, so the 32 bones form a continuous arc, not a stiff vertical flap.
- Reduced exaggerated root lift from 28mm to 12mm.
- Disabled directional shadow casting on the four transient skinned leaves;
  preserved their diffuse lighting and underlying book contact shadows.
- Regression tests require nonzero, bounded distributed flex at 25/50/75% in
  both directions, with zero extra bending at 0% and 100%.
- Must still compare browser midpoint screenshots before declaring visual QA
  passed.

## Latest silhouette pass
- Narrowed the flex envelope to the midpoint: 1.62rad smooth free-edge curl
  peaks near 50%, then eases on both quarter-turn and late landing.
- Reduced false hinge separation from 12mm to 3.5mm. The rest anchor and
  stationary book geometry are unchanged.
- Replaced accumulated per-joint X roll with adjacent differences from one
  continuous torsion envelope. This gives the near/far fore-edge a soft twist.
- Added local silhouette/landing bounds and roll continuity unit assertions.
- Existing camera, photos, covers, desk lighting and props remain unchanged.
