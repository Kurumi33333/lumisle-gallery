import test from 'node:test'
import assert from 'node:assert/strict'
import {
  wandIntroEnabled, wandBookOffset, WAND_TIMELINE, WAND_CIRCLE, circlePoint, trailBrightness,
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

test('the stroke is a closed circle of constant radius around the album', () => {
  const [cx, , cz] = WAND_CIRCLE.centre
  const start = circlePoint(0)
  const end = circlePoint(1)
  assert.ok(Math.hypot(start[0] - end[0], start[2] - end[2]) < 1e-9)
  for (let t = 0; t <= 1; t += 0.05) {
    const p = circlePoint(t)
    assert.ok(Math.abs(Math.hypot(p[0] - cx, p[2] - cz) - WAND_CIRCLE.radius) < 1e-9)
  }
})

test('trail is dark ahead of the pen, hottest at the head, cooler behind', () => {
  const n = 100
  assert.equal(trailBrightness(80, n, 0.5), 0)
  const head = trailBrightness(49, n, 0.5)
  const tail = trailBrightness(2, n, 0.5)
  assert.ok(head > tail && tail > 0)
})
