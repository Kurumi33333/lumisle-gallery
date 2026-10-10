/**
 * Localize the lower-left corner treatment to the BACK cover sculpture.
 * The front cover, back-wing pivot, book spine and both page stacks stay still.
 *
 * Diagnostic A/B on a frozen closed pose found a second rear gold protector
 * projecting below the primary front hardware. The original raw GLB envelope
 * has a 5.72mm separation between front min Y and back max Y.
 *
 * Rather than cutting golden art from the real back cover, nest just its
 * exterior sculpture closer to the front while the book is fully closed.
 * Restore authored Y before the photo-bearing right wing reveals at cEase=.15.
 */
export const BACK_SCULPT_NEST_END_EASE = 0.15
export function backSculptNestOffset(ease, nestMm = 0) {
  const mm = Number.isFinite(nestMm) ? Math.max(0, Math.min(9, nestMm)) : 0
  const c = Number.isFinite(ease) ? Math.max(0, Math.min(1, ease)) : 0
  const t = Math.min(1, c / BACK_SCULPT_NEST_END_EASE)
  const easeOut = t * t * (3 - 2 * t)
  return mm / 1000 * (1 - easeOut)
}
