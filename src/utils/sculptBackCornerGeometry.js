/**
 * P3 lower binding-side corner: non-destructive real vertex-level sculpt.
 *
 * In contrast to moving the entire rear board or masking faces, this reshapes
 * only the excess rear hardware at the binding-side, lower lengthwise corner.
 * x is across cover (hinge at x=min), z runs along its length (positive end).
 * Authored GLB, face indices, material IDs, normals and photo rig are intact.
 *
 * The first pass is opt-in (?cornerFit=mesh) for screenshot A/B; it is NOT
 * enabled by default before visual approval.
 */
export function sculptBackCornerGeometry(geometry, {
  endRetract = 0.012,
  hingeRetract = 0.005,
  depthLift = 0.003,
} = {}) {
  const original = geometry.getAttribute('position')
  if (!original || original.count < 4) return { geometry, modified: 0, selected: 0 }
  const box = geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox)
  const lowX = box.min.x, highZ = box.max.z
  const clone = geometry.clone()
  const pos = clone.getAttribute('position')
  let modified = 0, selected = 0
  const smoother = (v) => { const t = Math.min(1, Math.max(0, v)); return t*t*(3-2*t) }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    // Only 70mm of rear hinge-side width, outermost 75mm of cover length.
    const hinge = 1 - smoother((x-lowX)/0.105)
    const end = smoother((z-(highZ-0.115))/0.115)
    // Rear exposed metal is at the lower face of the rear GLB.
    const underside = 1 - smoother((y-box.min.y)/0.055)
    const strength = hinge*end*underside
    if (strength < 0.001) continue
    selected++
    const dx = hingeRetract*strength
    const dz = -endRetract*strength
    const dy = depthLift*strength
    pos.setXYZ(i,x+dx,y+dy,z+dz)
    modified++
  }
  pos.needsUpdate = true
  clone.computeBoundingBox()
  clone.computeBoundingSphere()
  return {geometry:clone, modified, selected}
}

export function sculptRearScene(root) {
  let touched=0, total=0
  root.traverse(child=>{
    if (!child.isMesh || !child.geometry?.getAttribute('position')) return
    const result=sculptBackCornerGeometry(child.geometry)
    total += child.geometry.getAttribute('position').count
    if (result.modified) {
      child.geometry=result.geometry
      touched+=result.modified
    }
  })
  return {modified:touched,total}
}
