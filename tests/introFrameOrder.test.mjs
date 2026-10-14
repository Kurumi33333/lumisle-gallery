import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getIntroPageFrame } from '../src/utils/introPageFrame.js'

const graybox=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
const rig=readFileSync(new URL('../src/components/SceneStage.jsx',import.meta.url),'utf8')
const leaf=readFileSync(new URL('../src/components/Book/SkinnedDynamicPage.jsx',import.meta.url),'utf8')

test('R3F sim passes execute in deterministic parent -> stack -> bone order', () => {
  // All callbacks use negative/zero priorities: they MUST NOT seize the
  // renderer from R3F. This ordering prevents old bone angles being drawn
  // over a *new* static photo/material at f=1/2/3.
  assert.match(rig, /glowLightRef\.current\.intensity = settledGlowIntensity[\s\S]{0,170}\}, -3\)/)
  assert.match(graybox, /rightTopMat\.map = rightSurfaceTex[\s\S]*?\}, -2\)\s*\n\s*return \(\s*\n\s*<group name="HeroMagicGrimoireAlbum"/)
  assert.match(leaf, /useFrame\(\(\) => \{/)
  assert.doesNotMatch(leaf,/\},\s*[1-9]\d*\)/)
})

test('all three same-frame photo and leaf handoffs have one canonical state', () => {
  const pairs=[[.999,1.001,[5,8],[3,6]],[1.999,2.001,[3,6],[1,4]],[2.999,3,[1,4],[1,2]]]
  for(const [before,after,a,b] of pairs) {
    const left=getIntroPageFrame(before)
    const right=getIntroPageFrame(after)
    assert.deepEqual([left.leftPage,left.rightPage],a)
    assert.deepEqual([right.leftPage,right.rightPage],b)
    assert.equal(left.slot,Math.floor(before)+1)
    assert.equal(right.slot,after===3?0:Math.floor(after)+1)
  }
})

test('P2 reflection studio must not alter animated photo mechanics or add live render passes', () => {
  const fs = readFileSync
  const scene = fs(new URL('../src/components/SceneStage.jsx',import.meta.url),'utf8')
  const reflections = fs(new URL('../src/components/RelicStudioReflections.jsx',import.meta.url),'utf8')
  const studio = fs(new URL('../src/hooks/useSceneStudio.js',import.meta.url),'utf8')
  const moving = fs(new URL('../src/components/Book/SkinnedDynamicPage.jsx',import.meta.url),'utf8')

  assert.match(scene, /RELIC_LOOK && <RelicStudioReflections\s*\/>/)
  assert.match(studio, /RELIC_LOOK \? 3\.2 : ATELIER_LOOK/)
  assert.match(reflections, /new THREE\.PMREMGenerator\(gl\)/)
  assert.match(reflections, /generator\.fromEquirectangular\(equirect\)/)
  assert.match(reflections, /scene\.environment = target\.texture/)
  assert.doesNotMatch(reflections, /useFrame|CubeCamera|EffectComposer|requestAnimationFrame/)
  assert.match(moving, /envMapIntensity: RELIC_LOOK \? 0\.20 : 1/g)
  assert.match(graybox, /envMapIntensity: RELIC_LOOK \? 0\.20 : 1/g)
})
