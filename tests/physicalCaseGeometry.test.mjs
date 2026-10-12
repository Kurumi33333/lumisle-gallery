import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import {
  CASE_PROFILE, roundedCoverShape, makePhysicalCaseBoard,
  makePhysicalLiner, makeCaseWelt, makeCaseAssembly,
} from '../src/utils/physicalCaseGeometry.js'

function dimensions(g) {
  g.computeBoundingBox()
  const a=new THREE.Vector3()
  g.boundingBox.getSize(a)
  return a
}
const near=(a,b,tol=0.00015)=>assert.ok(Math.abs(a-b)<tol, `${a} versus ${b}`)

test('real leather cover has board-size closed envelope and a true beveled side-wall',()=>{
  const g=makePhysicalCaseBoard()
  const v=dimensions(g)
  near(v.x,CASE_PROFILE.width)
  near(v.z,CASE_PROFILE.length)
  near(v.y,CASE_PROFILE.thickness)
  assert.equal(g.type,'ExtrudeGeometry')
  assert.ok(g.groups.some(group=>group.materialIndex===1),'perimeter sidewalls must exist')
  assert.ok(g.groups.some(group=>group.materialIndex===0),'leather faces must exist')
  assert.ok(g.attributes.normal.count>100,'bevel must have actual rounded normals')
  g.dispose()
})

test('the new cover stays under the paper and leather liner stays within the board',()=>{
  const outer=makePhysicalCaseBoard()
  const inner=makePhysicalLiner()
  const x=dimensions(inner),y=dimensions(outer)
  assert.ok(x.x<y.x&&x.z<y.z&&x.y<y.y)
  near(x.x,CASE_PROFILE.linerWidth)
  near(x.z,CASE_PROFILE.linerLength)
  near(x.y,CASE_PROFILE.linerThickness)
  outer.dispose();inner.dispose()
})

test('3D stitched welt is recessed, follows both rounded corners and remains inside the board envelope',()=>{
  const geo=makeCaseWelt()
  const bounds=dimensions(geo)
  assert.ok(bounds.x<CASE_PROFILE.width && bounds.z<CASE_PROFILE.length)
  assert.ok(bounds.x>CASE_PROFILE.width-0.025)
  assert.ok(bounds.z>CASE_PROFILE.length-0.025)
  assert.ok(geo.attributes.position.count>=500)
  assert.ok(geo.boundingBox.min.y>0 && geo.boundingBox.max.y<0.005)
  geo.dispose()
})

test('no source GLB, opening pivots, skinned page parameters or animation math are changed',()=>{
  const src=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  const profile=readFileSync(new URL('../src/utils/boundPageMath.js',import.meta.url),'utf8')
  assert.match(src,/\(CASE_PASS \|\| EXTERIOR_PASS\) \? makeCaseAssembly\(\) : null/)
  assert.match(src,/FrontCaseBoardSolid/)
  assert.match(src,/BackCaseBoardSolid/)
  assert.match(src,/position=\{\[-CASE_PROFILE\.width\/2,0,0\]\}/)
  assert.match(src,/position=\{\[CASE_PROFILE\.width\/2,0,0\]\}/)
  assert.match(src,/rightWingPivotXForCoverEase\(cEase\)/)
  assert.match(src,/name="ClosedSpine"/)
  assert.match(src,/name="FrontCoverSculpt"/)
  assert.match(src,/name="BackCoverSculpt"/)
  assert.match(src,/grimoireAsset\('grimoire_clean_front'\)/)
  assert.match(src,/grimoireAsset\('grimoire_clean_back'\)/)
  assert.match(src,/grimoireAsset\('grimoire_clean_spine'\)/)
  assert.match(src,/SkinnedDynamicPage/)
  assert.match(profile,/PAGE_WIDTH = 0\.208/)
  assert.match(profile,/PAGE_LENGTH = 0\.286/)
})

test('case geometry is generated once and can be cleaned up without shared GLB assets',()=>{
  const a=makeCaseAssembly()
  assert.deepEqual(Object.keys(a).sort(),['board','liner','welt'])
  assert.notEqual(a.board,a.liner)
  for(const geometry of Object.values(a)){
    assert.ok(geometry.isBufferGeometry)
    geometry.dispose()
  }
  assert.throws(()=>roundedCoverShape(.01,.01,.008),/cannot form/)
  assert.throws(()=>makePhysicalCaseBoard({thickness:.001,bevel:.00055}),/must fit/)
})
