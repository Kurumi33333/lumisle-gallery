/**
 * Closed antique book casing: align physical exterior envelopes, not photo
 * pages or sculpt geometry. Measurements from the *raw* authored GLBs
 * (trimesh, 2026-10-10; GRIMOIRE_SCALE = 0.3556):
 *
 *                world minX      world maxX
 *   front cover  -0.03433        0.22892
 *   back cover   -0.01413        0.24888
 *
 * The GLBs themselves have <1mm width difference. The 20mm offset comes from
 * mounting the wings at -10mm/+10mm in the closed state.
 *
 * At cEase = 0, move the WHOLE back wing onto the front's envelope.
 * This keeps its sculpt, leather liner and paper stack rigidly together.
 * While the antique binding opens, its flexible hinge regains its 20mm
 * spine offset BEFORE the first right-side page becomes exposed (cEase=.15).
 * At cEase >= .15, the exact existing interactive hinge transforms resume.
 * No changes to skinned-page anchors, camera, or open-state wing pivots.
 */
export const RIGHT_WING_OPEN_PIVOT_X = 0.010
export const CLOSED_BACK_CENTRE_CORRECTION_M = -0.02008
export const RIGHT_WING_HINGE_SETTLED_EASE = 0.15

export function rightWingPivotXForCoverEase(ease) {
  const c = Number.isFinite(ease) ? Math.max(0, Math.min(1, ease)) : 0
  const t = Math.min(1, c / RIGHT_WING_HINGE_SETTLED_EASE)
  const smooth = t * t * (3 - 2 * t)
  return RIGHT_WING_OPEN_PIVOT_X + CLOSED_BACK_CENTRE_CORRECTION_M * (1 - smooth)
}
