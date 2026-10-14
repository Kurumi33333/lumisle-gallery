import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {readFileSync} from 'node:fs'
import {
  FILIGREE_PROFILE,makeMatchedSideFiligree,
  makeSideGoldVine,makeFiligreeTwig,
} from '../src/utils/sideFiligreeGeometry.js'

const bbox=(g)=>{g.computeBoundingBox();const v=new THREE.Vector3();g.boundingBox.getSize(v);return v}

test('P10 replaces side borders with symmetric real gilded vines and chased metal leaves',()=>{
 const art=makeMatchedSideFiligree()
 assert.deepEqual(Object.fromEntries(Object.entries(art).map(([k,v])=>[k,v.length])),{
   rails:2,twigs:20,rosettes:6,leaves:20
 })
 const left=bbox(art.rails[0]),right=bbox(art.rails[1])
 assert.ok(left.z>.25&&right.z>.25)
 assert.ok(left.x<.006&&right.x<.006)
 assert.ok(art.twigs.every(g=>bbox(g).x>.008))
 assert.ok(art.rosettes.every(g=>g.attributes.position.count>100))
 assert.ok(art.leaves.every(g=>g.attributes.normal.count>25))
 for(const group of Object.values(art))for(const g of group)g.dispose()
})

test('the side vine remains away from the central celestial medallion',()=>{
 const rail=makeSideGoldVine(1)
 rail.computeBoundingBox()
 assert.ok(rail.boundingBox.min.x>.095)
 assert.ok(rail.boundingBox.max.x<.12)
 assert.ok(rail.boundingBox.min.z<=FILIGREE_PROFILE.spineMinZ+.001)
 assert.ok(rail.boundingBox.max.z>=FILIGREE_PROFILE.spineMaxZ-.001)
 rail.dispose()
 assert.throws(()=>makeSideGoldVine(0),/mirrored/)
 assert.throws(()=>makeFiligreeTwig(1,0,0),/Invalid/)
})

test('P10 never touches open gutter, page bone anchors or default old border without finishPass flag',()=>{
 const src=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
 const trim=readFileSync(new URL('../src/utils/carveAuthoredCover.js',import.meta.url),'utf8')
 assert.match(src,/FILIGREE_PASS \? \(ATELIER_PASS \? makeAtelierFiligree\(\) : makeMatchedSideFiligree\(\)\) : null/)
 assert.match(src,/name="P10FrontCoherentGoldFiligree"/)
 assert.match(src,/name="P10BackCoherentGoldFiligree"/)
 assert.match(trim,/conf\.clearSideBands/)
 assert.match(trim,/conf\.clearSideBands \|\| atEnd/)
 assert.match(src,/rightWingPivotXForCoverEase\(cEase\)/)
 assert.match(src,/SkinnedDynamicPage/)
 assert.match(src,/name="OpenGutter"/)
})
