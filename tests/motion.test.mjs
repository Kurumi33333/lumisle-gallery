import test from 'node:test'
import assert from 'node:assert/strict'
import { MOTION, leafRotationEase } from '../src/utils/motion.js'

test('leaf rotation is monotone, clamped, zero-velocity at both ends and lands slower than it lifts', () => {
  assert.equal(leafRotationEase(0), 0)
  assert.equal(leafRotationEase(1), 1)
  assert.equal(leafRotationEase(-3), 0)
  assert.equal(leafRotationEase(7), 1)
  let last = 0
  for (let i = 0; i <= 2000; i++) {
    const v = leafRotationEase(i / 2000)
    assert.ok(v >= last - 1e-12)
    last = v
  }
  const h = 1e-4
  assert.ok(leafRotationEase(h) < 1e-6 && 1 - leafRotationEase(1 - h) < 1e-6)
  // velocity just after lift-off vs just before landing (same distance from the ends)
  const lift = leafRotationEase(0.2) - leafRotationEase(0.1)
  const land = leafRotationEase(0.9) - leafRotationEase(0.8)
  assert.ok(lift > land, 'leaf should land more gently than it lifts')
})

test('intro stages overlap in the intended order and the cascade ends after the cover settles', () => {
  const m = MOTION.intro
  assert.ok(m.coverAt > m.hoverAt && m.coverAt < m.hoverAt + m.hoverFor, 'cover starts while the album rises')
  assert.ok(m.cascadeAt >= m.coverAt + m.coverFor - 1e-9, 'leaves wait for the cover')
  assert.ok(m.uiAt < m.cascadeAt + m.cascadeFor, 'UI reveals before the last leaf finishes')
})

test('each intro leaf takes about as long as a click flip', () => {
  const perLeaf = (MOTION.intro.cascadeFor / 3) * 1000
  assert.ok(Math.abs(perLeaf - MOTION.flip.clickMs) < 150)
})

test('queued flips are faster than a single flip but not instantaneous', () => {
  assert.ok(MOTION.flip.queuedMs < MOTION.flip.clickMs && MOTION.flip.queuedMs > 300)
})
