// Frame-safe presentation progress for the intro three-sheet cascade.
//
// GSAP represents the wall-clock *target*. If a loaded 3D scene stalls for
// 100-400ms, jumping the shown cascade straight to the target skips whole
// photos/pages in ONE painted frame. Limit only the visible sheet movement;
// never alter GSAP timing or interactive flip simulation.
export const MAX_CASCADE_ADVANCE_PER_FRAME = 0.075
export function advanceIntroCascade(previous, requested, maximum = MAX_CASCADE_ADVANCE_PER_FRAME) {
  const prior = Math.max(0, Math.min(3, Number.isFinite(previous) ? previous : 0))
  const target = Math.max(0, Math.min(3, Number.isFinite(requested) ? requested : prior))
  const step = Math.max(0.001, Math.min(0.15, maximum))
  // Forward-only while playing; a restart uses an explicit reset to 0.
  return Math.min(target, prior + step)
}
export function introCascadeAtRest(displayed, requested) {
  return requested >= 3 - 1e-6 && displayed >= 3 - 1e-6
}
