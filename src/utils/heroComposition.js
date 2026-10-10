// P3.1: deterministic hero framing without changing the physical book rig,
// camera angle, animation state, or photo-page projection.
export const HERO_DESKTOP_ZOOM = 1.22
export const HERO_MOBILE_ZOOM = 1.12
export const HERO_TARGET_Y = 0.028

export function heroFraming(aspect, userZoom = 1) {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9
  const z = Number.isFinite(userZoom) && userZoom > 0 ? userZoom : 1
  // A narrow portrait viewport has less room for the gutter and page corners.
  // Ease to a more conservative zoom to protect both physical wings.
  const t = Math.min(1, Math.max(0, (a - 0.95) / 0.5))
  const smooth = t * t * (3 - 2 * t)
  return {
    zoom: z * (HERO_MOBILE_ZOOM + (HERO_DESKTOP_ZOOM - HERO_MOBILE_ZOOM) * smooth),
    targetY: HERO_TARGET_Y,
  }
}
