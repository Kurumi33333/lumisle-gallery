import { leafRotationEase } from './motion.js'

/**
 * Monotonic, clamped, zero-velocity-endpoint rotation interpolation, biased so
 * the leaf lifts quickly and lands more slowly (see MOTION.flip.landingBias).
 * Unlike the earlier p^1.25*(3-2*p^.75), this never turns past the
 * target angle before snapping backward at the end.
 */
export function flipRotationProgress(progress) {
  return leafRotationEase(progress)
}
