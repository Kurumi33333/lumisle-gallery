/**
 * Closed P3 lower left hardware repair (QA-accepted candidate).
 *
 * A Blender-authored spine ends in a second, dangling metal ornament layer.
 * Physical trim uses the decoded *local* Meshopt vertex coordinates to remove
 * triangles exclusively from the bottom/end of the CLOSED SPINE, never the
 * front cover, rear cover, page rig or photo UVs.
 *
 * Compared in eight identical WebGL A/B renders: z >= 0.88 and avg y < 0
 * preserved the upper brass ferrule and removed the lower exposed curl.
 * Changes only the index data of a clone; the source GLB stays immutable.
 */
export const SPINE_TIP_TRIM = Object.freeze({
  zThreshold: 0.88,
  yThreshold: 0,
  minRemoved: 1000,
  maxFraction: 0.06,
})

export function trimSpineTerminalGeometry(geometry, options = {}) {
  const src = geometry?.index
  const pos = geometry?.getAttribute?.('position')
  if (!src || !pos || src.count % 3 !== 0) {
    throw new Error('P3 spine trim requires an indexed triangle mesh')
  }
  const conf = {...SPINE_TIP_TRIM,...options}
  if (!Number.isFinite(conf.zThreshold) || !Number.isFinite(conf.yThreshold)) {
    throw new Error('P3 invalid spine trim bounds')
  }
  const out = geometry.clone()
  const indices = out.index.array
  let removed = 0
  for (let i = 0; i < src.count; i += 3) {
    const a = src.getX(i), b = src.getX(i+1), c = src.getX(i+2)
    // BufferAttribute.get* is essential: position array is normalized Int16
    // in our Meshopt build, not directly-readable authored float geometry.
    const z = Math.max(pos.getZ(a),pos.getZ(b),pos.getZ(c))
    const y = (pos.getY(a)+pos.getY(b)+pos.getY(c))/3
    if (z <= conf.zThreshold || y >= conf.yThreshold) continue
    indices[i+1] = a
    indices[i+2] = a
    removed++
  }
  if (removed < conf.minRemoved || removed > conf.maxFraction * src.count/3) {
    out.dispose()
    throw new Error('P3 trim safety bounds rejected '+removed+' triangles')
  }
  out.index.needsUpdate = true
  return {geometry:out, removed, totalFaces:src.count/3}
}

export function trimSpineTerminalScene(root) {
  let meshes = 0, removed = 0, faces = 0
  root.traverse(o => {
    if (!o.isMesh || !o.geometry?.index) return
    // Only exactly the authored spine mesh should be modified.
    if (o.name !== 'Grimoire_Clean_Spine') return
    const result = trimSpineTerminalGeometry(o.geometry)
    o.geometry = result.geometry
    removed += result.removed
    faces += result.totalFaces
    meshes++
  })
  if (meshes !== 1) throw new Error('P3 spine topology unexpectedly changed')
  return {meshes,removed,faces}
}
