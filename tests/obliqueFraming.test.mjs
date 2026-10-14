import test from 'node:test'
import assert from 'node:assert/strict'
import {isObliqueCamera,obliqueFraming,OBLIQUE_CAMERA} from '../src/utils/obliqueFraming.js'
import {heroFraming} from '../src/utils/heroComposition.js'

test('P4 is opt-in; default hero rendering retains the original camera',()=>{
  assert.equal(isObliqueCamera('?look=hero'),false)
  assert.equal(isObliqueCamera('?look=hero&cameraPass=oblique'),true)
  assert.equal(isObliqueCamera('?cameraPass=original'),false)
})

test('off-axis camera creates real perspective, not just optical zoom',()=>{
  assert.ok(OBLIQUE_CAMERA.position[0]>=.18)
  assert.ok(OBLIQUE_CAMERA.position[1]<.54)
  assert.ok(OBLIQUE_CAMERA.position[2]<.88)
  assert.ok(OBLIQUE_CAMERA.target[1]>heroFraming(16/9,1).targetY)
})

test('responsive camera avoids clipping page wings on portrait viewports',()=>{
  const landscape=obliqueFraming(16/9)
  const portrait=obliqueFraming(9/16)
  assert.ok(landscape.zoom>heroFraming(16/9).zoom)
  assert.ok(portrait.zoom<landscape.zoom)
  assert.ok(portrait.zoom<=1.15)
  assert.equal(obliqueFraming(16/9,1.2).zoom,landscape.zoom*1.2)
})
