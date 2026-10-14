import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  GRIMOIRE_MODEL_SCALE, REAR_CORNER_REPAIR,
  sculptBackCornerGeometry, sculptRearScene,
} from '../src/utils/sculptBackCornerGeometry.js'

const smallGeometry = () => {
  const g = new THREE.BufferGeometry()
  const points = new Float32Array([
    -0.05,-0.03, 0.46, // lower hinge metal: highest-strength edit
    -0.04,-0.025,0.44, // nearby metal: tapered edit
     0.24,-0.03, 0.46, // across board: never touched
    -0.05,-0.03,-0.46, // far end: never touched
    -0.05, 0.04, 0.46, // other face: never touched
     0.24, 0.04,-0.46,
  ])
  g.setAttribute('position',new THREE.BufferAttribute(points.slice(),3))
  return g
}

test('P3 sculpt changes only exposed rear hinge-end, never input geometry',()=>{
  const g=smallGeometry()
  const original=[...g.getAttribute('position').array]
  const {geometry:h,modified,selected,maxDisplacementMm}=sculptBackCornerGeometry(g)
  assert.notEqual(h,g)
  assert.ok(modified>=1 && modified<=2,modified)
  assert.ok(selected>=modified)
  assert.deepEqual([...g.getAttribute('position').array],original)
  assert.ok(h.getAttribute('position').getX(0) > -.05)
  assert.ok(h.getAttribute('position').getZ(0) < .46)
  for (const index of [2,3,4,5]) {
    for (let component=0;component<3;component++) {
      assert.equal(h.getAttribute('position').array[index*3+component],
        g.getAttribute('position').array[index*3+component])
    }
  }
  const limit=1000*Math.hypot(REAR_CORNER_REPAIR.endRetractM,
    REAR_CORNER_REPAIR.hingeRetractM,REAR_CORNER_REPAIR.depthLiftM)
  assert.ok(maxDisplacementMm>0 && maxDisplacementMm<=limit+.001)
})

test('physical retraction is bounded in world mm, independent of mesh density',()=>{
  const g=smallGeometry()
  const before=g.getAttribute('position')
  const {geometry:out,maxDisplacementMm}=sculptBackCornerGeometry(g)
  const after=out.getAttribute('position')
  let max=0
  for (let i=0;i<before.count;i++) {
    const d=Math.hypot(
      before.getX(i)-after.getX(i),
      before.getY(i)-after.getY(i),
      before.getZ(i)-after.getZ(i)
    )*GRIMOIRE_MODEL_SCALE*1000
    max=Math.max(max,d)
  }
  assert.ok(max<=8.0)
  assert.ok(Math.abs(max-maxDisplacementMm)<=0.02)
  assert.equal(g.index,out.index)
  assert.equal(g.getAttribute('position').count,out.getAttribute('position').count)
})

test('changing an actual rear cover scene clones geometry, not material, UV or source',()=>{
  const g=new THREE.BoxGeometry(.2,.02,.2)
  const m=new THREE.MeshStandardMaterial({color:0xffcc88})
  const wrapper=new THREE.Group()
  const mesh=new THREE.Mesh(g,m)
  wrapper.add(mesh)
  const before=[...g.attributes.position.array]
  const originalUV=g.getAttribute('uv')
  const result=sculptRearScene(wrapper)
  assert.equal(result.total,g.attributes.position.count)
  assert.deepEqual([...g.attributes.position.array],before)
  assert.equal(mesh.material,m)
  assert.ok(result.maxDisplacementMm<=8)
  if (result.modified) {
    assert.notEqual(mesh.geometry,g)
    assert.equal(mesh.geometry.attributes.uv.array.length,originalUV.array.length)
    assert.ok(result.touchedMeshes===1)
  }
})

test('invalid dimensions fail closed instead of corrupting geometry',()=>{
  const g=smallGeometry()
  assert.throws(()=>sculptBackCornerGeometry(g,{endBandM:0}),/Invalid/)
})

test('distant low relief cannot steal the local rear-corner underside',()=>{
  const g=smallGeometry()
  // A celestial ornament elsewhere on the board has the global lowest Y.
  // The old global-minY selection would therefore alter 0 real vertices.
  g.getAttribute('position').setY(5,-1.2)
  g.computeBoundingBox()
  const {geometry,modified,candidateXZ,cornerMinY}=sculptBackCornerGeometry(g)
  assert.ok(candidateXZ>0, 'the hinge/end footprint must exist')
  assert.ok(modified>0, 'local minY must be derived from that footprint')
  assert.ok(cornerMinY>-.1, 'remote -1.2 authored-unit relief is not the corner')
  assert.ok(geometry.getAttribute('position').getZ(0)<.46)
})
