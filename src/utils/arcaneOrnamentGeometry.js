import * as THREE from 'three'
import { EXTERIOR_PASS, EXTERIOR_CASE } from './exteriorCaseGeometry.js'
import { ATELIER_PROFILE } from './atelierMetalworkGeometry.js'
import { REBUILT_SPINE } from './rebuiltSpineGeometry.js'

/**
 * Arcane regalia — jewel setting and rune work layered on top of P11/atelier.
 *
 * The authored cover is ONE mesh with ONE material, so the gold medallion and
 * the leather cannot be retuned independently: any map edit repaints both.
 * Everything here is therefore additive geometry, mounted on the already
 * rebuilt exterior shell, following the P10/P11 precedent:
 *
 *   - side gem settings sit on the atelier outer rail, so they never collide
 *     with the hand-authored central astrolabe;
 *   - spine gems land on the P9 bronze ferrules, not on the leather;
 *   - rune rings sit inside the corner guards, over plain leather;
 *   - the fore-edge glow bar hides in the closed page gap, which is the only
 *     place a "light leaking out of the book" cue can physically live.
 *
 * Geometry is static and built once. Gem octahedra are shared by every setting
 * and placed/scale through the mesh, so twenty stones cost one buffer.
 */
// Arcane regalia rides on top of the rebuilt exterior shell (P8/P9/P10/P11).
// It is ON by default in the accepted look (which already uses the exterior
// case), so the album reads as "jewelled" without any extra URL flag. A bare
// ?casePass=classic (or no exterior case) turns it off cleanly; ?arcane=0
// keeps the exterior case but strips the jewels.
export const ARCANE_PASS = EXTERIOR_PASS && (
  typeof window === 'undefined' ||
  new URLSearchParams(window.location.search).get('arcane') !== '0'
)

export const ARCANE_PROFILE = Object.freeze({
  // Side rail settings ride the outer atelier bead.
  railX: ATELIER_PROFILE.outerX,
  railY: ATELIER_PROFILE.metalY,
  gemRadius: 0.0035,
  gemCount: 5,
  endZ: ATELIER_PROFILE.endZ,

  // Spine: just outside the elliptical leather body, on the ferrule line.
  spineGemX: REBUILT_SPINE.centreX - REBUILT_SPINE.halfX - 0.0022,
  spineGemY: REBUILT_SPINE.centreY,
  spineGemZ: REBUILT_SPINE.bandPositions,
  spineGemRadius: 0.0042,

  // Corner rune rings, inboard of the bronze guards.
  runeRadius: 0.0062,
  runeTube: 0.00042,
  runeSpots: Object.freeze([
    [-0.084, 0.112], [0.084, 0.112], [-0.084, -0.112], [0.084, -0.112],
  ]),

  // Fore-edge light leak, in the closed board gap.
  glowZ: EXTERIOR_CASE.length / 2 + 0.0016,
  glowHalfWidth: 0.098,
  glowThickness: 0.0010,
  glowY: -0.0068,
})

/** One shared octahedral brilliant; every stone reuses this buffer. */
function makeBrilliant(radius) {
  const g = new THREE.OctahedronGeometry(radius, 0)
  // Pull the girdle down so the stone reads as set, not floating.
  g.scale(1, 1.42, 1)
  g.computeVertexNormals()
  g.name = 'ArcaneBrilliant'
  return g
}

/** Collet (the metal collar the stone sits in). Shared buffer, as well. */
function makeCollet(radius) {
  const g = new THREE.CylinderGeometry(radius * 1.22, radius * 1.45, radius * 0.95, 14)
  g.name = 'ArcaneCollet'
  return g
}

export function makeArcaneOrnament() {
  const p = ARCANE_PROFILE

  const gem = makeBrilliant(p.gemRadius)
  const collet = makeCollet(p.gemRadius)
  const spineGem = makeBrilliant(p.spineGemRadius)
  const spineCollet = makeCollet(p.spineGemRadius)

  const gemSpots = []
  const colletSpots = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < p.gemCount; i++) {
      const t = (i + 0.5) / p.gemCount
      const z = p.endZ * (2 * t - 1) * 0.90
      const x = side * p.railX
      gemSpots.push([x, p.railY + p.gemRadius * 1.30, z])
      colletSpots.push([x, p.railY + p.gemRadius * 0.30, z])
    }
  }

  const spineGemSpots = p.spineGemZ.map((z) => [p.spineGemX, p.spineGemY, z])
  const spineColletSpots = p.spineGemZ.map((z) => [p.spineGemX, p.spineGemY - p.spineGemRadius * 0.55, z])

  // Rune rings lie in the cover plane (XZ): a torus is born in XY.
  const rune = new THREE.TorusGeometry(p.runeRadius, p.runeTube, 6, 28)
  rune.rotateX(Math.PI / 2)
  rune.name = 'ArcaneRuneRing'

  const runeSpots = p.runeSpots.map(([x, z]) => [x, p.railY + 0.0006, z])

  // Fore-edge glow: one thin bar per board end, inside the page gap.
  const glow = new THREE.BoxGeometry(p.glowHalfWidth * 2, p.glowThickness, 0.0016)
  glow.name = 'ArcaneForeEdgeGlow'
  const glowSpots = [1, -1].map((sign) => [0, p.glowY, sign * p.glowZ])

  return { gem, collet, gemSpots, colletSpots, spineGem, spineCollet,
    spineGemSpots, spineColletSpots, rune, runeSpots, glow, glowSpots }
}

export function disposeArcaneOrnament(o) {
  if (!o) return
  for (const g of [o.gem, o.collet, o.spineGem, o.spineCollet, o.rune, o.glow]) g?.dispose()
}
