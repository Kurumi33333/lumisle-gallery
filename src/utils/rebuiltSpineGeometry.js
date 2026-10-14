import * as THREE from 'three'

/**
 * P9: physical replacement for the authored CLOSED spine only.
 *
 * Historic spine GLB retained in normal/P7 variants, but its ornate lower
 * metal curl keeps protruding even after removing 7,182 triangles. P9 does
 * not mask that failure with an overlapping second shell: it REPLACES the
 * invisible-to-pages closed-spine artwork with one continuous elliptical
 * leather spine + independent ferrules / tooling. Same existing visibility
 * handoff at coverEase=.15, with zero changes to the open book hinge/rig.
 *
 * Coordinates live inside <ClosedSpine>, parent already at Y=+4mm.
 * This spine is 346mm long, centered left of both cover envelopes,
 * spanning the genuine stacked 32mm closed thickness.
 */
export const REBUILD_SPINE_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior' &&
  new URLSearchParams(window.location.search).get('spinePass') !== 'legacy'

export const REBUILT_SPINE=Object.freeze({
  centreX:-0.039,
  centreY:0.0125,
  halfX:0.0105,
  halfY:0.0170,
  length:0.346,
  bandPositions:Object.freeze([-0.148,-0.117,0.117,0.148]),
  bandRadius:0.00105,
})

export function makeRebuiltSpineBody(){
  const p=REBUILT_SPINE
  const body=new THREE.CylinderGeometry(1,1,p.length,28,1,false)
  // Three cylinder starts aligned +Y. Turn its axis to the book's +Z.
  body.rotateX(Math.PI/2)
  body.scale(p.halfX,p.halfY,1)
  body.translate(p.centreX,p.centreY,0)
  body.computeVertexNormals()
  body.computeBoundingBox()
  body.name='P9EllipticalLeatherSpine'
  return body
}

export function makeSpineFerruleBand(z){
  const p=REBUILT_SPINE
  const points=[]
  for(let i=0;i<72;i++){
    const t=2*Math.PI*i/72
    points.push(new THREE.Vector3(
      p.centreX+(p.halfX+0.0005)*Math.cos(t),
      p.centreY+(p.halfY+0.0005)*Math.sin(t),
      z
    ))
  }
  const curve=new THREE.CatmullRomCurve3(points,true,'centripetal')
  const geo=new THREE.TubeGeometry(curve,96,p.bandRadius,6,true)
  geo.name='P9SolidBronzeSpineFerrule'
  return geo
}

export function makeSpineEndcap(){
  const p=REBUILT_SPINE
  const g=new THREE.SphereGeometry(1,24,12)
  g.scale(p.halfX+0.0004,p.halfY+0.0004,0.0023)
  g.name='P9BronzeEndCap'
  return g
}

export function makeSpineRidge(){
  const p=REBUILT_SPINE
  const points=[]
  for(let i=0;i<32;i++){
    const t=i/31
    points.push(new THREE.Vector3(
      p.centreX-p.halfX-0.0001,
      p.centreY+0.0004*Math.sin(Math.PI*t),
      -0.112+0.224*t,
    ))
  }
  const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),80,.00065,6,false)
  geo.name='P9ContinuousAntiqueSpineRidge'
  return geo
}

export function makeRebuiltSpine(){
  return {
    body:makeRebuiltSpineBody(),
    band:REBUILT_SPINE.bandPositions.map(makeSpineFerruleBand),
    cap:makeSpineEndcap(),
    ridge:makeSpineRidge(),
  }
}
