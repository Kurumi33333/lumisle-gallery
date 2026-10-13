import * as THREE from 'three'
import { EXTERIOR_CASE } from './exteriorCaseGeometry.js'

/**
 * P11 / Atelier metalwork.
 *
 * Replaces the visual "dots and disconnected twigs" on P10 with two joined,
 * physically raised gold rails and long S-shaped scrolls per edge. Leafwork is
 * extruded with actual thickness, not a gold texture. A continuous bronze
 * endcap strip covers each book-board end grain without hiding page surfaces.
 *
 * The authored medallion, cover joints and 32-bone page flip do not change.
 * Every geometry is static and constructed once per book, never each frame.
 */
export const ATELIER_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior' &&
  new URLSearchParams(window.location.search).get('finishPass') === 'atelier'

export const ATELIER_PROFILE = Object.freeze({
  outerX: 0.112,
  innerX: 0.096,
  endZ: 0.140,
  metalY: -0.0100,
  railRadius: 0.00105,
  innerRailRadius: 0.00052,
  scrollRadius: 0.00065,
  leafRelief: 0.00085,
  bandWidth: EXTERIOR_CASE.width - 0.028,
  bandThickness: 0.0022,
  bandDepth: 0.0027,
})

const makeTube = (points, radius, segments=72, closed=false) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points, closed, 'centripetal'),
    segments, radius, 7, closed
  )

export function makeAtelierRail(side,inner=false) {
  if(![-1,1].includes(side))throw Error('P11 mirrored side required')
  const p=ATELIER_PROFILE
  const pts=[]
  for(let i=0;i<=64;i++){
    const t=i/64
    const z=p.endZ*(2*t-1)
    const x=(inner?p.innerX:p.outerX) + (inner?.00065:.001)*Math.sin(t*Math.PI*4)
    pts.push(new THREE.Vector3(side*x,p.metalY,z))
  }
  const g=makeTube(pts,inner?p.innerRailRadius:p.railRadius,128)
  g.name=inner?'P11ContinuousInnerBead':'P11ContinuousOuterBead'
  return g
}

/** One symmetrical S-curved chased filigree flourish connecting both rails. */
export function makeAtelierScroll(side,zCentre,flip=1) {
  if(![-1,1].includes(side)||![-1,1].includes(flip))
    throw Error('P11 scroll signs invalid')
  const p=ATELIER_PROFILE
  const pts=[]
  const offsets=[
    [p.outerX, -0.019],
    [0.108,-0.016],[0.103,-0.012],[0.099,-0.006],
    [0.098,0.001],[0.101,0.007],[0.107,0.011],
    [0.106,0.016],[0.099,0.018],[p.innerX,0.013],
  ]
  for(const [x,z] of offsets){
    pts.push(new THREE.Vector3(side*x,p.metalY-0.00048,zCentre+flip*z))
  }
  const g=makeTube(pts,p.scrollRadius,60)
  g.name='P11InterlockedForgedScroll'
  return g
}

/** Long raised tapered cast leaf: true volume on the leather. */
export function makeAtelierLeaf(side,zCentre,flip=1) {
  if(![-1,1].includes(side)||![-1,1].includes(flip))
    throw Error('P11 leaf signs invalid')
  const p=ATELIER_PROFILE
  // Shape is authored in XY then mapped into the XZ cover plane.
  const shape=new THREE.Shape()
  shape.moveTo(0,0)
  shape.quadraticCurveTo(0.0030,0.0045,0.0019,0.010)
  shape.quadraticCurveTo(0.0008,0.0138,0,0.015)
  shape.quadraticCurveTo(-0.0014,0.011,-0.003,0.005)
  shape.quadraticCurveTo(-0.0012,0.001,0,0)
  const g=new THREE.ExtrudeGeometry(shape,{
    depth:p.leafRelief,steps:1,bevelEnabled:true,
    bevelSize:0.00022,bevelThickness:0.00018,bevelSegments:2,
    curveSegments:8,
  })
  // Rotate into the cover plane with extrusion depth toward negative Y,
  // OUT of the closed cover: real raised brass instead of buried geometry.
  g.rotateX(Math.PI/2)
  // Rotations preserve winding/front-face orientation. A previous mirrored
  // scale had a negative determinant on half the leaves, causing one-sided
  // gold leafwork to disappear under Three's backface culling.
  if(flip===-1)g.rotateY(Math.PI)
  g.translate(side*0.100,p.metalY-0.0002,zCentre+flip*0.003)
  g.computeVertexNormals()
  g.name='P11SolidChasedLaurelLeaf'
  return g
}

/** A restrained bezel with raised central boss, no detached dots. */
export function makeAtelierRosette(side,z) {
  if(![-1,1].includes(side))throw Error('P11 rosette side invalid')
  const p=ATELIER_PROFILE
  const ring=new THREE.TorusGeometry(.00315,.0009,8,32)
  ring.rotateX(Math.PI/2)
  ring.translate(side*0.104,p.metalY-0.0007,z)
  ring.name='P11JoinedBronzeRosette'
  return ring
}

/**
 * The old closed state exposed two heavy black rectangular sidewalls.
 * Add real 2.2mm bronze terminal rims ON the 3D book-end face, not a flat
 * image/decal. Their position is within the 348mm-long casing envelope.
 */
export function makeAtelierEndgrain(endSign) {
  if(![-1,1].includes(endSign))throw Error('P11 endgrain sign invalid')
  const p=ATELIER_PROFILE
  const g=new THREE.BoxGeometry(p.bandWidth,p.bandThickness,p.bandDepth,1,1,1)
  g.translate(0,-0.0012,endSign*(EXTERIOR_CASE.length/2+0.0003))
  g.name='P11SolidGoldEndgrainFerrule'
  return g
}

export function makeAtelierFiligree() {
  const rails=[],twigs=[],rosettes=[],leaves=[]
  for(const side of [-1,1]){
    rails.push(makeAtelierRail(side,false))
    rails.push(makeAtelierRail(side,true))
    for(const [i,z] of [-.099,-.050,0,.050,.099].entries()){
      const flip=i%2===0?1:-1
      twigs.push(makeAtelierScroll(side,z,flip))
      leaves.push(makeAtelierLeaf(side,z,flip))
      leaves.push(makeAtelierLeaf(side,z,-flip))
    }
    for(const z of [-.126,0,.126])
      rosettes.push(makeAtelierRosette(side,z))
  }
  return {
    rails,twigs,rosettes,leaves,
    endgrain:[makeAtelierEndgrain(-1),makeAtelierEndgrain(1)],
  }
}
