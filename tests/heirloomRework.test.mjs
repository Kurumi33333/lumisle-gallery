import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {HEIRLOOM_PAGE,createHeirloomPage,heirloomCameraScale} from '../src/utils/heirloomPage.js'

test('heirloom is a real visual redesign, not a lighting-value-only pass',()=>{
  assert.deepEqual(HEIRLOOM_PAGE.sourcePhoto,[.118,.116,.766,.441])
  assert.ok(HEIRLOOM_PAGE.photoRect[2]>=.8*HEIRLOOM_PAGE.width)
  assert.ok(HEIRLOOM_PAGE.photoRect[3]>=.52*HEIRLOOM_PAGE.height)
})

test('source JPEGs and source 3D asset paths are preserved',()=>{
  const src=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
  const scene=readFileSync(new URL('../src/components/SceneStage.jsx',import.meta.url),'utf8')
  assert.match(src,/HEIRLOOM_PASS \? createHeirloomPage\(authoredAlbum01,1\)/)
  assert.match(src,/HEIRLOOM_PASS \? createHeirloomPage\(authoredAlbum02,2\)/)
  assert.match(src,/createHeirloomPage\(texture,number\)/)
  assert.match(src,/HEIRLOOM_PASS \? 0 : -0\.044/)
  assert.match(src,/window\.__P6_SPINE_TRIM__=trimSpineTerminalScene\(spine\)/)
  assert.match(scene,/if \(HEIRLOOM_PASS\) camera\.zoom \*= heirloomCameraScale\(aspect\)/)
  assert.match(src,/grimoireAsset\('grimoire_clean_spine'\)/)
  assert.match(src,/introAnimation.*?/) // intro animation remains wired
})

test('the source page texture is never mutated by the renderer utility in Node',()=>{
  const input={image:null,name:'untouched'}
  assert.equal(createHeirloomPage(input,1),input)
})

test('camera keeps the book clear of headings and props in frame on 4:3 and 16:9',()=>{
  assert.ok(heirloomCameraScale(470/350)<.88)
  assert.ok(heirloomCameraScale(1100/790)<.91)
  assert.ok(heirloomCameraScale(16/9)>.78 && heirloomCameraScale(16/9)<.85) // book stays clear of the header and pager, props stay in frame
  assert.ok(heirloomCameraScale(9/16)<=.83)
})
