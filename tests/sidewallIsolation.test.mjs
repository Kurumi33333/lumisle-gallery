import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('P17 uses real independent shell material masking and restores shared materials',()=>{
  const s=readFileSync(new URL('../scripts/p17-sidewall-isolation-webgl.mjs',import.meta.url),'utf8')
  for(const key of ['P8BackLeatherShell:sidewall','P8FrontLeatherShell:sidewall',
    'P8BackLeatherShell:faces','P8FrontLeatherShell:faces',
    'P8BackRaisedBrassRail','P10BackCoherentGoldFiligree']){
    assert.ok(s.includes(key),key)
  }
  assert.match(s,/p17MaterialBackup/)
  assert.match(s,/materials\[index\]=materials\[index\]\.clone\(\)/)
  assert.match(s,/temporary\.dispose\(\)/)
  assert.match(s,/pixels\.lower\.darkAfterFraction/)
  assert.match(s,/window\.__CLOSED_SHELL_ALIGNMENT__/)
})
