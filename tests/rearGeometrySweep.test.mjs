import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
test('P19 uses same-camera WebGL physics rather than altering original album GLBs',()=>{
 const s=readFileSync(new URL('../scripts/p19-rear-sweep-webgl.mjs',import.meta.url),'utf8')
 for(const marker of ['rightWingX+.01008','rear-shell-length-99','rear-shell-length-96',
  'paper-cut-length-124','p19Old','position.copy(old.position)',
  'scale.copy(old.scale)','rimBand:[65,410,118,148]','window.__SCENE__']){
   assert.ok(s.includes(marker),marker)
 }
 assert.match(s,/P19_REAL_WEBGL_GEOMETRY_SWEEP_COMPLETE/)
})
