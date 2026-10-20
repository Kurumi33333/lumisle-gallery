// All album geometry is authored in metres, independent from React and Three.
// Resting sheets and rotating leaves sample the same edge and binding profile.
export const PAGE_WIDTH = 0.208
export const PAGE_LENGTH = 0.286
export const PAGE_THICKNESS = 0.0003
export const COVER_THICKNESS = 0.008
export const PAGE_PHOTO_GAP = 0.0005
export const WING_PIVOT_X = 0.010
// Negative: the paper blocks reach past the wing pivot towards the spine, so the
// open spread has a narrow crease (about 4 mm at album scale) instead of a
// 13 mm slot with the hinge plate visible.
export const INNER_BLOCK_MARGIN = -0.0065
// A side with nothing left to turn holds only its fixed end sheet (page 1 on
// the left, the last page on the right): a sliver, not a 3 mm block of paper.
export const MIN_BLOCK_THICKNESS = 0.0008
export const TOTAL_BLOCK_THICKNESS = 0.024

const saturate = (x) => Math.min(1, Math.max(0, x))
const smoothstep = (start, end, u) => {
  const t = saturate((u - start) / (end - start))
  return t * t * (3 - 2 * t)
}

// u=0 is the stitched gutter; u=1 is the outer paper cut.
// A bound sheet leaves the gutter at its lowest point, climbs steeply out of
// the binding to a crest about a fifth of the way across, then relaxes to the
// outer deckle with a near-zero slope. The earlier profile put a ridge ON the
// gutter instead, which read as two flat boards separated by a bar.
// This height is used for static + animated pages.
export function restingPageLift(u) {
  const t = saturate(u)
  const rise = 1 - Math.exp(-t / 0.12)
  const crest = 0.0095 * rise * Math.exp(-t / 0.35) * (1 - smoothstep(0.45, 1, t))
  const fibreBow = 0.00058 * Math.pow(Math.sin(Math.PI * t), 2)
  const looseOuterCut = 0.00042 * smoothstep(0.78, 1, t)
  return crest + fibreBow + looseOuterCut
}

// Tangent in radians (a small-angle derivative dy/dx) for the 32-bone page.
// Numerical slope uses the very same restingPageLift as the planar geometry.
export function restingPageSlope(u) {
  const h = 0.0001
  const left = Math.max(0, u - h)
  const right = Math.min(1, u + h)
  return Math.atan((restingPageLift(right) - restingPageLift(left)) /
    ((right - left) * PAGE_WIDTH))
}

export function pageGutterAnchor(side, thickness, wingTilt) {
  if (side !== 'left' && side !== 'right') throw new Error('Invalid page side')
  const sign = side === 'right' ? 1 : -1
  const angle = sign * wingTilt
  // Parent wing pivot lives at y=COVER_THICKNESS/2. The block is centered
  // 3mm away from the pivot after accounting for its half width.
  const localX = sign * INNER_BLOCK_MARGIN
  const localY = COVER_THICKNESS / 2 + thickness +
    PAGE_PHOTO_GAP + restingPageLift(0)
  return {
    x: sign * WING_PIVOT_X + Math.cos(angle) * localX - Math.sin(angle) * localY,
    y: COVER_THICKNESS / 2 + Math.sin(angle) * localX + Math.cos(angle) * localY,
  }
}

export function blockThicknessPair(pageIndex, totalPages, progress = 0, direction = 1) {
  const min = MIN_BLOCK_THICKNESS
  const usable = TOTAL_BLOCK_THICKNESS - 2 * min
  const ratio = saturate((pageIndex - 1) / (totalPages - 2))
  const target = saturate((pageIndex + (direction >= 0 ? 2 : -2) - 1) / (totalPages - 2))
  const blend = ratio + (target - ratio) * saturate(progress)
  return { left: min + usable * blend, right: min + usable * (1 - blend) }
}
