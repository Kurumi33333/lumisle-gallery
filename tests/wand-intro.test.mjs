import test from 'node:test'
import assert from 'node:assert/strict'
import {
  wandIntroEnabled, wandBookOffset, WAND_TIMELINE, WAND_CIRCLE, WAND_TOUCH, circlePoint, trailBrightness, wandHandDirection, wandCircleForCamera,
} from '../src/utils/wandIntro.js'

test('wand opening is on by default and ?wand=0 restores the original timing', () => {
  assert.equal(wandIntroEnabled(''), true)
  assert.equal(wandIntroEnabled('?wand=0'), false)
  assert.equal(wandBookOffset(false), 0)
  assert.equal(wandBookOffset(true), WAND_TIMELINE.bookOffset)
})

test('the book only starts rising after the circle is closed and the flash has begun', () => {
  const w = WAND_TIMELINE
  assert.ok(w.drawAt + w.drawFor <= w.flashAt + 1e-9)
  assert.ok(w.flashAt < w.bookOffset + 0.3) // levitation starts 0.3s into the original timeline
})

test('the sigil is a closed circle of constant radius hanging clear above the album', () => {
  const [cx, cy, cz] = WAND_CIRCLE.centre
  const start = circlePoint(0)
  const end = circlePoint(1)
  assert.ok(Math.hypot(start[0] - end[0], start[1] - end[1], start[2] - end[2]) < 1e-9)
  let lowest = Infinity
  for (let t = 0; t <= 1; t += 0.01) {
    const p = circlePoint(t)
    // constant radius ignoring the tiny hand wobble
    assert.ok(Math.abs(Math.hypot(p[0] - cx, p[1] - cy, p[2] - cz) - WAND_CIRCLE.radius) < 0.004)
    lowest = Math.min(lowest, p[1])
  }
  // Closed album top is y=0.047: the stroke must clear it by at least 2 cm.
  assert.ok(lowest > 0.047 + 0.02, `stroke dips to ${lowest}`)
  assert.ok(WAND_TOUCH.point[1] > 0.047 + 0.01)
})

test('the wand is held like a hand holds it, not like a pen', () => {
  for (let t = 0; t <= 1; t += 0.05) {
    const tip = circlePoint(t)
    const d = wandHandDirection(tip, circlePoint(0))
    assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-6)
    // the hand end (+z, towards the camera) is nearer the viewer than the tip
    assert.ok(d[2] > 0.5, `hand end z-component ${d[2]}`)
    // and the shaft stays shallow rather than standing upright like a pen
    const elevation = Math.asin(Math.abs(d[1])) * 180 / Math.PI
    assert.ok(elevation < 35, `elevation ${elevation}deg`)
  }
})

test('trail is dark ahead of the pen, hottest at the head, cooler behind', () => {
  const n = 100
  assert.equal(trailBrightness(80, n, 0.5), 0)
  const head = trailBrightness(49, n, 0.5)
  const tail = trailBrightness(2, n, 0.5)
  assert.ok(head > tail && tail > 0)
})

test('the sigil can be seated on the view axis, facing the lens, so it sits dead centre', () => {
  const cam = [0, 0.54, 0.88]
  const f = [0, -0.5, -0.866]
  const r = [1, 0, 0]
  const up = [0, 0.866, -0.5]
  const c = wandCircleForCamera(cam, r, up, f)
  const off = [0, 1, 2].map((i) => c.centre[i] - cam[i])
  const len = Math.hypot(...off)
  // centre lies along the forward axis (no lateral offset) ...
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(off[i] / len - f[i]) < 1e-3)
  // ... and every stroke point is the same distance from it in a plane facing the camera
  for (let t = 0; t < 1; t += 0.1) {
    const p = circlePoint(t, c)
    const d = [0, 1, 2].map((i) => p[i] - c.centre[i])
    assert.ok(Math.abs(d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) < 0.004)
  }
})
