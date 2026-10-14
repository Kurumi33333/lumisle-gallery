import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {selectedBookRotation, STRAIGHT_BOOK_ROTATION, LEGACY_BOOK_ROTATION} from '../src/utils/bookStraightening.js'
import {TARGET_BOOK_POSE,START_BOOK_POSE} from '../src/hooks/useIntroAnimation.js'

// The shipped A/B URL uses the new physical book pose by DEFAULT.
test('the actual book rig has no lateral tilt or yaw, not merely a moved camera',()=>{
  assert.deepEqual(selectedBookRotation('?cameraPass=front'),STRAIGHT_BOOK_ROTATION)
  assert.deepEqual(selectedBookRotation('?bookPose=legacy'),LEGACY_BOOK_ROTATION)
  assert.equal(STRAIGHT_BOOK_ROTATION.rotY,0)
  assert.equal(STRAIGHT_BOOK_ROTATION.rotZ,0)
  assert.equal(STRAIGHT_BOOK_ROTATION.rotX,34) // preserve readable elevation
})

test('studio and cinematic reference one common world pose',()=>{
  const studio=readFileSync(new URL('../src/hooks/useSceneStudio.js',import.meta.url),'utf8')
  const intro=readFileSync(new URL('../src/hooks/useIntroAnimation.js',import.meta.url),'utf8')
  const rig=readFileSync(new URL('../src/components/SceneStage.jsx',import.meta.url),'utf8')
  assert.match(studio,/\.\.\.selectedBookRotation\(typeof window/)
  assert.match(intro,/\.\.\.selectedBookRotation\(typeof window/)
  assert.match(intro,/poseRef\.current = \{ \.\.\.TARGET_BOOK_POSE \}/)
  assert.match(intro,/rotY: TARGET_BOOK_POSE\.rotY/)
  assert.match(intro,/rotZ: TARGET_BOOK_POSE\.rotZ/)
  assert.match(rig,/THREE\.MathUtils\.degToRad\(bookPose\?\.rotY/)
  assert.match(rig,/THREE\.MathUtils\.degToRad\(pose\.rotZ/)
})

test('the book starts flat and retains its final X elevation',()=>{
  assert.equal(START_BOOK_POSE.rotY,0)
  assert.equal(START_BOOK_POSE.rotZ,0)
  assert.equal(START_BOOK_POSE.rotX,0)
  assert.equal(TARGET_BOOK_POSE.rotY,0)
  assert.equal(TARGET_BOOK_POSE.rotZ,0)
  assert.equal(TARGET_BOOK_POSE.rotX,34)
})
