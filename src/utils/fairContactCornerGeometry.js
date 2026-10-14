import * as THREE from 'three'
/**
 * Closed-book P3 corner contact experiment. The offending pixels raycast to
 * the BACK cover's actual gold face (local z≈0.46, y≈0) and the SPINE's gold
 * tip (z≈0.46, x≈-0.08, y≈-0.03). The earlier minY-only rear warp touched
 * thousands of unrelated vertices and left the photographed overhang intact.
 *
 * This is an *asset-space* fairing of BOTH authored solid meshes. No clipping,
 * discarded faces, synthetic cover overlays or animation pivot changes.
 * It is opt-in via ?cornerFit=contact until identical-pose visual QA passes.
 * Geometry is cloned, so the original glTF cache remains untouched.
 */
const smooth = t=>{
  const v=Math.max(0,Math.min(1,t))
  return v*v*(3-2*v)
}
// GLTF child mesh coordinates have an additional imported node transform.
// Do not substitute the authored cover's local/world coordinates here.
const CONFIG=Object.freeze({
  back: Object.freeze({
    // Actual decoded GLB MESH-LOCAL rays: (-.71668,.03516,.99351)
    // and (-.58518,.03905,.99758), NOT world/raw-cover coordinates.
    xCenter:-0.65,yCenter:0.012,xRadius:0.29,yRadius:0.18,
    zStart:0.690,zEnd:1.012,
    moveX:0.018,moveY:0.015,moveZ:-0.100,
  }),
  spine: Object.freeze({
    // Actual decoded GLB MESH-LOCAL rays: (-.05436,-.07027,.9991)
    // and (.0695,-.25653,.91511). These are the dangling parts.
    xCenter:-0.01,yCenter:-0.14,xRadius:0.24,yRadius:0.27,
    zStart:0.690,zEnd:1.012,
    moveX:0.019,moveY:0.018,moveZ:-0.103,
  }),
})
export const P3_CONTACT_CONFIG=CONFIG

export function fairPhysicalContactCorner(geometry,part) {
  if (!CONFIG[part]) throw Error('Unknown P3 contact part')
  const p=geometry?.getAttribute?.('position')
  if(!p)return {geometry,modified:0,maxShiftMm:0}
  const cfg=CONFIG[part]
  const clone=geometry.clone()
  // Critical: Meshopt-loaded GLBs use NORMALIZED Int16 positions. Three's
  // BufferAttribute.setXYZ writes directly to that integer array; passing a
  // decoded float silently truncates it to zero and shreds the brass relief.
  // Dequantize the cloned POSITION stream before ANY floating-point sculpt.
  // UVs, index topology, original geometry and materials are not touched.
  const floatPositions=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    floatPositions[i*3]=p.getX(i)
    floatPositions[i*3+1]=p.getY(i)
    floatPositions[i*3+2]=p.getZ(i)
  }
  clone.setAttribute('position',new THREE.Float32BufferAttribute(floatPositions,3))
  const dst=clone.getAttribute('position')
  let modified=0,maxShift=0,tipCount=0
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(z<cfg.zStart)continue
    const tip=smooth((z-cfg.zStart)/(cfg.zEnd-cfg.zStart))
    const xWeight=1-smooth(Math.abs(x-cfg.xCenter)/cfg.xRadius)
    const yWeight=1-smooth(Math.abs(y-cfg.yCenter)/cfg.yRadius)
    const w=tip*xWeight*yWeight
    if(w<=1e-6)continue
    tipCount++
    const dx=cfg.moveX*w,dy=cfg.moveY*w,dz=cfg.moveZ*w
    if(Math.hypot(dx,dy,dz)*.3556<0.00005)continue
    dst.setXYZ(i,x+dx,y+dy,z+dz)
    maxShift=Math.max(maxShift,Math.hypot(dx,dy,dz)*.3556)
    modified++
  }
  if(!modified){clone.dispose();return {geometry,modified:0,maxShiftMm:0,tipCount}}
  dst.needsUpdate=true
  clone.computeBoundingBox()
  clone.computeBoundingSphere()
  return {
    geometry:clone,modified,tipCount,
    maxShiftMm:Math.round(maxShift*1e5)/100,
    total:p.count,
  }
}
export function fairContactScene(scene,part){
  const stats={part,modified:0,total:0,tipCount:0,maxShiftMm:0}
  scene.traverse(o=>{
    if(!o.isMesh||!o.geometry?.getAttribute('position'))return
    const r=fairPhysicalContactCorner(o.geometry,part)
    stats.total+=o.geometry.getAttribute('position').count
    stats.modified+=r.modified
    stats.tipCount+=r.tipCount||0
    stats.maxShiftMm=Math.max(stats.maxShiftMm,r.maxShiftMm)
    if(r.modified)o.geometry=r.geometry
  })
  return stats
}
