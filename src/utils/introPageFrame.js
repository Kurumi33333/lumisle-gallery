// Deterministic opening cascade: each paper occupies exactly one interval.
// At the hinge boundary the old leaf has finished and the next leaf starts flat.
// This avoids concurrent overlapping SkinnedMesh surfaces at f=1 and f=2.
export function getIntroPageFrame(f, coverOpen = true) {
  const p = Math.max(0, Math.min(3, Number.isFinite(f) ? f : 0))
  const slot = !coverOpen || p >= 3 ? 0 : p < 1 ? 1 : p < 2 ? 2 : 3
  // The sheet about to lift completely covers the newly exposed left image
  // at progress zero. Do not reveal an outdated left photo at f=.01.
  // The book's cover starts opening ~400ms before the first sheet moves.
  // A static 5/8 spread during that interval is a visible photo mismatch:
  // it can even be caught in a screenshot. Hold the true 7/8 spread until
  // the first page is actually lifting, then reveal page 5 underneath it.
  // The small lift threshold also prevents a single frame of under-page
  // flicker at exactly p=0 as the skinned mesh's first pose initializes.
  const firstLeafLifted = p >= 0.06
  const leftPage = p < 1 ? (firstLeafLifted ? 5 : 7) : p < 2 ? 3 : 1
  const rightPage = p < 1 ? 8 : p < 2 ? 6 : p < 3 ? 4 : 2
  return { slot, leftPage, rightPage }
}
