import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PAGE_WIDTH, PAGE_LENGTH, PAGE_PHOTO_GAP, COVER_THICKNESS,
  INNER_BLOCK_MARGIN, MIN_BLOCK_THICKNESS, TOTAL_BLOCK_THICKNESS,
  restingPageLift, restingPageSlope, pageGutterAnchor, blockThicknessPair,
} from '../src/utils/boundPageMath.js'

test('same gutter anchor as the rotated static page on both wings', () => {
  const tilt=0.11
  for(const thickness of [0.003,0.012,0.021]){
    for(const side of ['left','right']){
      const sign=side==='right'?1:-1
      const a=pageGutterAnchor(side,thickness,tilt)
      const theta=sign*tilt
      const top=COVER_THICKNESS/2+thickness+PAGE_PHOTO_GAP+restingPageLift(0)
      const staticGutterX=sign*.010+Math.cos(theta)*sign*INNER_BLOCK_MARGIN-
        Math.sin(theta)*top
      const staticGutterY=COVER_THICKNESS/2+Math.sin(theta)*sign*INNER_BLOCK_MARGIN+
        Math.cos(theta)*top
      assert.ok(Math.abs(a.x-staticGutterX)<1e-12)
      assert.ok(Math.abs(a.y-staticGutterY)<1e-12)
      assert.ok(a.x*sign>0)
    }
  }
})

test('resting photo is non-flat but smooth and stays within physical paper limits', () => {
  assert.ok(PAGE_WIDTH>0 && PAGE_LENGTH>0)
  const samples=Array.from({length:1001},(_,i)=>restingPageLift(i/1000))
  assert.ok(Math.min(...samples)>=0)
  assert.ok(Math.max(...samples)<.002)
  assert.ok(Math.abs(restingPageSlope(0))<0.001)
  assert.ok(Math.abs(restingPageSlope(1))<0.001)
  for(let u=0;u<=1;u+=.02)assert.ok(Number.isFinite(restingPageSlope(u)))
})

test('bound page mass is conserved and transfers in correct direction', () => {
  const pair=(page,p,dir)=>blockThicknessPair(page,48,p,dir)
  for(const page of [1,9,23,37,47]){
    for(const dir of [-1,1]){
      for(const p of [0,.25,.5,.75,1]){
        const {left,right}=pair(page,p,dir)
        assert.ok(left>=MIN_BLOCK_THICKNESS-1e-12)
        assert.ok(right>=MIN_BLOCK_THICKNESS-1e-12)
        assert.ok(Math.abs(left+right-TOTAL_BLOCK_THICKNESS)<1e-12)
      }
      if(dir>0 && page<47)assert.ok(pair(page,1,dir).left>=pair(page,0,dir).left)
      if(dir<0 && page>1)assert.ok(pair(page,1,dir).left<=pair(page,0,dir).left)
    }
  }
})
