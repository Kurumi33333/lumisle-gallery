import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getIntroPageFrame } from '../src/utils/introPageFrame.js'
import { introCoverVisibility, INTRO_LEFT_REVEAL, INTRO_LEAF_RELEASE } from '../src/utils/introCoverVisibility.js'

test('upright front cover cannot expose world-spine free paper', () => {
  for(const c of [0,.1,.149,.15,.3,.5,.7,.84,.90,.95,.98]) {
    const g=introCoverVisibility(c)
    assert.equal(g.movingLeaf,false,'leaf incorrectly released at '+c)
    assert.equal(getIntroPageFrame(0,g.movingLeaf).slot,0)
  }
  const upright=introCoverVisibility(.5)
  assert.equal(upright.rightStack,true)
  assert.equal(upright.leftStack,true)
  assert.equal(upright.frontCoverShadow,false)
})

test('show photo stacks on their physical parent covers, but not the world-spine leaf', () => {
  assert.equal(introCoverVisibility(INTRO_LEFT_REVEAL-.001).leftStack,false)
  assert.equal(introCoverVisibility(INTRO_LEFT_REVEAL).leftStack,true)
  assert.equal(introCoverVisibility(.50).leftStack,true)
  assert.equal(introCoverVisibility(.85).leftStack,true)
  assert.equal(introCoverVisibility(.91).movingLeaf,false)
  assert.equal(introCoverVisibility(INTRO_LEAF_RELEASE).movingLeaf,true)
  assert.equal(introCoverVisibility(.99).frontCoverShadow,true)
  assert.equal(introCoverVisibility(1).movingLeaf,true)
  assert.equal(getIntroPageFrame(0,introCoverVisibility(1).movingLeaf).slot,1)
})

test('right-hand page never returns to original all-black intro spread', () => {
  for(const c of [.15,.25,.5,.7,.85,.95,1]) {
    assert.equal(introCoverVisibility(c).rightStack,true)
  }
  for(const c of [NaN,-1,Infinity]) {
    assert.equal(introCoverVisibility(c).movingLeaf,false)
  }
})

test('rig consumes shared physical stages for all paper and shadow visibility', () => {
  const book=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  assert.match(book, /getIntroPageFrame\(f, introLeafReleased\)/)
  assert.match(book, /leftPaperRef\.current\.visible = !isIntro \|\| introLeftPageExposed/)
  assert.match(book, /rightPaperRef\.current\.visible = !isIntro \|\| introRightPageExposed/)
  assert.match(book, /leftBlockMeshRef\.current\.visible = introLeftPageExposed/)
  assert.match(book, /rightBlockMeshRef\.current\.visible = introRightPageExposed/)
  assert.match(book, /mesh\.castShadow = keepFrontCoverShadow/)
  assert.doesNotMatch(book, /const introCoverOpen = cEase >= 0\.50/)
})
