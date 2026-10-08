// All album geometry is authored in metres, independent from React and Three.
// Resting sheets and rotating leaves sample the same edge and binding profile.
export const PAGE_WIDTH = 0.208
export const PAGE_LENGTH = 0.286
export const PAGE_THICKNESS = 0.0003
export const COVER_THICKNESS = 0.008
export const PAGE_PHOTO_GAP = 0.0005
export const WING_PIVOT_X = 0.010
export const INNER_BLOCK_MARGIN = 0.003
export const MIN_BLOCK_THICKNESS = 0.003
export const TOTAL_BLOCK_THICKNESS = 0.024

const saturate = (x) => Math.min(1, Math.max(0, x))
const smoothstep = (start, end, u) => {
  const t = saturate((u - start) / (end - start))
  return t * t * (3 - 2 * t)
}

// u=0 is the stitched gutter; u=1 is the outer paper cut.
// Both end slopes approach zero, preventing a kink where the leaf meets the
// binding or the side-deckle. This height is used for static + animated pages.
export function restingPageLift(u) {
  const t = saturate(u)
  const binding = 0.0015 * Math.exp(-Math.pow(t / 0.19, 2))
  const fibreBow = 0.00058 * Math.pow(Math.sin(Math.PI * t), 2)
  const looseOuterCut = 0.00042 * smoothstep(0.78, 1, t)
  return binding + fibreBow + looseOuterCut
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
  const ratio = saturate((pageIndex - 1) / (totalPages - 1))
  const target = saturate((pageIndex + (direction >= 0 ? 2 : -2) - 1) / (totalPages - 1))
  const blend = ratio + (target - ratio) * saturate(progress)
  return { left: min + usable * blend, right: min + usable * (1 - blend) }
}
