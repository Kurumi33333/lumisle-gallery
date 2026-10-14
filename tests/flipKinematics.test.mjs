import test from 'node:test'
import assert from 'node:assert/strict'
import { flipRotationProgress } from '../src/utils/flipKinematics.js'
import { getPageData, getSpreadTextures, TOTAL_PAGES } from '../src/data/albumData.js'

test('rotation never overshoots or reverses direction', () => {
  assert.equal(flipRotationProgress(-2), 0)
  assert.equal(flipRotationProgress(0), 0)
  assert.equal(flipRotationProgress(1), 1)
  assert.equal(flipRotationProgress(2), 1)
  let last = 0
  for (let i = 0; i <= 1000; i++) {
    const t = flipRotationProgress(i / 1000)
    assert.ok(t >= last - 1e-12, `reversal at ${i}/1000`)
    assert.ok(t >= 0 && t <= 1)
    last = t
  }
})

test('album still resolves forward and backward page faces consistently', () => {
  assert.equal(TOTAL_PAGES, 48)
  for (let current = 1; current <= 47; current += 2) {
    const forward = getSpreadTextures(current, 1)
    assert.equal(forward.turnFrontTex, getPageData(current + 1).texture)
    assert.equal(forward.turnBackTex, forward.targetLeftTex)
    if (current > 1) {
      const backward = getSpreadTextures(current, -1)
      assert.equal(backward.turnBackTex, backward.currentLeftTex)
      assert.equal(backward.turnFrontTex, backward.targetRightTex)
    }
  }
})
