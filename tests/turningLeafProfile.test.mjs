import test from 'node:test'
import assert from 'node:assert/strict'
import { turningLeafTangent, turningLeafJointAngle, turningLeafRoll, estimateTurningLeafSilhouette } from '../src/utils/turningLeafProfile.js'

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
    assert.ok(Math.abs(total)>.3 && Math.abs(total)<1.7)
    assert.ok(Math.max(...angles.map(Math.abs))<.13)
    assert.ok(angles.filter(x=>Math.abs(x)>.005).length>=16)
    const opposite=turningLeafTangent(1,p,-dir)
    assert.ok(Math.abs(total+opposite)<1e-9)
    // The mobile sheet lags the root: positive X for forward, negative for reverse.
    assert.ok(dir*total<-.3, 'motion curl must oppose root rotation')
  }
})

test('hover affects only the outer corner and preserves finished turn',()=>{
  assert.equal(turningLeafTangent(0,0,1,1),0)
  assert.ok(turningLeafTangent(1,0,1,1)>.09)
  assert.ok(Math.abs(turningLeafTangent(1,.3,1,1)-
    turningLeafTangent(1,.3,1,0))<1e-9)
  assert.ok(Number.isFinite(turningLeafTangent(.5,.5,1)))
  // Still curl upward on hover; do not invert the idle free corner.
  assert.ok(turningLeafTangent(1,0,1,1)>.09)
  assert.ok(turningLeafRoll(1,0,1,1)<-.05)
  assert.ok(turningLeafTangent(1,.5,1)<0)
  assert.ok(turningLeafTangent(1,.5,1,0,1)>0)
  assert.ok(turningLeafRoll(1,.5,1)>0)
  assert.ok(turningLeafRoll(1,.5,1,0,1)<0)
})

test('the free tip bends toward the landing wing at midturn without late clipping',()=>{
  for(const dir of [-1,1]){
    const beginning=estimateTurningLeafSilhouette(0,dir)
    const middle=estimateTurningLeafSilhouette(.5,dir)
    const late=estimateTurningLeafSilhouette(.75,dir)
    const end=estimateTurningLeafSilhouette(1,dir)
    assert.ok(middle.peak<.145 && middle.peak>.09)
    assert.ok(dir*middle.x>.105, 'free tip must trail the turning root at midpoint')
    assert.ok(late.low>=-.002)
    assert.ok(dir*late.x<-.09, 'leaf must progress toward destination after midpoint')
    assert.ok(Math.abs(beginning.y)<.04 && Math.abs(end.y)<.04)
  }
})

test('free cut eases out from a higher, smooth swept-paper crest', () => {
  for(const dir of [-1,1]) {
    for(const p of [.25,.5,.75]) {
      const classicTip=turningLeafTangent(1,p,dir,0,-1,'classic')
      const sweptTip=turningLeafTangent(1,p,dir,0,-1,'swept')
      assert.ok(Math.abs(classicTip-sweptTip)<1e-9,
        'new profile must preserve the terminal tangent and animation gate')
      const arc=Math.abs(turningLeafTangent(.85,p,dir,0,-1,'swept'))
      const cut=Math.abs(sweptTip)
      const envelope=Math.sin(Math.PI*p)**2
      assert.ok(arc-cut>.26*envelope, 'free edge recovers from mid-page crest')
      const angles=Array.from({length:31},(_,i)=>
        turningLeafJointAngle(i+1,32,p,dir,0,-1,'swept'))
      assert.ok(Math.max(...angles.map(Math.abs))<.14)
      assert.ok(angles.slice(-4).some(a=>dir*a>.005),
        'outermost bones should counterbend smoothly, not fold as a card')
      const reverse=turningLeafTangent(.85,p,-dir)
      assert.ok(Math.abs(reverse+turningLeafTangent(.85,p,dir))<1e-9)
    }
    for(const p of [0,1]) for(const u of [0,.25,.5,.85,1])
      assert.ok(Math.abs(turningLeafTangent(u,p,dir))<1e-12)
  }
})

test('edge torsion is distributed across the bone chain and vanishes at endpoints',()=>{
  for(const dir of [-1,1]){
    assert.equal(turningLeafRoll(0,.5,dir),0)
    assert.equal(turningLeafRoll(1,0,dir),0)
    assert.equal(turningLeafRoll(1,1,dir),0)
    assert.ok(Math.abs(turningLeafRoll(1,.5,dir))>.15)
    for(const p of [.25,.5,.75]){
      const angles=Array.from({length:31},(_,i)=>
        turningLeafRoll((i+1)/31,p,dir)-turningLeafRoll(i/31,p,dir))
      assert.ok(Math.max(...angles.map(Math.abs))<.02)
      assert.ok(Math.abs(angles.reduce((a,b)=>a+b,0)-turningLeafRoll(1,p,dir))<1e-9)
      assert.ok(Math.abs(turningLeafRoll(1,p,1)+turningLeafRoll(1,p,-1))<1e-9)
    }
  }
})
