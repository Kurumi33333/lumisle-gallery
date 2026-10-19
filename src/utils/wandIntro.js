/**
 * Wand opening: a wand appears, draws one glowing circle around the closed
 * album on the desk, a flash rolls outward, and only then does the album rise
 * and open (the pre-existing intro, unchanged, just started later).
 *
 * Pure helpers shared by the GSAP timeline, the scene component and tests.
 * Disable with ?wand=0 to get the previous intro timing.
 */
export function wandIntroEnabled(search = '') {
  return new URLSearchParams(search).get('wand') !== '0'
}

// Seconds the wand sequence adds in front of the original timeline.
export const WAND_TIMELINE = Object.freeze({
  appearAt: 0.15,
  appearFor: 0.45,
  drawAt: 0.5,
  drawFor: 1.5,
  flashAt: 2.0,
  flashFor: 0.9,
  leaveAt: 2.05,
  leaveFor: 0.5,
  ringFadeAt: 2.35,
  ringFadeFor: 1.1,
  // The original timeline (levitate / cover / cascade) starts this much later.
  bookOffset: 2.0,
})

export function wandBookOffset(enabled = true) {
  return enabled ? WAND_TIMELINE.bookOffset : 0
}

// The summoning circle lies on the desk plane under the spot the album will
// float up to (the resting album sits low in frame, so the circle is centred
// on the screen where the open book ends up rather than around the closed one).
export const WAND_CIRCLE = Object.freeze({
  centre: Object.freeze([0.0123, 0.03, 0.03]),
  radius: 0.125,
  // Angle the stroke starts at (radians, measured in the XZ plane).
  startAngle: Math.PI * 0.85,
})

/** Point on the circle for stroke progress in [0,1]; 1 closes on 0. */
export function circlePoint(progress, circle = WAND_CIRCLE) {
  const t = Math.min(1, Math.max(0, progress))
  const angle = circle.startAngle - Math.PI * 2 * t
  // A slight hand wobble so the stroke isn't a machine-perfect orbit.
  const wobble = 0.0035 * Math.sin(t * Math.PI * 6) * Math.sin(Math.PI * t)
  return [
    circle.centre[0] + Math.cos(angle) * circle.radius,
    circle.centre[1] + wobble,
    circle.centre[2] + Math.sin(angle) * circle.radius,
  ]
}

/**
 * Brightness of the trail point at index `i` of `n` while the stroke has
 * reached `drawn` (0..1). The head is hot and the tail cools towards `floor`.
 */
export function trailBrightness(i, n, drawn, floor = 0.35) {
  const position = i / Math.max(1, n - 1)
  if (position > drawn) return 0
  const age = drawn <= 0 ? 0 : (drawn - position) / Math.max(drawn, 1e-6)
  return floor + (1 - floor) * Math.pow(1 - Math.min(1, age), 2.2)
}

export const WAND_BODY = Object.freeze({
  // Unit vector from the tip towards the hand, up and towards the camera.
  direction: Object.freeze([0.5, 0.78, 0.38]),
  length: 0.17,
})
