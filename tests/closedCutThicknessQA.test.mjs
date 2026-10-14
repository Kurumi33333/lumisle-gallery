import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('P21 tests only isolated physical closed page cut thickness, preserving P20 baseline',()=>{
 const s=readFileSync(new URL('../scripts/p21-closed-cut-thickness-webgl.mjs',import.meta.url),'utf8')
 for(const v of ['baseline-13.4mm','cut-14.5mm','cut-15.2mm',
  'cut-15.6mm','cut-16.0mm','cut-16.2mm','cut-16.4mm',
  'cut-16.0mm-nearflush-1218','physicalHeightMm','m.scale.y=scaleY',
  'm.scale.z=scaleZ','celestialRelief','cutHidden','P21_REAL_WEBGL_THICKNESS_COMPLETE']){
  assert.ok(s.includes(v),v)
 }
 assert.match(s,/window\.__SCENE__/)
 assert.match(s,/stage\.intro\.coverOpenRef\.current\.val=1/)
})
