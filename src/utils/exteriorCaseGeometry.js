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

/**
 * P15 opt-in: the P8 10mm substrate formed a heavy dark plinth while its
 * ornamental fixtures were floating ~5.9mm beyond the leather face.
 * The slimmer 6mm board puts its exterior at y=-11.5mm, only 0.5mm behind
 * the EXISTING P8/P9 metalwork's y=-12mm seating plane.
 * Both wing roots, horizontal cover dimensions and all GLB artwork remain.
 */
export const REGISTERED_SHELL_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior' &&
  new URLSearchParams(window.location.search).get('shellPass') === 'registered'

export const REGISTERED_SHELL = Object.freeze({
  thickness:0.006,
  bevel:0.0016,
  centreY:-0.0085,
  exteriorFaceY:-0.0115,
  metalSeatY:EXTERIOR_CASE.surfaceY,
})

export const COMPACT_SHELL_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior' &&
  new URLSearchParams(window.location.search).get('shellPass') === 'compact'

// Keep the P8 leather EXTERIOR surface at exactly -6.1mm so the important
// central GLB relief stays in front. Remove 4mm ONLY from the inner wall,
// where P14 found excess dark casing. Unlike P15, do not push the board
// down into the desk and over the original celestial sculpture.
export const COMPACT_SHELL = Object.freeze({
  thickness:0.006,
  bevel:0.0016,
  centreY:-0.0031,
  exteriorFaceY:-0.0061,
})

export const exteriorShellMeshPositionY = () =>
  COMPACT_SHELL_PASS ? COMPACT_SHELL.centreY :
  REGISTERED_SHELL_PASS ? REGISTERED_SHELL.centreY : -0.0011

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
    width:p.width,length:p.length,
    thickness:COMPACT_SHELL_PASS ? COMPACT_SHELL.thickness :
      REGISTERED_SHELL_PASS ? REGISTERED_SHELL.thickness : p.thickness,
    radius:p.radius,
    bevel:COMPACT_SHELL_PASS ? COMPACT_SHELL.bevel :
      REGISTERED_SHELL_PASS ? REGISTERED_SHELL.bevel : p.bevel,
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

// Real raised metal engraving on the bronze L-protectors. Each arm carries
// a fine continuous scroll, physically standing proud of the beveled plate.
// No normal-map-only fake relief, and no path through the central medallion.
export function makeGuardEngraving(xSign,zSign,arm) {
  if(![-1,1].includes(xSign)||![-1,1].includes(zSign)||
    !['horizontal','vertical'].includes(arm))
    throw Error('Invalid forged corner engraving')
  const p=EXTERIOR_CASE
  const samples=arm==='horizontal' ? [
    [.010,.0055],[.019,.005],[.034,.0045],[.046,.005],
    [.043,.0075],[.032,.0085],[.025,.0105]
  ] : [
    [.0055,.010],[.005,.019],[.0045,.034],[.005,.046],
    [.0075,.043],[.0085,.032],[.0105,.025]
  ]
  const path=new THREE.CatmullRomCurve3(samples.map(([u,v])=>new THREE.Vector3(
    xSign*(p.width/2-u),
    p.surfaceY-p.cornerThickness-0.00048,
    zSign*(p.length/2-v)
  )),false,'centripetal')
  const g=new THREE.TubeGeometry(path,40,.00044,6,false)
  g.name='P9RaisedCornerGoldEngraving'
  return g
}

// Side-mounted gold cap line halfway through the actual leather board's
// thickness: breaks the previous heavy black horizontal "plinth" illusion.
export function makeEndgrainGoldInlay(endSign) {
  if(![-1,1].includes(endSign))throw Error('Invalid endgrain sign')
  const p=EXTERIOR_CASE
  const z=endSign*(p.length/2+0.00020)
  const y=-0.001
  const left=new THREE.Vector3(-p.width/2+0.015,y,z)
  const right=new THREE.Vector3(p.width/2-0.015,y,z)
  const g=new THREE.TubeGeometry(new THREE.LineCurve3(left,right),88,.00072,6,false)
  g.name='P9VisibleGildedLeatherEndgrain'
  return g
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
    engravings:[-1,1].flatMap(x=>[-1,1].flatMap(z=>[
      makeGuardEngraving(x,z,'horizontal'),
      makeGuardEngraving(x,z,'vertical')
    ])),
    endgrain:[makeEndgrainGoldInlay(-1),makeEndgrainGoldInlay(1)],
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
