import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {readFileSync} from 'node:fs'
import {
 ATELIER_PROFILE, makeAtelierRail, makeAtelierScroll,
 makeAtelierLeaf, makeAtelierRosette, makeAtelierEndgrain, makeAtelierFiligree
} from '../src/utils/atelierMetalworkGeometry.js'

const dimensions=(g)=>{g.computeBoundingBox();const v=new THREE.Vector3();g.boundingBox.getSize(v);return v}
test('P11 replaces P10 disconnected twigs with continuous double rails and physical S-scrolls',()=>{
 const set=makeAtelierFiligree()
 assert.equal(set.rails.length,4)
 assert.equal(set.twigs.length,10)
 assert.equal(set.leaves.length,20)
 assert.equal(set.rosettes.length,6)
 assert.equal(set.endgrain.length,2)
 assert.ok(set.rails.every(g=>dimensions(g).z>.27),'each double-rail spans the complete edge')
 assert.ok(set.twigs.every(g=>dimensions(g).x>.010&&dimensions(g).z>.018),'scrolls connect inner and outer rails')
 assert.ok(set.leaves.every(g=>dimensions(g).y>.0008),'real leaves have 3D thickness')
 assert.ok(set.rosettes.every(g=>dimensions(g).x>.005),'bezel rosettes have contour')
 for(const v of Object.values(set))for(const geo of v)geo.dispose()
})
test('P11 paired endgrain metal exactly fits physical board length, not sheet stack',()=>{
 for(const side of [-1,1]){
   const geo=makeAtelierEndgrain(side)
   const d=dimensions(geo)
   assert.ok(d.x>.24&&d.x<.26)
   assert.ok(d.y>=.0021&&d.y<=.0023)
   assert.ok(d.z>=.0026&&d.z<=.0028)
   assert.ok(Math.abs(geo.boundingBox.getCenter(new THREE.Vector3()).z)>.17)
   geo.dispose()
 }
})
test('P11 does not place gold scrolls over central astrolabe',()=>{
 for(const side of [-1,1])for(const inner of [false,true]){
   const g=makeAtelierRail(side,inner)
   const b=(g.computeBoundingBox(),g.boundingBox)
   assert.ok(Math.min(Math.abs(b.min.x),Math.abs(b.max.x))>.092)
   g.dispose()
 }
 for(const side of [-1,1]){
   const s=makeAtelierScroll(side,0)
   const l=makeAtelierLeaf(side,0)
   const r=makeAtelierRosette(side,0)
   assert.ok(dimensions(s).x>.010)
   assert.ok(dimensions(l).z>.014)
   s.dispose();l.dispose();r.dispose()
 }
})
test('P10 remains opt-in and original UV, leaf bones, and book rig are not mutated',()=>{
 const src=readFileSync(new URL('../src/components/Book/GrayboxBook.jsx',import.meta.url),'utf8')
 const filigree=readFileSync(new URL('../src/utils/sideFiligreeGeometry.js',import.meta.url),'utf8')
 assert.match(filigree,/\['ornament','atelier'\]\.includes/)
 assert.match(src,/ATELIER_PASS \? makeAtelierFiligree\(\) : makeMatchedSideFiligree\(\)/)
 assert.match(src,/P11SolidGiltEndgrainFerrule/)
 assert.match(src,/name="OpenGutter"/)
 assert.match(src,/SkinnedDynamicPage/)
 assert.match(src,/rightWingPivotXForCoverEase\(cEase\)/)
 assert.match(src,/grimoireAsset\('grimoire_clean_front'\)/)
})
