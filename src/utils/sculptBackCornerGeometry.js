/**
 * P3: model-space repair of the rear cover's LOWER HINGE-SIDE end protector.
 *
 * Previous global 3/6/9mm translations and triangle deletion failed visual
 * inspection: they moved the page binding, or exposed another gold layer.
 * This pass leaves the front cover, spine, skeleton, UV and face topology
 * untouched. It works once, on a CLONED back-cover buffer during loading.
 *
 * All tuning distances below are WORLD metres (authored GLB -> scene scale
 * 0.3556). Tapered in x, z and y; the rest of the model stays byte-identical.
 * Experimental, not a production default until closed/open WebGL A/B passes.
 */
export const GRIMOIRE_MODEL_SCALE = 0.3556
export const REAR_CORNER_REPAIR = Object.freeze({
  hingeBandM: 0.066,   // width from physical hinge-side minX
  endBandM: 0.072,     // length from lower cover end maxZ
  undersideBandM: 0.016, // only the outward-facing lower hardware
  endRetractM: 0.007, // retract the redundant lower gold lip by <=7 mm
  hingeRetractM: 0.003, // tuck toward leather, <=3 mm
  depthLiftM: 0.001,   // lift the protruding edge <=1 mm
})

const smoothstep = (v) => {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}

export function sculptBackCornerGeometry(geometry, options = {}) {
  const source = geometry?.getAttribute?.('position')
  if (!source || source.count < 4) {
    return { geometry, modified: 0, selected: 0, maxDisplacementMm: 0 }
  }
  const conf = { ...REAR_CORNER_REPAIR, ...options }
  const scale = GRIMOIRE_MODEL_SCALE
  const bounds = geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox)
  const minX = bounds.min.x
  const maxZ = bounds.max.z
  // The three GLOBAL bounding-box extrema can come from different ornaments.
  // Sampling global minY previously selected ZERO of 357397 real GLB vertices.
  // First locate the hinge/end footprint; only then locate the outward face
  // (local minY) of this physical corner. No material or UV is rewritten.
  let cornerMinY = Infinity
  let candidateXZ = 0
  for (let i = 0; i < source.count; i++) {
    const x = source.getX(i), z = source.getZ(i)
    const hinge = 1 - smoothstep(((x - minX) * scale) / conf.hingeBandM)
    const end = 1 - smoothstep(((maxZ - z) * scale) / conf.endBandM)
    if (hinge * end <= 1e-6) continue
    candidateXZ++
    cornerMinY = Math.min(cornerMinY, source.getY(i))
  }
  if (!Number.isFinite(cornerMinY)) cornerMinY = bounds.min.y
  if (!(conf.hingeBandM > 0 && conf.endBandM > 0 &&
    conf.undersideBandM > 0 && conf.endRetractM >= 0 &&
    conf.hingeRetractM >= 0 && conf.depthLiftM >= 0)) {
    throw new Error('Invalid P3 corner geometry repair parameters')
  }

  // Do not mutate the shared GLTF loader cache or the original GPU buffers.
  const result = geometry.clone()
  const position = result.getAttribute('position')
  let modified = 0
  let selected = 0
  let maxDisplacementM = 0
  const maxAllowed = Math.hypot(
    conf.endRetractM, conf.hingeRetractM, conf.depthLiftM
  )
  for (let i = 0; i < source.count; i++) {
    const x = source.getX(i)
    const y = source.getY(i)
    const z = source.getZ(i)
    // Use the common physical end/corner/underside of the authored cover,
    // never per-triangle indices (which Meshopt may reorder).
    const hinge = 1 - smoothstep(((x - minX) * scale) / conf.hingeBandM)
    const end = 1 - smoothstep(((maxZ - z) * scale) / conf.endBandM)
    const underside = 1 - smoothstep(((y - cornerMinY) * scale) / conf.undersideBandM)
    const weight = hinge * end * underside
    if (weight <= 1e-6) continue
    selected++
    const dx = conf.hingeRetractM * weight / scale
    const dy = conf.depthLiftM * weight / scale
    const dz = -conf.endRetractM * weight / scale
    const displacementM = Math.hypot(dx, dy, dz) * scale
    if (displacementM < 1e-7) continue
    position.setXYZ(i, x + dx, y + dy, z + dz)
    modified++
    maxDisplacementM = Math.max(maxDisplacementM, displacementM)
  }
  if (maxDisplacementM > maxAllowed + 1e-8) {
    throw new Error('P3 rear corner deformation exceeded physical safety bound')
  }
  if (!modified) {
    result.dispose()
    return { geometry, modified: 0, selected, candidateXZ, maxDisplacementMm: 0, cornerMinY }
  }
  position.needsUpdate = true
  result.computeBoundingBox()
  result.computeBoundingSphere()
  return {
    geometry: result,
    modified,
    selected,
    candidateXZ,
    cornerMinY,
    total: source.count,
    maxDisplacementMm: Math.round(maxDisplacementM * 1e5) / 100,
    boundsLocal: {
      minX, globalMinY: bounds.min.y, maxZ,
    },
  }
}

export function sculptRearScene(root) {
  let touched = 0, total = 0, selected = 0, candidateXZ = 0, touchedMeshes = 0
  let maxDisplacementMm = 0
  root.traverse(child => {
    if (!child.isMesh || !child.geometry?.getAttribute('position')) return
    const repair = sculptBackCornerGeometry(child.geometry)
    total += child.geometry.getAttribute('position').count
    selected += repair.selected
    candidateXZ += repair.candidateXZ || 0
    if (repair.modified > 0) {
      child.geometry = repair.geometry
      touched += repair.modified
      touchedMeshes++
      maxDisplacementMm = Math.max(maxDisplacementMm, repair.maxDisplacementMm)
    }
  })
  return { modified: touched, selected, candidateXZ, total, touchedMeshes, maxDisplacementMm }
}
