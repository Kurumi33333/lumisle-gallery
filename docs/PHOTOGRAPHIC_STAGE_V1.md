# Photographic Stage V1 — visual upgrade candidate

User benchmark: the provided warm photographic open-book hero (rich brass/brown
props, aged creamy paper, tabletop depth and cinematic natural light).

**Visual change A: actual antique vessel mesh.**
The previous left-side vase was generated from a 32-segment lathe with a
flat metallic material: no authored edge wear or patina. This proposal
substitutes the repository's **Poly Haven CC0 brass_goblet_01** as an aged
ornate tabletop vessel supporting the existing olive foliage. It is a
goblet-shaped vessel rather than a purpose-built florist vase. Art direction
must judge whether the silhouette fits the reference; keep this isolated
until a screenshot approves it. The production build extracts only the
selected vessel, embeds its source-authored 1K PBR images unchanged and
Meshopt encodes its geometry, retaining vertex/index counts.

**Visual change B: leather and paper material tuning.**
- Leather micro-relief normalScale 1.25 -> 0.78; roughness .38 -> .46
- Gold tooling roughness .25 -> .38, reduced environment glare
- Page surface stays physically matte, lightly aged/creamy (#f4e9db).
- No changes to 3D grimoire topology, album bitmap, SkinnedMesh or flip logic.

**Gates:** human inspection of full-size open-book shot and 25/50/75% page turn;
compare source reference for paper warmth, legibility, cast shadows, physical
plausibility and visual hierarchy; measure real-GPU performance. Preserve
main for rollback; do not merge unapproved art direction.

## Visual screenshot correction — V1b
First 1500x815 Chromium screenshot reviewed. Despite detailed PBR materials, the
dominant visual fail was COMPOSITION: main book read as a front-facing rectangle,
three volumes dominated the left third, and the metal vessel was obscured.

Second pass proposes a physical 3/4 book pose instead of nearly orthogonal:
book root X rotation 50.9° -> 34°, Y 2.8° -> -4.5°, Z -0.8° -> -2.2°.
Lower center by 39.6mm (133.6 -> 94.0), disable 6mm floating/breathing
and minimize artificial localized book glow. Scale left books to 0.74,
move them rearward; bring the plant's vessel forward of the pile.

These are test poses subject to **new full screenshot acceptance** and page-turn
regression before any merge. Do not touch production main.

## Resting paper geometry experiment
The page stack remains a `boxGeometry` used for edge thickness and click bounds, but each visible photo surface adds a 30×12 segment, y-curved PlaneGeometry. Binding rises by ~2.8mm, outer corners by ~1.3mm; the center bows ~0.65mm. Both sheets reuse the actual active photo textures/materials and track the changing left/right stack thickness. Dynamic SkinnedMesh turning remains untouched. Toggle `?paper=flat` to compare against the prior flat stack. QA MUST verify UV orientation and no double-image/z-fighting or turn-through.
