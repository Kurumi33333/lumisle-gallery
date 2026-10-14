import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as THREE from 'three'
import {
  EXTERIOR_CASE,makeExteriorCaseGeometry,makeSolidCornerGuard,
  makeExteriorShell,guardRivetPosition,RIVET_SEATS,
} from '../src/utils/exteriorCaseGeometry.js'
import {
  carveAuthoredCoverGeometry,carveAuthoredCoverScene,
} from '../src/utils/carveAuthoredCover.js'

const bounds=(g)=>{g.computeBoundingBox();const v=new THREE.Vector3();g.boundingBox.getSize(v);return v}
const near=(x,y,eps=.001)=>assert.ok(Math.abs(x-y)<eps,`${x} != ${y}`)

test('P8 exterior is visibly larger than the old P7 concealed inner board',()=>{
  const assembly=makeExteriorCaseGeometry()
  const v=bounds(assembly.shell)
  near(v.x,.280,.0001)
  near(v.y,.010,.0001)
  near(v.z,.348,.0001)
  assert.ok(assembly.shell.groups.some(g=>g.materialIndex===1))
  assert.equal(assembly.guards.length,4)
  assert.equal(assembly.engravings.length,8)
  assert.equal(assembly.endgrain.length,2)
  assert.ok(assembly.engravings.every(g=>g.attributes.position.count>150))
  assert.ok(assembly.endgrain.every(g=>bounds(g).x>0.24))
  assert.ok(bounds(assembly.outer).x>.25 && bounds(assembly.outer).z>.32)
  assert.ok(bounds(assembly.inner).x<bounds(assembly.outer).x)
  assert.ok(assembly.guards.every(g=>g.attributes.position.count>10))
  for(const g of [assembly.shell,assembly.outer,assembly.inner,
    ...assembly.guards,...assembly.engravings,...assembly.endgrain,
    assembly.rivet])g.dispose()
})

test('bronze guards occupy all four physical corners, rivets stay on their own guards',()=>{
  const {width,length}=EXTERIOR_CASE
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const g=makeSolidCornerGuard(sx,sz)
    g.computeBoundingBox()
    const b=g.boundingBox
    const xx=sx===1?b.max.x:b.min.x
    const zz=sz===1?b.max.z:b.min.z
    assert.ok(Math.abs(Math.abs(xx)-width/2)<.003)
    assert.ok(Math.abs(Math.abs(zz)-length/2)<.003)
    for(const [u,v] of RIVET_SEATS){
      const [x,y,z]=guardRivetPosition(sx,sz,u,v)
      assert.ok(Math.abs(x)<width/2 && Math.abs(z)<length/2)
      assert.ok(y<EXTERIOR_CASE.surfaceY)
    }
    g.dispose()
  }
  assert.throws(()=>makeSolidCornerGuard(0,1),/signs/)
})

function sampleCoverGeometry(){
  const p=[]
  const nx=13,nz=13
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=i/(nx-1)*2-1,z=j/(nz-1)*2-1
    p.push(x,.02*Math.sin(i*j),z)
  }
  const idx=[]
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
    const a=j*nx+i,b=a+1,c=a+nx,d=c+1
    idx.push(a,b,c,b,d,c)
  }
  const g=new THREE.BufferGeometry()
  // EXPLICIT normalized 16-bit Meshopt-like positions. This is exactly the
  // representation which made previous P3 direct-array geometry edits fail.
  const normalized=p.map(v=>Math.max(-32767,Math.min(32767,Math.round(v*32767))))
  g.setAttribute('position',new THREE.Int16BufferAttribute(normalized,3,true))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(Array(nx*nz*2).fill(.25),2))
  g.setIndex(idx)
  return g
}

test('P8 truly deletes perimeter triangles without editing original GLB or material coordinates',()=>{
  const source=sampleCoverGeometry(),originalIdx=[...source.index.array]
  const position=source.getAttribute('position')
  const uv=source.getAttribute('uv')
  const r=carveAuthoredCoverGeometry(source,{minAffectedFaces:1,maxAffectedFraction:.99})
  assert.ok(r.removed>0&&r.preservedFaces>0)
  assert.deepEqual([...source.index.array],originalIdx)
  assert.equal(source.getAttribute('position'),position)
  assert.equal(source.getAttribute('uv'),uv)
  assert.equal(r.geometry.getAttribute('position').normalized,true)
  assert.equal(r.geometry.index.count,source.index.count)
  let degenerate=0
  for(let i=0;i<r.geometry.index.count;i+=3){
    const a=r.geometry.index.getX(i),b=r.geometry.index.getX(i+1),c=r.geometry.index.getX(i+2)
    if(a===b&&b===c)degenerate++
  }
  assert.equal(degenerate,r.removed)
  r.geometry.dispose();source.dispose()
})

test('GLB trim must fail safe if bounds or artwork selection are incompatible',()=>{
  const g=sampleCoverGeometry()
  assert.throws(()=>carveAuthoredCoverGeometry(g,{sideFraction:0}),/invalid/)
  assert.throws(()=>carveAuthoredCoverGeometry(g,{minAffectedFaces:1000000}),/safety/)
  g.dispose()
})

test('rebuild uses authored front/back only and retains original spine and page bones',()=>{
  const f=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  assert.match(f,/carveAuthoredCoverScene\(scene,'front',\{clearSideBands:FILIGREE_PASS\}\)/)
  assert.match(f,/carveAuthoredCoverScene\(scene,'back',\{clearSideBands:FILIGREE_PASS\}\)/)
  assert.match(f,/name="P8FrontVisibleRebuiltExterior"/)
  assert.match(f,/name="P8BackVisibleRebuiltExterior"/)
  assert.match(f,/name="P8FrontLeatherShell"/)
  assert.match(f,/name="P8BackLeatherShell"/)
  assert.match(f,/name="ClosedSpine"/)
  assert.match(f,/SkinnedDynamicPage/)
  assert.match(f,/rightWingPivotXForCoverEase\(cEase\)/)
  assert.match(f,/name="FrontCoverSculpt"/)
  assert.match(f,/name="BackCoverSculpt"/)
})
