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
const CONFIG=Object.freeze({
  back: Object.freeze({
    xCenter:0.0, yCenter:0.0, xRadius:0.19,yRadius:0.14,
    zStart:0.245,zEnd:0.465,
    moveX:0.008,moveY:0.009,moveZ:-0.090,
  }),
  spine: Object.freeze({
    xCenter:-0.067,yCenter:-0.030,xRadius:0.17,yRadius:0.15,
    zStart:0.245,zEnd:0.465,
    moveX:0.011,moveY:0.012,moveZ:-0.076,
  }),
})
export const P3_CONTACT_CONFIG=CONFIG

export function fairPhysicalContactCorner(geometry,part) {
  if (!CONFIG[part]) throw Error('Unknown P3 contact part')
  const p=geometry?.getAttribute?.('position')
  if(!p)return {geometry,modified:0,maxShiftMm:0}
  const cfg=CONFIG[part]
  const clone=geometry.clone()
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
