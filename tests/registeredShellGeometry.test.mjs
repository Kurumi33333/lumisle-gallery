import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const path='../src/utils/exteriorCaseGeometry.js'

test('P15 metalwork registers within 0.5mm of the real exterior leather face',async()=>{
  const previous=globalThis.window
  try{
    globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=folio&shellPass=registered'}}
    const p=await import(path+'?test-p15-registered')
    assert.equal(p.REGISTERED_SHELL_PASS,true)
    assert.equal(p.EXTERIOR_CASE.thickness,.010,'P8 baseline remains unchanged')
    const g=p.makeExteriorShell()
    g.computeBoundingBox()
    const size={x:g.boundingBox.max.x-g.boundingBox.min.x, y:g.boundingBox.max.y-g.boundingBox.min.y, z:g.boundingBox.max.z-g.boundingBox.min.z}
    assert.ok(Math.abs(size.x-.280)<.0001)
    assert.ok(Math.abs(size.z-.348)<.0001)
    assert.ok(Math.abs(size.y-.006)<.0001)
    assert.ok(Math.abs(p.exteriorShellMeshPositionY()+.0085)<.00001)
    const worldOuter=g.boundingBox.min.y+p.exteriorShellMeshPositionY()
    assert.ok(Math.abs(worldOuter-p.REGISTERED_SHELL.exteriorFaceY)<.0001)
    assert.ok(Math.abs(worldOuter-p.EXTERIOR_CASE.surfaceY)<=.00055)
    g.dispose()
  }finally{
    if(previous===undefined)delete globalThis.window
    else globalThis.window=previous
  }
})

test('P15 baseline and non-exterior routes remain opt-in and full P8 geometry',async()=>{
  const previous=globalThis.window
  try{
    globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=folio&shellPass=legacy'}}
    const p=await import(path+'?test-p15-legacy')
    assert.equal(p.REGISTERED_SHELL_PASS,false)
    assert.equal(p.exteriorShellMeshPositionY(),-.0011)
    const g=p.makeExteriorShell()
    g.computeBoundingBox()
    assert.ok(Math.abs(g.boundingBox.max.y-g.boundingBox.min.y-.010)<.0001)
    g.dispose()
    globalThis.window={location:{search:'?casePass=physical&shellPass=registered'}}
    const q=await import(path+'?test-p15-not-exterior')
    assert.equal(q.REGISTERED_SHELL_PASS,false)
  }finally{
    if(previous===undefined)delete globalThis.window
    else globalThis.window=previous
  }
})

test('P15 changed only physical casing, not animated photo bones, central sculpt or hinge registration',()=>{
  const f=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  assert.match(f,/geometry={exteriorCase.shell} position=\{\[0,exteriorShellMeshPositionY\(\),0\]\}/)
  assert.equal((f.match(/geometry=\{exteriorCase.shell\} position=\{\[0,exteriorShellMeshPositionY\(\),0\]\}/g)||[]).length,2)
  assert.match(f,/name="FrontCoverSculpt"/)
  assert.match(f,/name="BackCoverSculpt"/)
  assert.match(f,/SkinnedDynamicPage/)
  assert.match(f,/rightWingPivotXForCoverEase\(cEase\)/)
  assert.match(f,/name="P12PhysicalGildedPageCut"/)
})
