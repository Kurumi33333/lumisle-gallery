import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HERO_DESKTOP_ZOOM, HERO_MOBILE_ZOOM, HERO_TARGET_Y, heroFraming } from '../src/utils/heroComposition.js'

test('P3.1 increases subject prominence at common landscape sizes', () => {
  assert.equal(heroFraming(16 / 9).zoom, HERO_DESKTOP_ZOOM)
  assert.equal(heroFraming(4 / 3).zoom > 1.15, true)
  assert.equal(heroFraming(21 / 9).zoom, HERO_DESKTOP_ZOOM)
  assert.equal(heroFraming(16 / 9, 0.9).zoom, 0.9 * HERO_DESKTOP_ZOOM)
})

test('P3.1 stays below conservative portrait zoom, no geometry/rig changes', () => {
  assert.equal(heroFraming(9 / 16).zoom, HERO_MOBILE_ZOOM)
  assert.equal(heroFraming(0.5).zoom, HERO_MOBILE_ZOOM)
  assert.equal(heroFraming(16 / 9).targetY, HERO_TARGET_Y)
  assert.equal(Number.isFinite(heroFraming(NaN, NaN).zoom), true)
})

test('P3.1 camera framing is constant across intro and settled book states', () => {
  const stage = readFileSync(new URL('../src/components/SceneStage.jsx', import.meta.url), 'utf8')
  const studio = readFileSync(new URL('../src/hooks/useSceneStudio.js', import.meta.url), 'utf8')
  const album = readFileSync(new URL('../src/components/Book/GrayboxBook.jsx', import.meta.url), 'utf8')
  const pages = readFileSync(new URL('../src/components/Book/SkinnedDynamicPage.jsx', import.meta.url), 'utf8')
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  assert.match(stage, /const hero = HERO_LOOK \? heroFraming\(aspect, cameraZoom\) : null/)
  assert.match(stage, /camera\.zoom = view \? view\.zoom : hero \? hero\.zoom : cameraZoom/)
  assert.match(stage, /const oblique = OBLIQUE_CAMERA_ACTIVE \? obliqueFraming\(aspect, cameraZoom\) : null/)
  assert.match(stage, /const front = FRONT_CAMERA_ACTIVE \? frontFraming\(aspect, cameraZoom\) : null/)
  assert.match(stage, /view \? view\.targetY : hero \? hero\.targetY : CAM_TARGET\[1\]/)
  assert.match(stage, /view \? view\.targetZ : CAM_TARGET\[2\]/)
  assert.doesNotMatch(stage.split('export function ResponsiveMasterCamera')[1].split('return null')[0], /introState|setInterval|requestAnimationFrame/)
  assert.match(studio, /deskColor: HERO_LOOK \? '#a99a8a'/)
  assert.match(album, /\['relic', 'hero'\]\.includes\(new URLSearchParams/)
  assert.match(pages, /\['relic', 'hero'\]\.includes\(new URLSearchParams/)
  assert.match(app, /HERO_LOOK \? ' app-hero' : ''/)
  assert.match(styles, /\.app-hero \.heroCopy p \{/)
  assert.match(styles, /\.app-hero \.pager \{/)

})
