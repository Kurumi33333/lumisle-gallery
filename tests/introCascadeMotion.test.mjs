import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceIntroCascade, introCascadeAtRest, MAX_CASCADE_ADVANCE_PER_FRAME } from '../src/utils/introCascadeMotion.js'
import { getIntroPageFrame } from '../src/utils/introPageFrame.js'

test('severe GPU stall never skips one or more album photos in one frame', () => {
  let visual=0
  let transitions=[]
  let lastSlot=getIntroPageFrame(visual).slot
  for(let i=0;i<75;i++) {
    // A wall-clock jump forward straight to the last spread: CPU/GPU hitch.
    const next=advanceIntroCascade(visual,3)
    assert.ok(next>=visual)
    assert.ok(next-visual<=MAX_CASCADE_ADVANCE_PER_FRAME+1e-9)
    visual=next
    const slot=getIntroPageFrame(visual).slot
    if(slot!==lastSlot) {
      transitions.push(slot)
      lastSlot=slot
    }
  }
  assert.equal(visual,3)
  assert.deepEqual(transitions,[2,3,0])
  assert.equal(introCascadeAtRest(visual,3),true)
})

test('real GSAP power1.inOut peak does not slow normal 24/30fps playback', () => {
  // Three sheets over 1.9 seconds. The eased middle is ~2x the mean speed;
  // a fixed limit sized from only the average slows healthy 30fps playback.
  const ease = t => t < .5 ? 2*t*t : 1-2*(1-t)*(1-t)
  for(const fps of [24,30,60]) {
    let visual=0
    const frames=Math.round(1.9*fps)
    for(let frame=1;frame<=frames;frame++){
      const target=3*ease(frame/frames)
      visual=advanceIntroCascade(visual,target)
      assert.ok(Math.abs(target-visual)<1e-8,
        'no normal-frame lag at '+fps+'fps step '+frame)
    }
    assert.equal(visual,3)
  }
})

test('ignore invalid targets, never run time backward, do not finish prematurely', () => {
  assert.equal(advanceIntroCascade(.4,NaN),.4)
  assert.equal(advanceIntroCascade(1.8,1.0),1.0) // a paused or rewound GSAP seek
  assert.equal(introCascadeAtRest(2.995,3),false)
  assert.equal(introCascadeAtRest(3,2.8),false)
})
