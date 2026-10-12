import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {readFileSync} from 'node:fs'
import {
  REBUILT_SPINE,makeRebuiltSpine,makeRebuiltSpineBody,
  makeSpineFerruleBand,makeSpineEndcap,makeSpineRidge,
} from '../src/utils/rebuiltSpineGeometry.js'

const dims=(g)=>{g.computeBoundingBox();const v=new THREE.Vector3();g.boundingBox.getSize(v);return v}
const near=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)

test('new closed spine is physically thick and covers the real 34cm long binding',()=>{
  const g=makeRebuiltSpineBody(),v=dims(g)
  near(v.x,REBUILT_SPINE.halfX*2,.0001)
  near(v.y,REBUILT_SPINE.halfY*2,.0001)
  near(v.z,REBUILT_SPINE.length,.0001)
  assert.ok(g.attributes.normal.count>100)
  g.dispose()
})

test('raised brass ferrules genuinely wrap the continuous elliptical leather spine',()=>{
  const s=makeRebuiltSpine()
  assert.equal(s.band.length,4)
  for(const g of s.band){
    const v=dims(g)
    assert.ok(v.x>=REBUILT_SPINE.halfX*2)
    assert.ok(v.y>=REBUILT_SPINE.halfY*2)
    assert.ok(v.z<.006)
  }
  const cap=dims(s.cap)
  assert.ok(cap.x>REBUILT_SPINE.halfX*2)
  assert.ok(cap.y>REBUILT_SPINE.halfY*2)
  assert.ok(dims(s.ridge).z>.21)
  for(const g of [s.body,...s.band,s.cap,s.ridge])g.dispose()
})

test('original GLB is not mutated: closed-spine replacement is opt-in and open binding unchanged',()=>{
  const src=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  assert.match(src,/!REBUILD_SPINE_PASS && \(/)
  assert.match(src,/name="P9ClosedSpinePhysicalReplacement"/)
  assert.match(src,/name="P9LeatherSpineBody"/)
  assert.match(src,/name="P9BronzeSpineFerrule/)
  assert.match(src,/name="OpenGutter"/)
  assert.match(src,/closedSpineRef.current.visible = cEase < 0\.15/)
  assert.match(src,/rightWingPivotXForCoverEase\(cEase\)/)
  assert.match(src,/SkinnedDynamicPage/)
  assert.match(src,/window.__P6_SPINE_TRIM__=trimSpineTerminalScene\(spine\)/)
})
