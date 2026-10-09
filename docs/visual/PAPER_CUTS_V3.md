# Paper-cuts V3 — visual experiment

## Intent
Make the grimoire feel like a bound physical album rather than two textured boxes, without redesigning the accepted camera, cover art, page content, props, or interaction.

## Implementation
- `GrayboxBook.jsx`: Keeps first-spread image UVs and the existing bowed top sheet. A 1mm-overlapping perimeter skirt closes the raised photo surface down into its solid stack on all four sides. Top and cut remain two material groups in one BufferGeometry; that adds one draw call per resting crown compared with the top-only plane, but no extra mesh, texture download or per-frame geometry upload.
- `SkinnedDynamicPage.jsx`: Closes the 0.3mm physical leaf with four skinned cut-edge ribbons. They inherit the same bone weights as the front/back leaf, so corners curl consistently. It adds one material draw call per visible turning leaf; no page images or animation timing changed.
- `?paper=flat` remains the flat-stack comparison. All album/lighting/desk/foliage/codec toggles stay as before.

## Acceptance gates (not automatically assumed passed)
1. Cloudflare preview build succeeds for the exact commit.
2. Inspect live 1500x815 Chromium WebGL screenshot after intro finishes; confirm both resting-page crowns stay aligned with the page stacks.
3. Capture 25%, 50%, 75% forward and reverse flips on a real GPU: no inside-out edges, no floating seam, no photo UV inversion, and no page flicker.
4. Inspect paper cuts at oblique camera angles and slow movement; they should not look like a 5mm golden plate near the binding.
5. Compare performance with the previous visual preview; the new geometry must not noticeably change frame pacing or transfer size.

**Do not merge this draft solely on source-level checks.**
