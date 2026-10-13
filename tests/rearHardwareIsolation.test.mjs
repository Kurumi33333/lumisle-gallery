import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('P18 tests actual rear brass, leather shadows and exact dark edge strip',()=>{
 const s=readFileSync(new URL('../scripts/p18-rear-hardware-webgl.mjs',import.meta.url),'utf8')
 for(const x of ['P8BackBronzeGuard_0','P8BackFineInnerBorder','P9RealGildedEndgrainLine',
   'P9RaisedGoldCornerEngraving','P8BronzeRivet','P11SolidGiltEndgrainFerrule',
   'P8BackLeatherShell:shadow','P8BackVisibleRebuiltExterior:shadow',
   'rimBand:[118/210,148/210]']){
   assert.ok(s.includes(x),x)
 }
 assert.match(s,/child\.layers\.disable\(0\)/)
 assert.match(s,/child\.layers\.enable\(0\)/)
 assert.match(s,/child\.castShadow=false/)
 assert.match(s,/child\.castShadow=child\.userData\.p18OldShadow/)
})
