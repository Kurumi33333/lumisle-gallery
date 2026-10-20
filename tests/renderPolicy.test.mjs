import test from 'node:test'
import assert from 'node:assert/strict'
import { getRenderPolicy } from '../src/utils/renderPolicy.js'

test('intro keeps a stable sun-shadow pipeline while reducing DPR and frame budget',()=>{
  const intro=getRenderPolicy({introPlaying:true})
  assert.equal(intro.frameLoop,'demand')
  assert.equal(intro.fps,30)
  assert.deepEqual(intro.dpr,[1.25,2])
  assert.equal(intro.sunShadows,true)
  assert.equal(intro.deferProps,true)
})
test('normal interaction returns to high-quality 60fps and full shadows',()=>{
  const settled=getRenderPolicy({})
  assert.equal(settled.fps,60)
  assert.deepEqual(settled.dpr,[1.25,2])
  assert.equal(settled.sunShadows,true)
  assert.equal(settled.deferProps,false)
})
test('compact viewport stays inside a 30fps and 1x DPR budget',()=>{
  const mobile=getRenderPolicy({compact:true})
  assert.equal(mobile.fps,30)
  assert.equal(mobile.dpr,1)
})
test('classic mode reproduces original continuous high-DPR rendering',()=>{
  const classic=getRenderPolicy({classic:true,introPlaying:true,compact:true})
  assert.equal(classic.frameLoop,'always')
  assert.equal(classic.fps,0)
  assert.equal(classic.sunShadows,true)
  assert.equal(classic.deferProps,false)
})
test('explicit FPS override is bounded to supported values',()=>{
  assert.equal(getRenderPolicy({introPlaying:true,fpsOverride:45}).fps,45)
  assert.equal(getRenderPolicy({introPlaying:true,fpsOverride:500}).fps,30)
})

test('DPR never reallocates the desktop framebuffer at intro completion',()=>{
  assert.deepEqual(getRenderPolicy({introPlaying:true}).dpr,
    getRenderPolicy({introPlaying:false}).dpr)
})
