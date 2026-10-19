import { useEffect } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { patinaEnabled } from '../utils/heroPatina.js'
import { studioLookEnabled } from '../utils/studioLook.js'

// The studio look brings its own HDRI environment; don't stack two.
const STUDIO_ACTIVE = typeof window !== 'undefined' && studioLookEnabled(window.location.search)
const PATINA_ACTIVE = typeof window !== 'undefined' && patinaEnabled(window.location.search)

/**
 * P2 Relic: an art-directed reflection card, NOT an extra live 3D light rig.
 *
 * Metal needs a reflected shape to look like metal. Direct sun/fill lights alone
 * cannot create the large, soft rectangular glints of a product photograph.
 * Bake four irregular studio reflectors into one 256px PMREM environment once.
 *
 * - No external HDRI/network request or extra models.
 * - No extra draw calls during the book-opening animation.
 * - No live cube-camera capture, SSAO, bloom or SSR.
 * - The scene background remains the real oak desktop.
 */
const WIDTH = 512
const HEIGHT = 256
const TAU = Math.PI * 2

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

function softbox(theta, latitude, box) {
  const dx = Math.abs(wrapAngle(theta - box.longitude)) / box.width
  const dy = Math.abs(latitude - box.latitude) / box.height
  const extent = Math.max(dx, dy)
  if (extent >= 1.24) return 0
  if (extent <= 0.74) return 1
  const t = (1.24 - extent) / 0.50
  return t * t * (3 - 2 * t)
}

const REFLECTORS = [
  // Broad, warm parchment-colored key card for gold-tooled edges and bevels.
  { longitude: -0.92, latitude: 0.58, width: 0.54, height: 0.31,
    color: [246, 220, 177], weight: 0.92 },
  // Tall blue-white card defines the shape of the opposite metal edge.
  { longitude: 1.35, latitude: 0.14, width: 0.25, height: 0.62,
    color: [193, 220, 252], weight: 0.82 },
  // Narrow high strip gives the metal embossing an engraved highlight.
  { longitude: -2.62, latitude: 0.85, width: 0.37, height: 0.16,
    color: [253, 233, 202], weight: 0.82 },
  // Dim brown tabletop bounce grounds leather and old brass.
  { longitude: 0.34, latitude: -0.52, width: 0.62, height: 0.32,
    color: [129, 87, 55], weight: 0.43 },
]

// Softer, broader studio reflection shapes instead of a hard decorative
// gold shine. The PBR response lives in the source metalness/roughness masks.
const PATINA_REFLECTORS = [
  { longitude: -0.85, latitude: 0.56, width: 0.82, height: 0.36,
    color: [246, 220, 187], weight: 0.88 },
  { longitude: 1.25, latitude: 0.40, width: 0.39, height: 0.54,
    color: [212, 226, 238], weight: 0.65 },
  { longitude: -2.30, latitude: 0.75, width: 0.21, height: 0.20,
    color: [255, 234, 202], weight: 0.74 },
  { longitude: 0.42, latitude: -0.65, width: 0.75, height: 0.24,
    color: [106, 72, 54], weight: 0.35 },
]

function createReflectionTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (!context) return null
  const frame = context.createImageData(WIDTH, HEIGHT)
  const pixels = frame.data

  for (let y = 0; y < HEIGHT; y++) {
    const latitude = (0.5 - (y + 0.5) / HEIGHT) * Math.PI
    // Keep deep environment shadows: gold reads as warm metal, not yellow paint.
    const sky = Math.max(0, Math.sin(latitude))
    const ground = Math.max(0, -Math.sin(latitude))
    for (let x = 0; x < WIDTH; x++) {
      const theta = (x + 0.5) / WIDTH * TAU - Math.PI
      const channels = [
        15 + sky * 19 + ground * 13,
        18 + sky * 21 + ground * 7,
        24 + sky * 27 + ground * 2,
      ]
      for (const box of (PATINA_ACTIVE ? PATINA_REFLECTORS : REFLECTORS)) {
        const power = box.weight * softbox(theta, latitude, box)
        if (power === 0) continue
        for (let c = 0; c < 3; c++)
          channels[c] += (box.color[c] - channels[c]) * power
      }
      const o = (y * WIDTH + x) * 4
      pixels[o] = Math.round(Math.min(255, channels[0]))
      pixels[o + 1] = Math.round(Math.min(255, channels[1]))
      pixels[o + 2] = Math.round(Math.min(255, channels[2]))
      pixels[o + 3] = 255
    }
  }

  context.putImageData(frame, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.name = 'RelicProductStudioSoftboxes'
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * Mount once alongside the lighting rig. PMREM is generated one time before
 * the book assets become ready, then reused by every PBR material in the scene.
 */
export function RelicStudioReflections() {
  const { gl, scene, invalidate } = useThree()

  useEffect(() => {
    if (STUDIO_ACTIVE) return undefined
    const equirect = createReflectionTexture()
    if (!equirect) return undefined

    const generator = new THREE.PMREMGenerator(gl)
    const previousEnvironment = scene.environment
    const previousIntensity = scene.environmentIntensity
    let target
    try {
      target = generator.fromEquirectangular(equirect)
      scene.environment = target.texture
      scene.environmentIntensity = PATINA_ACTIVE ? 0.88 : 0.72
      if (typeof window !== 'undefined')
        window.__LUMISLE_REFLECTION_STUDIO__ = { kind: 'baked-pmrem', profile: PATINA_ACTIVE ? 'patina' : 'relic', size: [WIDTH, HEIGHT], livePasses: 0 }
      invalidate()
    } catch (error) {
      console.error('[Lumisle] Reflection studio failed; preserving original lighting.', error)
      target?.dispose()
      target = null
    } finally {
      generator.dispose()
      equirect.dispose()
    }

    return () => {
      if (target) {
        scene.environment = previousEnvironment
        scene.environmentIntensity = previousIntensity
        target.dispose()
        invalidate()
      }
      if (typeof window !== 'undefined') delete window.__LUMISLE_REFLECTION_STUDIO__
    }
  }, [gl, scene, invalidate])

  return null
}
