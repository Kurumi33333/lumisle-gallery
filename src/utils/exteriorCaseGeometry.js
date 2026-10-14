import * as THREE from 'three'
import { makePhysicalCaseBoard, roundedCoverShape } from './physicalCaseGeometry.js'

/**
 * P8: genuinely visible antique leather/bronze exterior, NOT a hidden liner.
 *
 * The large hand-authored astrolabe/central gold medallion is preserved.
 * Exterior border and terminal ornaments are replaced by standalone beveled
 * geometry, mounted rigidly on the original moving book wings. No rig/UV edit.
 *
 * All dimensions are world metres in the album's existing Three scene.
 * +x is away from the hinge on the back wing; mirrored on the front wing.
 * Exterior is the NEGATIVE-Y face of both wings (front rotates to the top when
 * closed). Inboard +Y remains clear for the original animated photo paper.
 */
export const EXTERIOR_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior'

export const EXTERIOR_CASE = Object.freeze({
  width: 0.280,       // outer silhouette, wider than the original sculpt
  length: 0.348,      // substantial exposed fore-edge and endcaps
  thickness: 0.010,
  radius: 0.016,
  bevel: 0.0022,
  centerFromHinge: 0.108,
  surfaceY: -0.012,  // exterior brass tooling and protectors
  cornerThickness: 0.0026,
  guardLength: 0.055,
  guardWidth: 0.012,
  rimInset: 0.0048,
  innerFrameInset: 0.017,
})

const v3 = (p, y=0) => new THREE.Vector3(p.x, y, -p.y)

function contourTube(width,length,radius,y,tubeRadius,segments=144) {
  const pts=roundedCoverShape(width,length,radius).getPoints(10)
    .map(p=>v3(p,y))
  if(pts[0].distanceTo(pts[pts.length-1])<1e-7)pts.pop()
  const line=new THREE.CatmullRomCurve3(pts,true,'centripetal')
  return new THREE.TubeGeometry(line,segments,tubeRadius,6,true)
}

export function makeExteriorShell() {
  const p=EXTERIOR_CASE
  const g=makePhysicalCaseBoard({
    width:p.width,length:p.length,thickness:p.thickness,
    radius:p.radius,bevel:p.bevel,
  })
  g.name='P8VisibleHeirloomLeatherShell'
  return g
}

export function makeExteriorMetalRims() {
  const p=EXTERIOR_CASE
  const outer=contourTube(
    p.width-2*p.rimInset,p.length-2*p.rimInset,
    p.radius-p.rimInset,p.surfaceY+0.0004,0.00105
  )
  outer.name='P8RaisedOuterBrassRail'
  const inner=contourTube(
    p.width-2*p.innerFrameInset,p.length-2*p.innerFrameInset,
    p.radius-p.innerFrameInset/2,p.surfaceY+0.0006,0.00043
  )
  inner.name='P8InnerFineGoldRule'
  return {outer,inner}
}

// Shape points in physical x,z; the Three extrusion axis rotates into -Y.
// A terminal guard is a solid, raised L-shaped bronze fitting with an angular
// sculpted inner shoulder, not a gold texture or intersecting flat strips.
export function makeSolidCornerGuard(xSign,zSign) {
  if(![-1,1].includes(xSign)||![-1,1].includes(zSign))
    throw new Error('Case corner signs must be +-1')
  const p=EXTERIOR_CASE
  const x0=xSign*p.width/2
  const z0=zSign*p.length/2
  const corners=[
    [0,0],[0.055,0],[0.055,0.0085],[0.032,0.009],
    [0.023,0.014],[0.015,0.024],[0.010,0.035],
    [0.010,0.055],[0,0.055]
  ]
  const shape=new THREE.Shape()
  corners.forEach(([u,v],i)=>{
    const x=x0-xSign*u
    const z=z0-zSign*v
    if(i===0)shape.moveTo(x,-z)
    else shape.lineTo(x,-z)
  })
  shape.closePath()
  const g=new THREE.ExtrudeGeometry(shape,{
    depth:p.cornerThickness-0.0008,
    bevelEnabled:true,bevelSegments:3,steps:1,
    bevelSize:0.00065,bevelThickness:0.0004,
    curveSegments:7,
  })
  g.rotateX(-Math.PI/2)
  // After rotation, the extrusion occupies negative Y and its raised face
  // points outward, towards the viewer when the book is closed.
  g.translate(0,p.surfaceY,0)
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.name=`P8BronzeCornerGuard_${xSign}_${zSign}`
  return g
}

// Two visible fastening bosses on each corner, seated into the actual guard.
// They cast highlights in raking light independently of gold PBR textures.
export function makeCornerRivets() {
  const p=EXTERIOR_CASE
  const geo=new THREE.SphereGeometry(0.0017,12,8)
  geo.scale(1,0.58,1)
  return geo
}

export function makeExteriorCaseGeometry() {
  return {
    shell:makeExteriorShell(),
    ...makeExteriorMetalRims(),
    guards:[
      makeSolidCornerGuard(-1,-1),makeSolidCornerGuard(-1,1),
      makeSolidCornerGuard(1,-1),makeSolidCornerGuard(1,1)
    ],
    rivet:makeCornerRivets(),
  }
}

export const RIVET_SEATS = Object.freeze([
  Object.freeze([0.036,0.0065]),
  Object.freeze([0.0065,0.036]),
])

export function guardRivetPosition(xSign,zSign,insetX,insetZ) {
  const p=EXTERIOR_CASE
  return [
    xSign*(p.width/2-insetX),
    p.surfaceY-p.cornerThickness-0.0004,
    zSign*(p.length/2-insetZ)
  ]
}
