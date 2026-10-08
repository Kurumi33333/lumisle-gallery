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
