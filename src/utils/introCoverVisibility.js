/**
 * Cover and page material must never be given unrelated poses.
 *
 * The first moving leaf is world-spine anchored (not a child of the cover).
 * It rests almost flat even when the front cover is vertical. Revealing it
 * at cEase >= 0.5 creates the physically impossible screenshot: suspended
 * loose paper to the left, ornamental cover standing in the middle.
 *
 * Right-stack paper is part of the back board; show it earlier so the
 * opening doesn't become a black two-page spread. The left stack ALSO
 * belongs to the front board and must travel with it; withholding it until
 * 85% exposes the decorative OUTSIDE surface as an impossible interior page.
 * Only the world-spine free leaf must wait for a near-settled cover.
 */
export const INTRO_RIGHT_REVEAL = 0.15
export const INTRO_LEFT_REVEAL = 0.15
export const INTRO_LEAF_RELEASE = 0.985

export function introCoverVisibility(openEase) {
  const c = Number.isFinite(openEase) ? Math.min(1, Math.max(0, openEase)) : 0
  const rightStack = c >= INTRO_RIGHT_REVEAL
  const leftStack = c >= INTRO_LEFT_REVEAL
  const movingLeaf = c >= INTRO_LEAF_RELEASE
  return {
    rightStack,
    leftStack,
    movingLeaf,
    // Keep the free-floating leaf hidden while the ornate board pivots;
    // don't project its giant hard-edged shadow across the right-hand image.
    // Reintroduce its physical contact shadow once nearly flat, before riffle.
    frontCoverShadow: !rightStack || movingLeaf,
  }
}
