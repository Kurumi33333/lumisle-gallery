import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {trimSpineTerminalGeometry,trimSpineTerminalScene} from '../src/utils/trimSpineTerminalGeometry.js'

const makeGeometry=()=>{
  const positions=[
    [0,-.20,.98],[.08,-.15,.95],[.1,-.1,.92], // dangling underside
    [0,.22,.98],[.08,.19,.96],[.1,.16,.91],   // gold filigree above: preserve
    [0,-.2,.4],[.08,-.16,.45],[.1,-.1,.41], // central spine: preserve
  ]
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Int16BufferAttribute(
    positions.flatMap(p=>p.map(x=>Math.round(x*32767))),3,true))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(Array(18).fill(.5),2))
  g.setIndex([0,1,2,3,4,5,6,7,8])
  return g
}

test('cuts only lower last-corner triangles in normalized Meshopt-style Int16',()=>{
  const original=makeGeometry()
  const indices=[...original.index.array]
  const uv=original.attributes.uv.array.slice()
  const p=original.getAttribute('position')
  assert.equal(p.normalized,true)
  const result=trimSpineTerminalGeometry(original,{minRemoved:1,maxFraction:.4})
  assert.equal(result.removed,1)
  assert.deepEqual([...original.index.array],indices,'source GLB must stay immutable')
  assert.deepEqual([...result.geometry.index.array],[0,0,0,3,4,5,6,7,8])
  assert.deepEqual([...result.geometry.attributes.uv.array],[...uv])
  assert.equal(result.geometry.attributes.position.array.constructor,Int16Array)
})

test('refuses uncontrolled spine deletion, not a generic masking workaround',()=>{
  const g=makeGeometry()
  assert.throws(()=>trimSpineTerminalGeometry(g),/safety bounds/)
  assert.throws(()=>trimSpineTerminalGeometry(g,{minRemoved:1,maxFraction:.01}),/safety bounds/)
  assert.throws(()=>trimSpineTerminalGeometry(g,{minRemoved:1,zThreshold:NaN}),/invalid spine/)
})

test('scene only edits exactly named spine, never album cover rig or front/back',()=>{
  const spine=new THREE.Mesh(makeGeometry(),new THREE.MeshStandardMaterial())
  spine.name='Grimoire_Clean_Spine'
  const front=new THREE.Mesh(makeGeometry(),spine.material)
  front.name='FrontCoverSculpt'
  const originalSpine=spine.geometry
  const originalFront=front.geometry
  const group=new THREE.Group()
  group.add(spine,front)
  // The source geometry is a toy (3 faces); default safety requires 1,000.
  assert.throws(()=>trimSpineTerminalScene(group),/safety bounds/)
  assert.equal(spine.geometry,originalSpine)
  assert.equal(front.geometry,originalFront)
})
