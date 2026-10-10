import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {sculptBackCornerGeometry,sculptRearScene} from '../src/utils/sculptBackCornerGeometry.js'

test('vertex-level sculpt modifies only rear lower corner and leaves original geometry untouched',()=>{
 const g=new THREE.BufferGeometry()
 const source=new Float32Array([
  -0.05,-0.03, 0.46, // hinge near lower right end: sculpted
  -0.04,-0.025,0.44, // close corner: sculpted
   0.24,-0.03, 0.46, // far side: untouched
  -0.05,-0.03,-0.46, // other book end: untouched
  -0.05, 0.04, 0.46, // top surface: untouched
   0.24, 0.04,-0.46,
 ])
 g.setAttribute('position',new THREE.BufferAttribute(source.slice(),3))
 const {geometry:h,modified}=sculptBackCornerGeometry(g)
 assert.notEqual(h,g)
 assert.ok(modified>=1&&modified<=3,modified)
 assert.ok(Math.abs(g.getAttribute('position').getX(0)+.05)<1e-6)
 assert.ok(h.getAttribute('position').getZ(0)<.46)
 for(const index of [2,3,4,5]){
  for(let component=0;component<3;component++)
    assert.equal(h.getAttribute('position').array[index*3+component],g.getAttribute('position').array[index*3+component])
 }
})

test('no modifications to unrelated front, spine or page meshes',()=>{
 const g=new THREE.BoxGeometry(.2,.02,.2)
 const wrapper=new THREE.Group()
 const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial())
 wrapper.add(mesh)
 const before=[...g.attributes.position.array]
 const result=sculptRearScene(wrapper)
 assert.equal(result.total,g.attributes.position.count)
 assert.deepEqual([...g.attributes.position.array],before)
 if(result.modified) assert.notEqual(mesh.geometry,g)
})
