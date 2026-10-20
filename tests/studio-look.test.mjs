import test from 'node:test'
import assert from 'node:assert/strict'
import { studioLookEnabled } from '../src/utils/studioLook.js'

test('studio look is the default, including the injected hero/p1 stack', () => {
  assert.equal(studioLookEnabled(''), true)
  assert.equal(studioLookEnabled('?look=hero&lightPass=p1&cameraPass=front'), true)
})

test('explicit experiments and the opt-out disable the studio look', () => {
  for (const q of ['?studioLook=0', '?look=relic', '?look=atelier', '?lightPass=p2', '?moodPass=cinematic', '?lighting=classic'])
    assert.equal(studioLookEnabled(q), false, q)
})
