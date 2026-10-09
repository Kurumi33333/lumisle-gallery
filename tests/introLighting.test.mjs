import test from 'node:test'
import assert from 'node:assert/strict'
import { introGlowIntensity, settledGlowIntensity } from '../src/utils/introLighting.js'

test('book glow at final cinematic pose matches the interactive pose', () => {
  const end = introGlowIntensity(94, 0)
  assert.ok(end > .4 && end < .5)
  assert.equal(end, settledGlowIntensity(94))
  assert.notEqual(end, .12)
})
test('cinematic glow is continuous at endpoint and monotonic through levitation', () => {
  let previous = 0
  for (let y = 18; y <= 94; y += .5) {
    const current = introGlowIntensity(y, 0)
    assert.ok(current >= previous)
    previous = current
  }
  assert.ok(Math.abs(introGlowIntensity(94, 0) - introGlowIntensity(94.0001, 0)) < 1e-5)
})
