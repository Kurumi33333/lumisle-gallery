import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { patinaEnabled, PATINA_MATERIALS, createPatinaMaterial } from '../src/utils/heroPatina.js'

test('patina is opt-in and does not change existing URLs',()=>{
  assert.equal(patinaEnabled(''),false)
  assert.equal(patinaEnabled('?look=hero&lightPass=p1'),false)
  assert.equal(patinaEnabled('?materialPass=patina&look=hero'),true)
})

test('authored material grading preserves glTF maps and does not mutate loader cache',()=>{
  const metalnessMap = new THREE.Texture()
  const roughnessMap = new THREE.Texture()
  const normalMap = new THREE.Texture()
  const map = new THREE.Texture()
  const aoMap = new THREE.Texture()
  const original = new THREE.MeshStandardMaterial({
    metalness:1,roughness:.25,metalnessMap,roughnessMap,normalMap,map,aoMap,aoMapIntensity:1.5,
  })
  const upgraded=createPatinaMaterial(original)
  assert.notEqual(upgraded,original)
  for(const key of ['metalnessMap','roughnessMap','normalMap','map','aoMap'])
    assert.equal(upgraded[key],original[key],key)
  assert.equal(original.metalness,1)
  assert.equal(original.roughness,.25)
  assert.equal(original.aoMapIntensity,1.5)
  assert.equal(upgraded.metalness,PATINA_MATERIALS.authored.maxMetalnessWithMap)
  assert.equal(upgraded.roughness,PATINA_MATERIALS.authored.minRoughness)
  assert.equal(upgraded.aoMapIntensity,1.12)
  assert.equal(upgraded.envMapIntensity,PATINA_MATERIALS.authored.envMapIntensity)
  upgraded.dispose();original.dispose()
})

test('dielectric material does not become metallic when no map is authored',()=>{
  const original = new THREE.MeshStandardMaterial({metalness:0,roughness:.82})
  const result = createPatinaMaterial(original)
  assert.equal(result.metalness,0)
  assert.equal(result.roughness,.82)
  original.dispose();result.dispose()
})

test('material arrays preserve length, per-element references and render modes',()=>{
  const base = new THREE.MeshStandardMaterial({metalness:.5,side:THREE.DoubleSide,transparent:true})
  const next = createPatinaMaterial([base,base])
  assert.equal(next.length,2)
  assert.notEqual(next[0],base)
  assert.equal(next[0].side,THREE.DoubleSide)
  assert.equal(next[0].transparent,true)
  base.dispose();next.forEach(m=>m.dispose())
})
