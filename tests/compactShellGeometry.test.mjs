import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const path='../src/utils/exteriorCaseGeometry.js'

test('P16 removes 4mm from the inner wall without moving the exterior relief plane',async()=>{
 const previous=globalThis.window
 try{
  globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=folio&shellPass=compact'}}
  const p=await import(path+'?p16-compact')
  assert.equal(p.COMPACT_SHELL_PASS,true)
  assert.equal(p.REGISTERED_SHELL_PASS,false)
  const g=p.makeExteriorShell()
  g.computeBoundingBox()
  const b=g.boundingBox
  assert.ok(Math.abs(b.max.x-b.min.x-.280)<.0001)
  assert.ok(Math.abs(b.max.z-b.min.z-.348)<.0001)
  assert.ok(Math.abs(b.max.y-b.min.y-.006)<.0001)
  assert.equal(p.exteriorShellMeshPositionY(),-.0031)
  const outerFace=b.min.y+p.exteriorShellMeshPositionY()
  const innerFace=b.max.y+p.exteriorShellMeshPositionY()
  assert.ok(Math.abs(outerFace+.0061)<.0001)
  assert.ok(Math.abs(innerFace+.0001)<.0001)
  assert.ok(Math.abs(p.EXTERIOR_CASE.thickness-.010)<.0001)
  g.dispose()
 }finally{
  if(previous===undefined)delete globalThis.window
  else globalThis.window=previous
 }
})

test('P16 preserves historical P8 casing exactly on the legacy route',async()=>{
 const previous=globalThis.window
 try{
  globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=folio&shellPass=legacy'}}
  const p=await import(path+'?p16-legacy')
  const g=p.makeExteriorShell()
  g.computeBoundingBox()
  const b=g.boundingBox
  assert.equal(p.COMPACT_SHELL_PASS,false)
  assert.equal(p.exteriorShellMeshPositionY(),-.0011)
  assert.ok(Math.abs(b.max.y-b.min.y-.010)<.0001)
  assert.ok(Math.abs(b.min.y-.0011+.0061)<.0001)
  g.dispose()
 }finally{
  if(previous===undefined)delete globalThis.window
  else globalThis.window=previous
 }
})

test('P16 affects neither real page rig nor original celestial sculpt GLBs',()=>{
 const s=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
 assert.match(s,/name="FrontCoverSculpt"/)
 assert.match(s,/name="BackCoverSculpt"/)
 assert.match(s,/SkinnedDynamicPage/)
 assert.match(s,/rightWingPivotXForCoverEase\(cEase\)/)
 assert.match(s,/geometry=\{exteriorCase.shell\} position=\{\[0,exteriorShellMeshPositionY\(\),0\]\}/)
})
