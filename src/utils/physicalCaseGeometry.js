import * as THREE from 'three'
import { COVER_THICKNESS, PAGE_WIDTH, PAGE_LENGTH } from './boundPageMath.js'

/**
 * Physical casing V1. Both boards are real bevelled solids. The original
 * authored front/back/spine GLBs remain ABOVE this leather substrate:
 * they supply all gold sculpture, paint, patina and corner hardware.
 *
 * Coordinate system: book hinge at x=0, long direction=z, page normal=y.
 * Geometry is centered at the board origin; the caller positions the right
 * board +COVER_W/2, left board -COVER_W/2 on its existing animated wing.
 * No pivot/skin/album UV changes, no per-frame mesh generation.
 */
export const CASE_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'physical'

export const CASE_PROFILE = Object.freeze({
  width: 0.246,
  length: 0.322,
  thickness: COVER_THICKNESS,
  cornerRadius: 0.012,
  edgeBevel: 0.0012,
  // Keep stitching inside the sculpted perimeter rather than duplicating
  // the gilded corner hardware of the original art assets.
  weltInset: 0.007,
  weltRadius: 0.00028,
  linerWidth: PAGE_WIDTH + 0.012,
  linerLength: PAGE_LENGTH + 0.012,
  linerThickness: 0.002,
})

export function roundedCoverShape(width, length, radius) {
  if (!(width > 2 * radius && length > 2 * radius && radius > 0)) {
    throw new Error('Case board dimensions cannot form rounded corners')
  }
  const x=width/2, z=length/2, r=radius
  const s=new THREE.Shape()
  s.moveTo(-x+r,-z)
  s.lineTo(x-r,-z)
  s.quadraticCurveTo(x,-z,x,-z+r)
  s.lineTo(x,z-r)
  s.quadraticCurveTo(x,z,x-r,z)
  s.lineTo(-x+r,z)
  s.quadraticCurveTo(-x,z,-x,z-r)
  s.lineTo(-x,-z+r)
  s.quadraticCurveTo(-x,-z,-x+r,-z)
  s.closePath()
  return s
}

export function makePhysicalCaseBoard({
  width=CASE_PROFILE.width,
  length=CASE_PROFILE.length,
  thickness=CASE_PROFILE.thickness,
  radius=CASE_PROFILE.cornerRadius,
  bevel=CASE_PROFILE.edgeBevel,
}={}) {
  if (!(thickness > 2*bevel && bevel > 0 && radius > bevel)) {
    throw new Error('Case board bevel must fit the actual cover thickness')
  }
  // THREE's bevel expands both outline and extrusion. Shrink the initial
  // profile so the final physical envelope is exactly width x length x depth.
  const shape=roundedCoverShape(width-2*bevel,length-2*bevel,radius-bevel)
  const depth=thickness-2*bevel
  const geo=new THREE.ExtrudeGeometry(shape,{
    depth,steps:1,curveSegments:8,
    bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,
  })
  geo.rotateX(-Math.PI/2)
  geo.translate(0,-depth/2,0)
  geo.computeBoundingBox()
  geo.computeVertexNormals()
  geo.name='PhysicalHeirloomCoverBoard'
  return geo
}

export function makePhysicalLiner() {
  return makePhysicalCaseBoard({
    width:CASE_PROFILE.linerWidth,
    length:CASE_PROFILE.linerLength,
    thickness:CASE_PROFILE.linerThickness,
    radius:0.008,
    bevel:0.00025,
  })
}

export function makeCaseWelt() {
  const {width,length,cornerRadius,weltInset,thickness,weltRadius}=CASE_PROFILE
  const contour=roundedCoverShape(
    width-2*weltInset,length-2*weltInset,cornerRadius-weltInset/2
  )
  // Remain above the leather inner face, but below the album page stack.
  const y=thickness/2+weltRadius*0.55
  const points=contour.getPoints(7).map(p=>new THREE.Vector3(p.x,y,-p.y))
  // Curve does not need the duplicated closing point.
  if(points[0].distanceTo(points[points.length-1])<1e-7)points.pop()
  const centerline=new THREE.CatmullRomCurve3(points,true,'centripetal')
  const geo=new THREE.TubeGeometry(centerline,144,weltRadius,5,true)
  geo.name='InsetLeatherWelt'
  return geo
}

export function makeCaseAssembly() {
  return {
    board:makePhysicalCaseBoard(),
    liner:makePhysicalLiner(),
    welt:makeCaseWelt(),
  }
}
