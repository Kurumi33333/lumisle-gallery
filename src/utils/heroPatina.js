import * as THREE from 'three'

// Deliberate A/B: previous P2 only raised light power. This experiment fixes
// material treatment, WITHOUT changing model geometry, UVs, photo rig or camera.
// Opt-in via ?materialPass=patina; original rendering is the same build's control.
export const patinaEnabled = (search = '') =>
  new URLSearchParams(search).get('materialPass') === 'patina'

export const PATINA_MATERIALS = Object.freeze({
  leather: Object.freeze({
    color: '#5d4232',
    roughness: 0.78,
    metalness: 0.015,
    envMapIntensity: 0.42,
    normalStrength: 0.72,
  }),
  gold: Object.freeze({
    color: '#b89560',
    roughness: 0.53,
    metalness: 0.86,
    envMapIntensity: 0.92,
  }),
  paper: Object.freeze({
    roughness: 0.96,
    envMapIntensity: 0.16,
  }),
  authored: Object.freeze({
    minRoughness: 0.54,
    maxRoughness: 0.92,
    envMapIntensity: 0.88,
    maxMetalnessWithoutMap: 0.86,
    maxMetalnessWithMap: 0.94,
  }),
})

/**
 * Make a NEW material while preserving all original glTF texture references.
 * Critical fix: the old global clamp forced MINIMUM metalness 0.15 and MAXIMUM
 * roughness 0.70 on leather/gold mixed PBR surfaces, then added environment
 * reflection 1.95 everywhere. That defeats metalness/roughness masks.
 *
 * Keep the original metallic/roughness, normal, base color and AO maps and
 * all UVs. Treat the scalar factors as a physically plausible final grade.
 */
export function createPatinaMaterial(material) {
  if (!material) return material
  if (Array.isArray(material)) return material.map(createPatinaMaterial)
  const copy = material.clone()
  if (!copy.isMeshStandardMaterial && !copy.isMeshPhysicalMaterial) return copy
  const opts = PATINA_MATERIALS.authored
  const originalMetal = Number.isFinite(copy.metalness) ? copy.metalness : 0
  const originalRough = Number.isFinite(copy.roughness) ? copy.roughness : 1
  // Never inject metallic character where the author specified dielectric.
  copy.metalness = THREE.MathUtils.clamp(
    originalMetal,
    0,
    copy.metalnessMap ? opts.maxMetalnessWithMap : opts.maxMetalnessWithoutMap
  )
  copy.roughness = THREE.MathUtils.clamp(originalRough, opts.minRoughness, opts.maxRoughness)
  copy.envMapIntensity = opts.envMapIntensity
  // Texture assets, map transforms and physically authored geometry stay intact.
  if (copy.aoMap) copy.aoMapIntensity = Math.min(1.12, copy.aoMapIntensity ?? 1)
  return copy
}
