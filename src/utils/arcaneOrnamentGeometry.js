import * as THREE from 'three'
import { EXTERIOR_PASS, EXTERIOR_CASE } from './exteriorCaseGeometry.js'
import { REBUILT_SPINE } from './rebuiltSpineGeometry.js'

/**
 * Arcane regalia — an OPT-IN experiment, kept out of the default look.
 *
 * v1 sprinkled gems down each side rail plus thin corner rune rings: at real
 * scale that reads as rhinestones riveted onto a wallet.
 *
 * v2 kept exactly one principal stone on the astrolabe medallion with a claw
 * crown, and retuned the board to "black and gold". Reviewed on a real render
 * it still fails: the darkened leather loses all leather readability, the gold
 * tooling flips to harsh lacquer-on-black contrast, and the stone crowds the
 * authored medallion instead of elevating it. Both passes were rejected, so
 * the default look stays exactly as the accepted exterior case was signed off.
 * Everything in this module now sits behind ?arcane=1.
 *
 * The authored cover is ONE mesh with ONE material, so the gold medallion and
 * the leather cannot be retuned independently: everything here stays additive
 * geometry mounted on the rebuilt exterior shell.
 */
export const ARCANE_PASS = EXTERIOR_PASS && typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('arcane') === '1'

export const ARCANE_PROFILE = Object.freeze({
  // Principal stone: sits on the astrolabe medallion, at the CENTRE of the
  // front board. These are coordinates INSIDE the P8FrontVisibleRebuiltExterior
  // sub-group of the animated LeftWing — NOT book-root space. The wing carries
  // the board, and it swings 180deg when the album opens, so anything rooted
  // at the book origin (v2) stays behind and floats. The wing-local mapping
  // below was solved against scratch/probe-cover-centre.mjs measurements and
  // verified to land on root-local (0.098, 0.052):  x: -0.010 - (x+0.108) = 0.098.
  // "Outward" is -Y here (the exterior face), so lower y = further out.
  principalX: 0,
  principalY: -0.048,
  principalZ: 0,
  principalRadius: 0.0095,
  principalColletRadius: 0.0095,
  // Offsets from the stone centre back toward the board (both in wing-local Y).
  principalClawOffsetY: 0.0016,
  principalColletOffsetY: 0.0072,

  // Spine gems: ON the P9 bronze ferrules, not on the leather.
  spineGemX: REBUILT_SPINE.centreX - REBUILT_SPINE.halfX - 0.0022,
  spineGemY: REBUILT_SPINE.centreY,
  spineGemZ: REBUILT_SPINE.bandPositions,
  spineGemRadius: 0.0042,

  // Fore-edge light leak: runs along the book's OPENING edge, which is the
  // far side from the spine (x≈+0.234), not the spine-side z ends.
  glowX: 0.234,
  glowY: 0.028,
  glowLength: 0.310,
  glowThickness: 0.0012,
})

/** One shared brilliant. detail=1 keeps readable facets at principal size. */
function makeBrilliant(radius, detail = 0) {
  const g = new THREE.OctahedronGeometry(radius, detail)
  // Pull the girdle up so the stone reads as set with a deep pavilion.
  g.scale(1, 1.30, 1)
  g.computeVertexNormals()
  g.name = 'ArcaneBrilliant'
  return g
}

/**
 * The principal stone reads as SET, not as a floating ball: a low, wide
 * crown with a flat table. The previous tall octahedron looked like a
 * plastic bead resting in a bowl.
 */
function makePrincipalBrilliant(radius) {
  const g = new THREE.OctahedronGeometry(radius, 2)
  g.scale(1.20, 0.72, 1.20)
  g.computeVertexNormals()
  g.name = 'ArcanePrincipal'
  return g
}

/** Collet (the metal collar the stone sits in). Shared buffer, as well. */
function makeCollet(radius) {
  const g = new THREE.CylinderGeometry(radius * 1.24, radius * 1.62, radius * 0.62, 20)
  g.name = 'ArcaneCollet'
  return g
}

/** Claw crown around the principal stone: a ring of raised prongs. */
function makeClawCrown(radius) {
  // Bake the prongs into one buffer so the crown stays a single draw call,
  // matching how every other ornament here is consumed.
  return mergeGroup(new THREE.ConeGeometry(radius * 0.16, radius * 0.85, 6), 8, radius)
}

/**
 * Tiny local merge helper (no BufferGeometryUtils dependency): bake the claw
 * crown ring directly into one non-indexed buffer.
 */
function mergeGroup(prong, count, radius) {
  const per = prong.toNonIndexed()
  const pos = per.attributes.position
  const norm = per.attributes.normal
  const total = pos.count * count
  const outPos = new Float32Array(total * 3)
  const outNor = new Float32Array(total * 3)
  const v = new THREE.Vector3()
  const n = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    const tilt = 0.28
    const m = new THREE.Matrix4()
    m.makeRotationFromEuler(new THREE.Euler(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt))
    const t = new THREE.Matrix4().makeTranslation(
      Math.cos(a) * radius * 0.82, 0, Math.sin(a) * radius * 0.82)
    const mat = t.multiply(m)
    const base = i * pos.count
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(mat)
      n.fromBufferAttribute(norm, k).applyMatrix4(m)
      outPos[(base + k) * 3] = v.x
      outPos[(base + k) * 3 + 1] = v.y
      outPos[(base + k) * 3 + 2] = v.z
      outNor[(base + k) * 3] = n.x
      outNor[(base + k) * 3 + 1] = n.y
      outNor[(base + k) * 3 + 2] = n.z
    }
  }
  prong.dispose()
  per.dispose()
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(outPos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(outNor, 3))
  g.name = 'ArcaneClawCrown'
  return g
}

export function makeArcaneOrnament() {
  const p = ARCANE_PROFILE

  const principalGem = makePrincipalBrilliant(p.principalRadius)
  // Collar sits UNDER the stone; the crown's prongs ring the girdle so they
  // stay visible around the stone's widest point.
  const principalCollet = makeCollet(p.principalColletRadius * 1.30)
  const principalClaw = makeClawCrown(p.principalRadius * 1.06)

  const spineGem = makeBrilliant(p.spineGemRadius, 0)
  const spineCollet = makeCollet(p.spineGemRadius)
  const spineGemSpots = p.spineGemZ.map((z) => [p.spineGemX, p.spineGemY, z])
  const spineColletSpots = p.spineGemZ.map((z) => [p.spineGemX, p.spineGemY - p.spineGemRadius * 0.55, z])

  // Fore-edge glow: one thin bar along the book's opening edge. z is the
  // book's length axis, so the bar is long in z and thin in x/y.
  const glow = new THREE.BoxGeometry(p.glowThickness, p.glowThickness, p.glowLength)
  glow.name = 'ArcaneForeEdgeGlow'
  const glowSpots = [[p.glowX, p.glowY, 0]]

  return {
    principalGem, principalCollet, principalClaw,
    spineGem, spineCollet, spineGemSpots, spineColletSpots,
    glow, glowSpots,
  }
}

export function disposeArcaneOrnament(o) {
  if (!o) return
  for (const g of [o.principalGem, o.principalCollet, o.principalClaw,
    o.spineGem, o.spineCollet, o.glow]) g?.dispose()
}
