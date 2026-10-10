import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  rightWingPivotXForCoverEase, RIGHT_WING_OPEN_PIVOT_X,
  CLOSED_BACK_CENTRE_CORRECTION_M, RIGHT_WING_HINGE_SETTLED_EASE,
} from '../src/utils/closedShellAlignment.js'

test('measured 20.08mm front/back GLB mounting mismatch is removed at fully closed', () => {
  // The source GLBs are almost identical in width. These are the measured
  // closed-space envelopes BEFORE the correction (metres).
  const front = [-0.03433, 0.22892]
  const back = [-0.01413, 0.24888]
  const correction = rightWingPivotXForCoverEase(0) - RIGHT_WING_OPEN_PIVOT_X
  assert.ok(Math.abs(correction - CLOSED_BACK_CENTRE_CORRECTION_M) < 1e-9)
  const aligned = back.map(x => x + correction)
  assert.ok(Math.abs(aligned[0] - front[0]) < .00025, 'left shell edges aligned within 0.25mm')
  assert.ok(Math.abs(aligned[1] - front[1]) < .00025, 'right shell edges aligned within 0.25mm')
})

test('correction resolves entirely before right photo pages reveal; 100% open is unchanged', () => {
  const initial = rightWingPivotXForCoverEase(0)
  assert.ok(Math.abs(initial + .01008) < 1e-8)
  let previous = initial
  for (let c=0; c<=.15; c+=.001) {
    const x=rightWingPivotXForCoverEase(c)
    assert.ok(x >= previous-1e-10)
    assert.ok(x<=RIGHT_WING_OPEN_PIVOT_X + 1e-10)
    previous=x
  }
  for(const c of [RIGHT_WING_HINGE_SETTLED_EASE,.151,.5,.85,.985,1]) {
    assert.equal(rightWingPivotXForCoverEase(c),RIGHT_WING_OPEN_PIVOT_X)
  }
  assert.equal(rightWingPivotXForCoverEase(NaN),initial)
})

test('move the whole wing, not independent sculpt, page anchors or bones', () => {
  const book=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  assert.match(book,/rightWingRef\.current\.position\.x = rightWingPivotXForCoverEase\(cEase\)/)
  assert.match(book,/pageGutterAnchor\('right', frameRightThick, WING_TILT\)/)
  assert.match(book,/ref=\{rightWingRef\}/)
  assert.doesNotMatch(book, /<group\s+name="BackCoverSculpt"\s+position=\{/)
})
