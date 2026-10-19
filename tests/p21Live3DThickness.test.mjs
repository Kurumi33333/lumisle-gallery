import test from 'node:test'
import assert from 'node:assert/strict'

const importCase = async (search, key) => {
  const prev=globalThis.window
  try {
    globalThis.window={location:{search}}
    return await import('../src/utils/closedGiltPageBlock.js?p21-live='+key)
  } finally {
    if(prev===undefined) delete globalThis.window
    else globalThis.window=prev
  }
}

test('interactive P21 live page block preserves 13.4mm P20 baseline', async()=>{
  const x=await importCase('?casePass=exterior&finishPass=atelier&edgePass=flush', 'baseline')
  assert.equal(x.FLUSH_EDGE_PASS,true)
  assert.equal(x.P21_LIVE_CUT_MM,13.4)
  assert.equal(x.CLOSED_GILT_EDGE.scaleY,.0134)
  assert.equal(x.CLOSED_GILT_EDGE.scaleZ,1.216)
})

test('P21 real-app preview uses 14.5mm when explicitly selected',async()=>{
  const x=await importCase('?casePass=exterior&finishPass=atelier&edgePass=flush&cutMm=14.5','145')
  assert.equal(x.P21_LIVE_CUT_MM,14.5)
  assert.equal(x.CLOSED_GILT_EDGE.scaleY,.0145)
  assert.equal(x.CLOSED_GILT_EDGE.height,.0145)
})

test('P21 live supports measured 16.4mm but refuses unmeasured values',async()=>{
  const x=await importCase('?casePass=exterior&finishPass=atelier&edgePass=flush&cutMm=16.4','164')
  const measuredCutMm = x.CLOSED_GILT_EDGE.scaleY * 1000
  assert.ok(Math.abs(measuredCutMm - 16.4) < 1e-9)
  const invalid=await importCase('?casePass=exterior&finishPass=atelier&edgePass=flush&cutMm=400','invalid')
  assert.equal(invalid.CLOSED_GILT_EDGE.scaleY,.0134)
})

test('other production routes ignore the experimental cutMm override',async()=>{
  const x=await importCase('?casePass=exterior&finishPass=atelier&edgePass=folio&cutMm=16.4','folio')
  assert.equal(x.CLOSED_GILT_EDGE.scaleY,.0134)
  assert.equal(x.CLOSED_GILT_EDGE.scaleZ,1.15)
})
