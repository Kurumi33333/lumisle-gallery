import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PAGE_LENGTH} from '../src/utils/boundPageMath.js'

test('P13 restores real folio cover overhang to roughly 9.5mm per end',async()=>{
 const previous=globalThis.window
 try{
  globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=folio'}}
  const {CLOSED_GILT_EDGE,FOLIO_EDGE_PASS,CLOSED_GILT_EDGE_PASS}
    =await import('../src/utils/closedGiltPageBlock.js?foil=folio')
  assert.equal(FOLIO_EDGE_PASS,true)
  assert.equal(CLOSED_GILT_EDGE_PASS,true)
  assert.equal(CLOSED_GILT_EDGE.scaleZ,1.15)
  assert.ok(Math.abs(CLOSED_GILT_EDGE.length-0.3289)<.0002)
  assert.ok(Math.abs((.348-CLOSED_GILT_EDGE.length)/2-.00955)<.0003)
  assert.equal(CLOSED_GILT_EDGE.centreX,.098)
 }finally{
  if(previous===undefined)delete globalThis.window
  else globalThis.window=previous
 }
})

test('P12 286mm version stays available as untouched A/B control',async()=>{
 const previous=globalThis.window
 try{
  globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=gilt'}}
  const {CLOSED_GILT_EDGE,FOLIO_EDGE_PASS,CLOSED_GILT_EDGE_PASS}
    =await import('../src/utils/closedGiltPageBlock.js?foil=old')
  assert.equal(FOLIO_EDGE_PASS,false)
  assert.equal(CLOSED_GILT_EDGE_PASS,true)
  assert.equal(CLOSED_GILT_EDGE.scaleZ,1)
  assert.equal(CLOSED_GILT_EDGE.length,PAGE_LENGTH)
 }finally{
  if(previous===undefined)delete globalThis.window
  else globalThis.window=previous
 }
})

test('the P13 physical CLOSED cut uses shared geometries and does not rescale pages when OPEN',()=>{
 const src=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
 assert.match(src,/scale=\{\[CLOSED_GILT_EDGE\.scaleX,CLOSED_GILT_EDGE\.scaleY,CLOSED_GILT_EDGE\.scaleZ\]\}/)
 assert.match(src,/name="P12PhysicalGildedPageCut"/)
 assert.match(src,/cEase < CLOSED_GILT_EDGE\.startHiddenAboveEase/)
 assert.match(src,/SkinnedDynamicPage/)
 assert.match(src,/rightWingPivotXForCoverEase\(cEase\)/)
 assert.match(src,/name="OpenGutter"/)
})
