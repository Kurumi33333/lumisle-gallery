import test from 'node:test'
import assert from 'node:assert/strict'
import {isFrontCamera,frontFraming,FRONT_CAMERA} from '../src/utils/frontFraming.js'

test('front view is opt-in, leaving original and old P4 previews unchanged',()=>{
  assert.equal(isFrontCamera(''),false)
  assert.equal(isFrontCamera('?cameraPass=oblique'),false)
  assert.equal(isFrontCamera('?cameraPass=front'),true)
})

test('straight-on view has no sideways skew and leaves breathing animation untouched',()=>{
  assert.equal(FRONT_CAMERA.position[0],FRONT_CAMERA.target[0])
  assert.ok(FRONT_CAMERA.position[1]>.45)
  assert.ok(FRONT_CAMERA.position[2]>.8)
  assert.ok(FRONT_CAMERA.target[1]>=.028)
})

test('desktop is slightly closer while portrait keeps protective margins',()=>{
  const a=frontFraming(16/9)
  const b=frontFraming(9/16)
  assert.ok(a.zoom>=1.2 && a.zoom<=1.27)
  assert.ok(b.zoom<=1.12)
  assert.equal(frontFraming(16/9,1.2).zoom,a.zoom*1.2)
})
