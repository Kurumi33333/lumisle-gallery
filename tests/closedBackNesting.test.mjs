import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { backSculptNestOffset } from '../src/utils/closedBackNesting.js'

test('only rear decoration optionally nest when closed; no default geometry changes', () => {
  for(const c of [0,.02,.08,.149,.15,.5,1])
    assert.equal(backSculptNestOffset(c),0)
  assert.equal(backSculptNestOffset(0,3),.003)
  assert.equal(backSculptNestOffset(0,6),.006)
  assert.equal(backSculptNestOffset(.15,6),0)
  assert.equal(backSculptNestOffset(1,9),0)
})

test('rear protector correction decays continuously, open album binding stays fixed', () => {
  let p=backSculptNestOffset(0,6)
  for(let c=.001;c<=.15;c+=.001) {
    const v=backSculptNestOffset(c,6)
    assert.ok(v<=p+1e-10)
    assert.ok(v>=-1e-10)
    p=v
  }
  assert.ok(Math.abs(backSculptNestOffset(.075,6)-.003)<1e-7)
})

test('modification is scoped to back sculpture, never left front, spine, page meshes or wing', () => {
  const s=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  assert.match(s,/backSculptRef\.current\.position\.y = backSculptNestOffset\(cEase, cornerNestMm\)/)
  assert.match(s,/ref=\{backSculptRef\}/)
  assert.match(s,/rightWingRef\.current\.position\.x = rightWingPivotXForCoverEase\(cEase\)/)
  assert.match(s,/pageGutterAnchor\('right', frameRightThick, WING_TILT\)/)
})
