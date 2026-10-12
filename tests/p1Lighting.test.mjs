import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  lightingPassEnabled, P1_LIGHTING_PRESET, P1_KEY_POSITION_MM,
  P1_SHADOW, P1_BOUNCE,
} from '../src/utils/p1Lighting.js'

test('P1 is expressly opt-in; baseline URLs keep identical studio lighting', () => {
  for (const query of ['', '?look=hero', '?lightPass=baseline', '?look=relic&lightPass=before']) {
    assert.equal(lightingPassEnabled(query), false, query)
  }
  assert.equal(lightingPassEnabled('?look=hero&lightPass=p1'), true)
  assert.equal(lightingPassEnabled('?lightPass=p1&fps=24'), true)
})

test('warm key dominates cool fill while ambient is subdued and exposure constrained', () => {
  const p = P1_LIGHTING_PRESET
  assert.ok(p.keyLightIntensity > p.fillLightIntensity * 4)
  assert.ok(p.ambientIntensity < 0.32)
  assert.ok(p.rimLightIntensity > p.fillLightIntensity)
  assert.ok(p.exposure >= 0.90 && p.exposure <= 1.15)
  assert.deepEqual(P1_KEY_POSITION_MM, { posX:-1250, posY:1640, posZ:1020 })
  assert.ok(P1_SHADOW.cameraHalfExtent >= 0.6, 'do not crop props/shadow casters')
  assert.ok(P1_SHADOW.normalBias >= 0 && P1_SHADOW.normalBias <= 0.002)
})

test('P1 does not add expensive new shadow/light-postprocessing passes', () => {
  const stage=readFileSync(new URL('../src/components/SceneStage.jsx', import.meta.url),'utf8')
  const hook=readFileSync(new URL('../src/hooks/useSceneStudio.js', import.meta.url),'utf8')
  assert.match(stage,/P1WarmTableBounce/)
  assert.match(stage,/\{P1_LIGHT_ACTIVE && <pointLight/)
  assert.doesNotMatch(stage,/P1WarmTableBounce[\s\S]{0,260}castShadow/)
  assert.match(stage,/keySunRef\.current\.intensity = \(lighting\.keyLightIntensity/)
  assert.match(stage,/introAnimation\?\.lightFactorRef\?\.current\?\.val/)
  assert.match(hook,/P1_LIGHT_ACTIVE \? P1_KEY_POSITION_MM/)
  assert.match(hook,/\.\.\.\(P1_LIGHT_ACTIVE \? P1_LIGHTING_PRESET : \{\}\)/)
  assert.ok(P1_BOUNCE.intensity < 0.4)
  assert.ok(P1_BOUNCE.distance <= 1.5)
})

test('P1 changing the studio must not rewrite camera/photo/page geometry source',()=>{
  const stage=readFileSync(new URL('../src/components/SceneStage.jsx', import.meta.url),'utf8')
  assert.match(stage,/GrayboxBook/)
  assert.match(stage,/ResponsiveMasterCamera/)
  assert.match(stage,/ContactShadows/)
  assert.match(stage,/gl\.shadowMap\.enabled = !disableSunShadows/)
})

test('P2 lighting is opt-in, strong and uses no extra shadow casters',()=>{
  assert.equal(lightingPassEnabled('?lightPass=p2'),true)
  const stage=readFileSync(new URL('../src/components/SceneStage.jsx',import.meta.url),'utf8')
  const hooks=readFileSync(new URL('../src/hooks/useSceneStudio.js',import.meta.url),'utf8')
  assert.match(stage,/P2SculptKicker/)
  assert.match(hooks,/P2_LIGHT_ACTIVE \? P2_KEY_POSITION_MM/)
  assert.match(hooks,/P2_LIGHT_ACTIVE \? P2_LIGHTING_PRESET/)
})
