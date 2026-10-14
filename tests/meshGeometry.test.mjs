import test from 'node:test'
import assert from 'node:assert/strict'
import { makeBoundPhotoCrown, makeLayeredPageBlock } from '../src/components/Book/pageGeometry.js'
import { PAGE_LENGTH, PAGE_WIDTH, restingPageLift, restingPageSlope } from '../src/utils/boundPageMath.js'

const checkGeometry=(geometry)=>{
  const position=geometry.getAttribute('position')
  const normals=geometry.getAttribute('normal')
  const uvs=geometry.getAttribute('uv')
  assert.ok(position.count>100)
  assert.equal(position.count,normals.count)
  assert.equal(position.count,uvs.count)
  assert.ok([...position.array].every(Number.isFinite))
  assert.ok([...normals.array].every(Number.isFinite))
  assert.ok([...uvs.array].every(Number.isFinite))
  for(const g of geometry.groups){
    assert.ok(g.start>=0)
    assert.ok(g.count>0)
    assert.ok(g.start+g.count<=position.count)
  }
}

test('shared resting photo geometry is two-material and actually bowed',()=>{
  for(const side of ['left','right']){
    const g=makeBoundPhotoCrown(side)
    try{
      checkGeometry(g)
      assert.deepEqual(g.groups.map(q=>q.materialIndex),[0,1])
      const a=g.getAttribute('position')
      let gutterY=0,outerY=0,minY=Infinity
      for(let i=0;i<g.groups[0].count;i++){
        const x=a.getX(i),y=a.getY(i)
        minY=Math.min(minY,y)
        const inner=side==='right' ? -PAGE_WIDTH/2 : PAGE_WIDTH/2
        const outer=-inner
        if(Math.abs(x-inner)<1e-6)gutterY=Math.max(gutterY,y)
        if(Math.abs(x-outer)<1e-6)outerY=Math.max(outerY,y)
      }
      assert.ok(Math.abs(gutterY-restingPageLift(0))<1e-6)
      assert.ok(Math.abs(outerY-restingPageLift(1))<1e-6)
      assert.ok(minY>=0)
    }finally{g.dispose()}
  }
})

test('layered block keeps all six physical faces and outward normals',()=>{
  const g=makeLayeredPageBlock()
  try{
    checkGeometry(g)
    assert.deepEqual(g.groups.map(q=>q.materialIndex),[0,1,2,3,4,5])
    const normals=g.getAttribute('normal')
    const pos=g.getAttribute('position')
    const axis=[0,0,1,1,2,2]
    const sign=[1,-1,1,-1,1,-1]
    for(let face=0;face<6;face++){
      const group=g.groups[face]
      const center=Math.floor(group.count/2)+group.start
      const component=axis[face]
      const val=component===0?normals.getX(center):component===1?normals.getY(center):normals.getZ(center)
      assert.ok(val*sign[face]>.7, `face ${face} normal points inward: ${val}`)
    }
    const upper=g.groups[2]
    for(let i=upper.start;i<upper.start+upper.count;i++)
      assert.ok(Math.abs(pos.getY(i)-.5)<1e-6)
  }finally{g.dispose()}
})

test('32 joint tangents reconstruct the same resting page lift to within .2mm',()=>{
  const segments=31
  let accumulated=0
  for(let i=1;i<=segments;i++){
    const u0=(i-1)/segments,u1=i/segments
    const slope=Math.tan(restingPageSlope((u0+u1)/2))
    accumulated+=slope*PAGE_WIDTH/segments
    const target=restingPageLift(u1)-restingPageLift(0)
    // Local tangent integration is an approximation of a smooth profile.
    assert.ok(Math.abs(accumulated-target)<0.0002)
  }
  assert.ok(PAGE_LENGTH>PAGE_WIDTH)
})
