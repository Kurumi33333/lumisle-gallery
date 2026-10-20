/**
 * Non-destructive replacement of the old full-width sculpt's corner/edge band.
 *
 * P7 proved a board UNDER the intact authored front/back GLB is visually
 * invisible. P8 retains the valuable central gold celestial relief but clears
 * only its FOUR corner protectors so an ACTUAL replacement frame and four
 * individually modeled metal guards can be seen.
 *
 * A clone of each decoded, indexed GLB BufferGeometry is used. Its normalized
 * Int16 attributes (Meshopt/KHR_mesh_quantization) are read with getX/getZ,
 * NEVER directly from their raw int16 array. All other attributes, images,
 * authored GLBs, animations and external loaders are left untouched.
 */
export const EXTERIOR_CUT_PROFILE=Object.freeze({
  sideFraction:0.17,
  endFraction:0.16,
  minAffectedFaces:5000,
  maxAffectedFraction:0.40,
})

export function carveAuthoredCoverGeometry(geometry,options={}) {
  const conf={...EXTERIOR_CUT_PROFILE,...options}
  // P10 clears the formerly broken long-edge metal only when the replacement
  // side filigree is also mounted. Preserve the central relief and top/bottom.
  if(conf.clearSideBands)conf.maxAffectedFraction=0.78
  if(conf.clearEndBands>0)conf.maxAffectedFraction=Math.max(conf.maxAffectedFraction,0.9)
  const positions=geometry?.getAttribute?.('position')
  const srcIndex=geometry?.index
  if(!positions||!srcIndex||srcIndex.count%3!==0)
    throw new Error('P8 expects a decoded indexed sculpt with position')
  if(!(conf.sideFraction>0&&conf.sideFraction<.35&&
    conf.endFraction>0&&conf.endFraction<.35&&
    conf.minAffectedFaces>=0&&conf.maxAffectedFraction>0&&conf.maxAffectedFraction<1))
    throw new Error('P8 invalid original-sculpt clearance zone')
  const bounds=geometry.boundingBox || (geometry.computeBoundingBox(),geometry.boundingBox)
  const rx=bounds.max.x-bounds.min.x
  const rz=bounds.max.z-bounds.min.z
  const xmin=bounds.min.x+conf.sideFraction*rx
  const xmax=bounds.max.x-conf.sideFraction*rx
  const zmin=bounds.min.z+conf.endFraction*rz
  const zmax=bounds.max.z-conf.endFraction*rz
  // Authored end rails poke through the replacement leather shell as dark
  // rods on the open spread; cut the whole end strip, not just the corners.
  const zlo=bounds.min.z+(conf.clearEndBands||0)*rz
  const zhi=bounds.max.z-(conf.clearEndBands||0)*rz
  // Safety: coarse GLB extents must not have been normalized away by a loader.
  if(!(rx>.01&&rz>.01))throw Error('P8 sculpt has unexpected degenerate bounds')
  const clone=geometry.clone()
  const dst=clone.index
  const vertexIndex=new Uint32Array(3)
  let affected=0
  for(let i=0;i<srcIndex.count;i+=3){
    let preserve=true
    for(let j=0;j<3;j++){
      const id=srcIndex.getX(i+j)
      vertexIndex[j]=id
      const x=positions.getX(id),z=positions.getZ(id)
      // Four CORNERS, not the union of entire outer side and end strips.
      // The original 55% perimeter trim erased nearly all authored tooling.
      // This intersection retains the continuous patinated leather and
      // side filigree while freeing space for the new physical brass guards.
      if(conf.clearEndBands>0&&(z<zlo||z>zhi)){preserve=false;break}
      const atSide=x<xmin||x>xmax
      const atEnd=z<zmin||z>zmax
      if(atSide && (conf.clearSideBands || atEnd)){
        preserve=false
        break
      }
    }
    if(preserve)continue
    const pivot=vertexIndex[0]
    dst.setX(i,pivot);dst.setX(i+1,pivot);dst.setX(i+2,pivot)
    affected++
  }
  const faces=srcIndex.count/3
  if(affected<conf.minAffectedFaces||affected/faces>conf.maxAffectedFraction){
    clone.dispose()
    throw new Error('P8 perimeter trimming fails safety limits: '+affected+'/'+faces)
  }
  dst.needsUpdate=true
  return {
    geometry:clone,removed:affected,faces,
    fraction:affected/faces,
    preservedFaces:faces-affected,
    decodedBounds:{
      x:[bounds.min.x,bounds.max.x],
      z:[bounds.min.z,bounds.max.z],
    }
  }
}

export function carveAuthoredCoverScene(root,label,options={}) {
  const report={label,meshes:0,removed:0,faces:0}
  root.traverse(node=>{
    if(!node.isMesh||!node.geometry?.index)return
    const r=carveAuthoredCoverGeometry(node.geometry,options)
    node.geometry=r.geometry
    report.meshes++
    report.removed+=r.removed
    report.faces+=r.faces
    report.decodedBounds=r.decodedBounds
  })
  if(report.meshes!==1||report.removed<5000)
    throw new Error('P8 original cover GLB topology changed: '+label)
  report.preserved=report.faces-report.removed
  report.fraction=report.removed/report.faces
  return report
}
