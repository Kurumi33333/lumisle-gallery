import test from 'node:test'
import assert from 'node:assert/strict'
import { getIntroPageFrame } from '../src/utils/introPageFrame.js'
import { getSpreadTextures } from '../src/data/albumData.js'

test('intro has exactly one visible moving leaf and no overlap at 1 or 2', () => {
  for (let i=0;i<=3000;i++) {
    const f=i/1000
    const {slot}=getIntroPageFrame(f,true)
    assert.equal(slot,f===3?0:f<1?1:f<2?2:3)
  }
  for(const f of [0,.005,.01,.999,1,1.001,1.005,1.999,2,2.005,2.999,3]){
    const {slot}=getIntroPageFrame(f)
    assert.ok(Number.isInteger(slot) && slot>=0 && slot<=3)
  }
})

test('covered under-sheet photo matches the next revealed page at each boundary', () => {
  assert.deepEqual(getIntroPageFrame(0),{slot:1,leftPage:7,rightPage:8})
  assert.deepEqual(getIntroPageFrame(.059),{slot:1,leftPage:7,rightPage:8})
  assert.deepEqual(getIntroPageFrame(.060),{slot:1,leftPage:5,rightPage:8})
  assert.deepEqual(getIntroPageFrame(.999),{slot:1,leftPage:5,rightPage:8})
  assert.deepEqual(getIntroPageFrame(1),{slot:2,leftPage:3,rightPage:6})
  assert.deepEqual(getIntroPageFrame(2),{slot:3,leftPage:1,rightPage:4})
  assert.deepEqual(getIntroPageFrame(3),{slot:0,leftPage:1,rightPage:2})
})

test('closing cover hides all flying leaves, including f=0', () => {
  for (const f of [0,.5,1,2,3]) assert.equal(getIntroPageFrame(f,false).slot,0)
})

test('terminal intro photos match current interactive spread without one-frame swap', () => {
  const target=getIntroPageFrame(3,true)
  const normal=getSpreadTextures(1,1)
  assert.equal(target.leftPage,1)
  assert.equal(target.rightPage,2)
  assert.equal(normal.currentLeftTex,'/textures/album/page_01.jpg')
  assert.equal(normal.currentRightTex,'/textures/album/page_02.jpg')
  assert.equal(target.slot,0)
})

test('cover opening never exposes a static mismatched 5/8 spread before first flip', () => {
  // Cover open and leaf progress are deliberately not time-synchronized:
  // the book exposes its static pages while the intro cascade is still at f=0.
  for(const f of [0,0.001,0.01,0.03,0.059]) {
    const frame=getIntroPageFrame(f,true)
    assert.deepEqual([frame.leftPage,frame.rightPage],[7,8])
    assert.equal(frame.slot,1)
  }
  assert.equal(getIntroPageFrame(0,false).slot,0)
})
