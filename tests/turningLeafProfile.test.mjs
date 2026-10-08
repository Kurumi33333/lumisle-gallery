import test from 'node:test'
import assert from 'node:assert/strict'
import { turningLeafTangent, turningLeafJointAngle } from '../src/utils/turningLeafProfile.js'

test('paper flex stays continuous and disappears at both resting handoffs', () => {
  for(const dir of [-1,1]) for(const p of [0,1]){
    for(let i=0;i<=100;i++)
      assert.ok(Math.abs(turningLeafTangent(i/100,p,dir))<1e-10)
  }
})

test('paper bends smoothly over 31 joints rather than a rigid slab', () => {
  for (const dir of [-1,1]) for (const p of [.25,.5,.75]) {
    const angles=Array.from({length:31},(_,i)=>turningLeafJointAngle(i+1,32,p,dir))
    const total=angles.reduce((a,b)=>a+b,0)
    assert.ok(Math.abs(total-turningLeafTangent(1,p,dir))<1e-9)
    assert.ok(Math.abs(total)>.35 && Math.abs(total)<.8)
    assert.ok(Math.max(...angles.map(Math.abs))<.07)
    assert.ok(angles.filter(x=>Math.abs(x)>.005).length>=16)
    const opposite=turningLeafTangent(1,p,-dir)
    assert.ok(Math.abs(total+opposite)<1e-9)
  }
})

test('hover affects only the outer corner and preserves finished turn',()=>{
  assert.equal(turningLeafTangent(0,0,1,1),0)
  assert.ok(turningLeafTangent(1,0,1,1)>.09)
  assert.ok(Math.abs(turningLeafTangent(1,.3,1,1)-
    turningLeafTangent(1,.3,1,0))<1e-9)
  assert.ok(Number.isFinite(turningLeafTangent(.5,.5,1)))
})
