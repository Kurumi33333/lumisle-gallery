/**
 * Wand opening: a wand appears above the closed album, draws one glowing sigil
 * in the air, taps towards the cover with a flash of light, and only then does
 * the album rise and open (the pre-existing intro, unchanged, just started later).
 *
 * Pure helpers shared by the GSAP timeline, the scene component and tests.
 * Disable with ?wand=0 to get the previous intro timing.
 */
export function wandIntroEnabled(search = '') {
  return new URLSearchParams(search).get('wand') !== '0'
}

// Seconds the wand sequence adds in front of the original timeline.
// appear: the hand brings the wand in; draw: the outer ring is traced; sigil:
// the inner runes ignite from the closed ring; flash: the shockwave and burst.
export const WAND_TIMELINE = Object.freeze({
  appearAt: 0.15,
  appearFor: 0.55,
  drawAt: 0.55,
  drawFor: 1.5,
  sigilAt: 1.75,
  sigilFor: 1.1,
  flashAt: 2.15,
  flashFor: 1.2,
  leaveAt: 2.25,
  leaveFor: 0.6,
  ringFadeAt: 2.9,
  ringFadeFor: 1.3,
  // The original timeline (levitate / cover / cascade) starts this much later.
  bookOffset: 2.2,
})

export function wandBookOffset(enabled = true) {
  return enabled ? WAND_TIMELINE.bookOffset : 0
}

// The sigil hangs in the AIR above the closed album, standing in a plane that
// faces the camera, like a symbol drawn on glass. Nothing about it touches the
// desk or the book: the lowest point of the stroke clears the cover by `clearance`.
// (Measured closed album: x -0.018..0.153, top y 0.047, z 0.076..0.284.)
export const WAND_ALBUM = Object.freeze({
  centre: Object.freeze([0.067, 0.047, 0.18]), // middle of the cover's top face
})

const SIGIL_RADIUS = 0.05
const SIGIL_HEIGHT = 0.125 // centre height above the desk
const CAMERA_DIR = (() => {
  const v = [-0.07, 0.5, 0.7]
  const n = Math.hypot(...v)
  return v.map((x) => x / n)
})()
// Orthonormal basis of the camera-facing plane: u across, v "up" along the plane.
const PLANE_U = (() => {
  const [nx, ny, nz] = CAMERA_DIR
  // cross((0,1,0), n)
  const u = [nz, 0, -nx]
  const l = Math.hypot(...u)
  return u.map((x) => x / l)
})()
const PLANE_V = (() => {
  const [nx, ny, nz] = CAMERA_DIR
  const [ux, uy, uz] = PLANE_U
  return [ny * uz - nz * uy, nz * ux - nx * uz, nx * uy - ny * ux]
})()

export const WAND_CIRCLE = Object.freeze({
  centre: Object.freeze([WAND_ALBUM.centre[0], SIGIL_HEIGHT, WAND_ALBUM.centre[2]]),
  radius: SIGIL_RADIUS,
  // Angle the stroke starts at (radians, in the sigil plane).
  startAngle: Math.PI * 0.85,
  u: Object.freeze(PLANE_U),
  v: Object.freeze(PLANE_V),
})

/**
 * The same sigil, re-seated so it is dead centre on screen and a true circle:
 * its centre sits on the camera's view axis at the album's depth and its plane
 * faces the lens exactly (u = camera right, v = camera up). Vectors are plain
 * [x, y, z] arrays so this stays free of three.js.
 */
export function wandCircleForCamera(position, right, up, forward, base = WAND_CIRCLE) {
  const depth = [0, 1, 2].reduce((sum, i) => sum + (base.centre[i] - position[i]) * forward[i], 0)
  return Object.freeze({
    ...base,
    centre: Object.freeze([0, 1, 2].map((i) => position[i] + forward[i] * depth)),
    u: Object.freeze([...right]),
    v: Object.freeze([...up]),
  })
}

// Where the finishing touch lands: just above the cover, never on it.
export const WAND_TOUCH = Object.freeze({
  point: Object.freeze([WAND_ALBUM.centre[0], WAND_ALBUM.centre[1] + 0.03, WAND_ALBUM.centre[2]]),
})

/** Point on the sigil for stroke progress in [0,1]; 1 closes on 0. */
export function circlePoint(progress, circle = WAND_CIRCLE) {
  const t = Math.min(1, Math.max(0, progress))
  const angle = circle.startAngle - Math.PI * 2 * t
  // A slight hand wobble so the stroke isn't a machine-perfect orbit.
  const wobble = 0.0025 * Math.sin(t * Math.PI * 6) * Math.sin(Math.PI * t)
  const a = Math.cos(angle) * circle.radius
  const b = Math.sin(angle) * circle.radius + wobble
  return [
    circle.centre[0] + circle.u[0] * a + circle.v[0] * b,
    circle.centre[1] + circle.u[1] * a + circle.v[1] * b,
    circle.centre[2] + circle.u[2] * a + circle.v[2] * b,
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

// Normal of the sigil plane (towards the camera) in the same basis as u / v.
export const WAND_PLANE_NORMAL = Object.freeze([
  PLANE_U[1] * PLANE_V[2] - PLANE_U[2] * PLANE_V[1],
  PLANE_U[2] * PLANE_V[0] - PLANE_U[0] * PLANE_V[2],
  PLANE_U[0] * PLANE_V[1] - PLANE_U[1] * PLANE_V[0],
])

export const WAND_BODY = Object.freeze({
  // Unit vector from the tip towards the hand when held: pointing away from
  // the wrist, the way a wand is actually gripped (tip a little above the hand,
  // hand towards the viewer and to the right), not standing up like a pen.
  direction: Object.freeze((() => {
    const v = [0.6, -0.35, 0.72]
    const n = Math.hypot(...v)
    return v.map((x) => x / n)
  })()),
  length: 0.2,
  // How much the wrist follows the tip: 0 = fixed hand, 1 = rigid pen. A wand is
  // turned from the wrist, so the grip drifts only a little as the tip circles.
  wristFollow: 0.35,
})

/**
 * Direction from the tip towards the hand for a tip at `tip`, given where the
 * stroke began (`origin`). The wrist stays near its resting spot and moves a
 * fraction of the tip's travel, so the wand pivots instead of translating.
 */
export function wandHandDirection(tip, origin, body = WAND_BODY) {
  const wrist = [0, 1, 2].map((i) =>
    origin[i] + body.direction[i] * body.length + (tip[i] - origin[i]) * body.wristFollow)
  const d = [0, 1, 2].map((i) => wrist[i] - tip[i])
  const n = Math.hypot(...d) || 1
  return d.map((x) => x / n)
}
