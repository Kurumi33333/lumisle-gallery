/**
 * Monotonic, clamped, zero-velocity-endpoint rotation interpolation.
 * Unlike the earlier p^1.25*(3-2*p^.75), this never turns past the
 * target angle before snapping backward at the end.
 */
export function flipRotationProgress(progress) {
  const p = Math.max(0, Math.min(1, progress))
  return p * p * (3 - 2 * p)
}
