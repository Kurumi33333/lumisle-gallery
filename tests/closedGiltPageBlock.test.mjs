import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PAGE_WIDTH,PAGE_LENGTH,TOTAL_BLOCK_THICKNESS} from '../src/utils/boundPageMath.js'
import {CLOSED_GILT_EDGE} from '../src/utils/closedGiltPageBlock.js'

test('P12 real paper-cut physically fits between closed cover boards',()=>{
  assert.ok(CLOSED_GILT_EDGE.height>0.01)
  assert.ok(CLOSED_GILT_EDGE.height<TOTAL_BLOCK_THICKNESS)
  assert.ok(CLOSED_GILT_EDGE.width>=PAGE_WIDTH&&CLOSED_GILT_EDGE.width<.23)
  assert.equal(CLOSED_GILT_EDGE.length,PAGE_LENGTH)
  assert.equal(CLOSED_GILT_EDGE.centreY,.016)
  assert.ok(Math.abs(CLOSED_GILT_EDGE.centreX - (-.01008 + .108)) < .001,'paper mass centered on real closed shell pivot')
})

test('closed paper cut only exists opt-in, disappears as soon as covers open',()=>{
 const file=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
 assert.match(file,/CLOSED_GILT_EDGE_PASS && \(/)
 assert.match(file,/name="P12PhysicalGildedPageCut"/)
 assert.match(file,/cEase < CLOSED_GILT_EDGE\.startHiddenAboveEase/)
 assert.match(file,/geometry=\{layeredBlockGeometry\}/)
 assert.match(file,/material=\{paperDeckleMaterial\}/)
 assert.match(file,/rightWingPivotXForCoverEase\(cEase\)/)
 assert.match(file,/SkinnedDynamicPage/)
 assert.match(file,/name="OpenGutter"/)
 assert.match(file,/CLOSED_GILT_EDGE_PASS\?'#b39a70'/)
})
