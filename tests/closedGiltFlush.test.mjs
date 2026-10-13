import test from 'node:test'
import assert from 'node:assert/strict'
import {PAGE_LENGTH} from '../src/utils/boundPageMath.js'

test('P20 near-flush physically bound cut fits the 348mm casing within one millimetre',async()=>{
 const before=globalThis.window
 try{
  globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=flush'}}
  const p=await import('../src/utils/closedGiltPageBlock.js?p20=flush')
  assert.equal(p.FLUSH_EDGE_PASS,true)
  assert.equal(p.CLOSED_GILT_EDGE_PASS,true)
  assert.equal(p.FOLIO_EDGE_PASS,false)
  assert.equal(p.CLOSED_GILT_EDGE.scaleZ,1.216)
  assert.ok(Math.abs(p.CLOSED_GILT_EDGE.length-PAGE_LENGTH*1.216)<1e-10)
  const overhang=(.348-p.CLOSED_GILT_EDGE.length)/2
  assert.ok(overhang>=0 && overhang<.001,overhang)
  assert.equal(p.CLOSED_GILT_EDGE.height,.0134)
  assert.equal(p.CLOSED_GILT_EDGE.centreY,.016)
 }finally{
  if(before===undefined)delete globalThis.window
  else globalThis.window=before
 }
})

test('P13 folio remains exact same 329mm baseline',async()=>{
 const before=globalThis.window
 try{
  globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=folio'}}
  const p=await import('../src/utils/closedGiltPageBlock.js?p20=folio')
  assert.equal(p.FLUSH_EDGE_PASS,false)
  assert.equal(p.FOLIO_EDGE_PASS,true)
  assert.equal(p.CLOSED_GILT_EDGE.scaleZ,1.15)
  assert.ok(Math.abs(p.CLOSED_GILT_EDGE.length-.3289)<.0002)
 }finally{
  if(before===undefined)delete globalThis.window
  else globalThis.window=before
 }
})

test('P20 preserves all other routes, including the 286mm P12 cut',async()=>{
 const before=globalThis.window
 try{
  globalThis.window={location:{search:'?casePass=exterior&finishPass=atelier&edgePass=gilt'}}
  const p=await import('../src/utils/closedGiltPageBlock.js?p20=gilt')
  assert.equal(p.FLUSH_EDGE_PASS,false)
  assert.equal(p.CLOSED_GILT_EDGE_PASS,true)
  assert.equal(p.CLOSED_GILT_EDGE.scaleZ,1)
  assert.equal(p.CLOSED_GILT_EDGE.length,PAGE_LENGTH)
  globalThis.window={location:{search:'?casePass=physical&edgePass=flush'}}
  const physical=await import('../src/utils/closedGiltPageBlock.js?p20=physical')
  assert.equal(physical.FLUSH_EDGE_PASS,false)
  assert.equal(physical.CLOSED_GILT_EDGE_PASS,false)
 }finally{
  if(before===undefined)delete globalThis.window
  else globalThis.window=before
 }
})
